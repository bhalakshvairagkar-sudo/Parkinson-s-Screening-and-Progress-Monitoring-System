/**
 * Privacy, Informed Consent, RBAC Authorization & Audit Governance Engine
 *
 * Security Rules:
 * - Never enforce security by frontend button hiding alone; every service action verifies role + consent.
 * - Default to local derived-feature storage only (retainRawMedia: false).
 * - Use pseudonymous participant IDs across research/clinician records.
 * - Maintain structured AuditEvent logs for access, export, consent changes, role changes, and deletion.
 */

import type {
  AuditEvent,
  ConsentPurpose,
  ConsentRecord,
  ReviewerNote,
  UserRole,
} from '../types/index.ts';
import { validateConsentRecord } from '../validation/schemas.ts';

export type GovernanceAction =
  | 'session:create'
  | 'session:read_own'
  | 'session:read_cohort'
  | 'report:export_own'
  | 'report:export_cohort'
  | 'note:create'
  | 'note:read'
  | 'consent:manage_own'
  | 'data:delete_participant'
  | 'research:run_experiment'
  | 'research:read_datasets'
  | 'admin:manage_roles'
  | 'admin:read_audit';

const ROLE_PERMISSIONS: Record<UserRole, Set<GovernanceAction>> = {
  patient: new Set([
    'session:create',
    'session:read_own',
    'report:export_own',
    'consent:manage_own',
    'data:delete_participant',
  ]),
  researcher: new Set([
    'research:run_experiment',
    'research:read_datasets',
    'session:read_cohort',
    'report:export_cohort',
  ]),
  clinician: new Set([
    'session:read_cohort',
    'report:export_cohort',
    'note:create',
    'note:read',
  ]),
  admin: new Set([
    'admin:manage_roles',
    'admin:read_audit',
    'research:read_datasets',
    'data:delete_participant',
  ]),
};

export interface GovernanceStore {
  getConsents(): ConsentRecord[];
  saveConsents(records: ConsentRecord[]): void;
  getAuditEvents(): AuditEvent[];
  saveAuditEvents(events: AuditEvent[]): void;
  getReviewerNotes(): ReviewerNote[];
  saveReviewerNotes(notes: ReviewerNote[]): void;
}

export class MemoryGovernanceStore implements GovernanceStore {
  private consents: ConsentRecord[] = [];
  private audits: AuditEvent[] = [];
  private notes: ReviewerNote[] = [];

  getConsents() { return [...this.consents]; }
  saveConsents(records: ConsentRecord[]) { this.consents = [...records]; }
  getAuditEvents() { return [...this.audits]; }
  saveAuditEvents(events: AuditEvent[]) { this.audits = [...events]; }
  getReviewerNotes() { return [...this.notes]; }
  saveReviewerNotes(notes: ReviewerNote[]) { this.notes = [...notes]; }
}

export class BrowserGovernanceStore implements GovernanceStore {
  private read<T>(key: string): T[] {
    try {
      if (typeof globalThis.localStorage === 'undefined') return [];
      const raw = globalThis.localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private write<T>(key: string, items: T[]): void {
    try {
      if (typeof globalThis.localStorage === 'undefined') return;
      globalThis.localStorage.setItem(key, JSON.stringify(items));
    } catch (err) {
      console.error(`Failed saving ${key}:`, err);
    }
  }

  getConsents() { return this.read<ConsentRecord>('pi_v2_consents'); }
  saveConsents(records: ConsentRecord[]) { this.write('pi_v2_consents', records); }
  getAuditEvents() { return this.read<AuditEvent>('pi_v2_audits'); }
  saveAuditEvents(events: AuditEvent[]) { this.write('pi_v2_audits', events); }
  getReviewerNotes() { return this.read<ReviewerNote>('pi_v2_reviewer_notes'); }
  saveReviewerNotes(notes: ReviewerNote[]) { this.write('pi_v2_reviewer_notes', notes); }
}

export class GovernanceEngine {
  private readonly store: GovernanceStore;

  constructor(store?: GovernanceStore) {
    this.store =
      store ??
      (typeof globalThis.localStorage !== 'undefined'
        ? new BrowserGovernanceStore()
        : new MemoryGovernanceStore());
  }

  recordAudit(event: Omit<AuditEvent, 'id' | 'timestamp'>): AuditEvent {
    const full: AuditEvent = {
      id: `AUD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      ...event,
    };
    const all = this.store.getAuditEvents();
    this.store.saveAuditEvents([full, ...all].slice(0, 1000));
    return full;
  }

  getAuditLog(actorRole: UserRole): AuditEvent[] {
    if (!ROLE_PERMISSIONS[actorRole]?.has('admin:read_audit')) {
      throw new Error(`Unauthorized: role '${actorRole}' cannot read audit logs.`);
    }
    return this.store.getAuditEvents();
  }

  grantConsent(params: {
    participantId: string;
    consentVersion?: string;
    purposes: ConsentPurpose[];
    scope?: ConsentRecord['scope'];
    retainRawMedia?: boolean;
  }): ConsentRecord {
    const record: ConsentRecord = {
      id: `CON-${Date.now().toString(36).toUpperCase()}`,
      participantId: params.participantId,
      consentVersion: params.consentVersion ?? '2.0',
      purposes: params.purposes,
      grantedAt: new Date().toISOString(),
      revokedAt: null,
      scope: params.scope ?? 'local_only',
      // Default to NOT retaining raw audio/video unless explicitly opted-in with dedicated purpose
      retainRawMedia:
        Boolean(params.retainRawMedia) && params.purposes.includes('consented_media_retention'),
    };

    const checked = validateConsentRecord(record);
    if (!checked.valid) {
      throw new Error(`Invalid consent record: ${checked.issues.map((i) => i.message).join('; ')}`);
    }

    const all = this.store.getConsents();
    this.store.saveConsents([record, ...all]);
    this.recordAudit({
      actorId: params.participantId,
      actorRole: 'patient',
      action: 'consent.granted',
      resource: `participant:${params.participantId}`,
      outcome: 'allowed',
      metadata: { scope: record.scope, retainRawMedia: record.retainRawMedia },
    });
    return record;
  }

  revokeConsent(participantId: string, consentId: string, actorId = participantId): ConsentRecord {
    const all = this.store.getConsents();
    const idx = all.findIndex((c) => c.id === consentId && c.participantId === participantId);
    if (idx === -1) {
      throw new Error(`Consent record ${consentId} not found for participant ${participantId}.`);
    }

    const revoked: ConsentRecord = {
      ...all[idx],
      revokedAt: new Date().toISOString(),
      retainRawMedia: false,
    };
    const updated = [...all];
    updated[idx] = revoked;
    this.store.saveConsents(updated);

    this.recordAudit({
      actorId,
      actorRole: 'patient',
      action: 'consent.revoked',
      resource: `consent:${consentId}`,
      outcome: 'allowed',
    });

    return revoked;
  }

  getActiveConsent(participantId: string): ConsentRecord | null {
    const matches = this.store
      .getConsents()
      .filter((c) => c.participantId === participantId && c.revokedAt === null)
      .sort((a, b) => Date.parse(b.grantedAt) - Date.parse(a.grantedAt));
    return matches[0] ?? null;
  }

  authorize(params: {
    actorId: string;
    actorRole: UserRole;
    action: GovernanceAction;
    targetParticipantId?: string;
    requiredPurpose?: ConsentPurpose;
  }): { allowed: boolean; reason?: string } {
    const roleSet = ROLE_PERMISSIONS[params.actorRole];
    if (!roleSet || !roleSet.has(params.action)) {
      this.recordAudit({
        actorId: params.actorId,
        actorRole: params.actorRole,
        action: params.action,
        resource: params.targetParticipantId ? `participant:${params.targetParticipantId}` : 'system',
        outcome: 'denied',
        metadata: { reason: 'RBAC_ROLE_FORBIDDEN' },
      });
      return { allowed: false, reason: `Role '${params.actorRole}' lacks permission '${params.action}'.` };
    }

    // Patient ownership check
    if (
      params.actorRole === 'patient' &&
      params.targetParticipantId &&
      params.actorId !== params.targetParticipantId
    ) {
      this.recordAudit({
        actorId: params.actorId,
        actorRole: params.actorRole,
        action: params.action,
        resource: `participant:${params.targetParticipantId}`,
        outcome: 'denied',
        metadata: { reason: 'OWNERSHIP_MISMATCH' },
      });
      return { allowed: false, reason: 'Participants can only access their own records.' };
    }

    // Cohort / Clinician / Research consent check when accessing participant data
    if (params.requiredPurpose && params.targetParticipantId) {
      const activeConsent = this.getActiveConsent(params.targetParticipantId);
      if (!activeConsent || !activeConsent.purposes.includes(params.requiredPurpose)) {
        this.recordAudit({
          actorId: params.actorId,
          actorRole: params.actorRole,
          action: params.action,
          resource: `participant:${params.targetParticipantId}`,
          outcome: 'denied',
          metadata: { reason: `MISSING_CONSENT_${params.requiredPurpose}` },
        });
        return {
          allowed: false,
          reason: `Participant consent missing or revoked for purpose '${params.requiredPurpose}'.`,
        };
      }
    }

    this.recordAudit({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.action,
      resource: params.targetParticipantId ? `participant:${params.targetParticipantId}` : 'system',
      outcome: 'allowed',
    });

    return { allowed: true };
  }

  addReviewerNote(params: {
    sessionId: string;
    participantId: string;
    authorId: string;
    authorRole: UserRole;
    note: string;
    visibility?: ReviewerNote['visibility'];
  }): ReviewerNote {
    const auth = this.authorize({
      actorId: params.authorId,
      actorRole: params.authorRole,
      action: 'note:create',
      targetParticipantId: params.participantId,
      requiredPurpose: 'clinician_review_sharing',
    });
    if (!auth.allowed) {
      throw new Error(auth.reason ?? 'Unauthorized to create reviewer note.');
    }

    if (!params.note.trim()) {
      throw new Error('Reviewer note text cannot be empty.');
    }

    const created: ReviewerNote = {
      id: `NOTE-${Date.now().toString(36).toUpperCase()}`,
      sessionId: params.sessionId,
      participantId: params.participantId,
      authorId: params.authorId,
      authorRole: params.authorRole,
      note: params.note.trim(),
      createdAt: new Date().toISOString(),
      visibility: params.visibility ?? 'reviewer_only',
    };

    const notes = this.store.getReviewerNotes();
    this.store.saveReviewerNotes([created, ...notes]);
    return created;
  }

  getReviewerNotesForParticipant(params: {
    participantId: string;
    actorId: string;
    actorRole: UserRole;
  }): ReviewerNote[] {
    if (params.actorRole === 'patient') {
      const auth = this.authorize({
        actorId: params.actorId,
        actorRole: 'patient',
        action: 'session:read_own',
        targetParticipantId: params.participantId,
      });
      if (!auth.allowed) throw new Error(auth.reason);
      return this.store
        .getReviewerNotes()
        .filter(
          (n) =>
            n.participantId === params.participantId &&
            n.visibility === 'shared_with_participant'
        );
    }

    const auth = this.authorize({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: 'note:read',
      targetParticipantId: params.participantId,
      requiredPurpose: 'clinician_review_sharing',
    });
    if (!auth.allowed) throw new Error(auth.reason);
    return this.store.getReviewerNotes().filter((n) => n.participantId === params.participantId);
  }

  deleteParticipantRecords(params: {
    participantId: string;
    actorId: string;
    actorRole: UserRole;
  }): { deletedConsents: number; deletedNotes: number } {
    const auth = this.authorize({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: 'data:delete_participant',
      targetParticipantId: params.participantId,
    });
    if (!auth.allowed) {
      throw new Error(auth.reason ?? 'Unauthorized deletion request.');
    }

    const consents = this.store.getConsents();
    const keptConsents = consents.filter((c) => c.participantId !== params.participantId);
    const notes = this.store.getReviewerNotes();
    const keptNotes = notes.filter((n) => n.participantId !== params.participantId);

    this.store.saveConsents(keptConsents);
    this.store.saveReviewerNotes(keptNotes);

    this.recordAudit({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: 'data.deleted',
      resource: `participant:${params.participantId}`,
      outcome: 'allowed',
      metadata: {
        deletedConsents: consents.length - keptConsents.length,
        deletedNotes: notes.length - keptNotes.length,
      },
    });

    return {
      deletedConsents: consents.length - keptConsents.length,
      deletedNotes: notes.length - keptNotes.length,
    };
  }
}
