/**
 * Session Service
 * UI-independent application service coordinating SessionManager + GovernanceEngine.
 */

import type { FusionMethod, TestResult } from '../types/index.ts';
import type {
  AssessmentSession,
  DataProvenance,
  Modality,
  SessionComparisonResult,
  SessionContextMetadata,
  UserRole,
} from '../core/types/index.ts';
import { GovernanceEngine } from '../core/governance/privacyAndAuth.ts';
import { SessionManager } from '../core/sessions/sessionEngine.ts';

export class SessionService {
  private readonly sessionManager: SessionManager;
  private readonly governance: GovernanceEngine;

  constructor(sessionManager?: SessionManager, governance?: GovernanceEngine) {
    this.sessionManager = sessionManager ?? new SessionManager();
    this.governance = governance ?? new GovernanceEngine();
  }

  startSession(params: {
    participantId: string;
    actorId?: string;
    actorRole?: UserRole;
    consentId: string | null;
    contextMetadata?: SessionContextMetadata;
    provenance?: DataProvenance;
  }): AssessmentSession {
    const actorId = params.actorId ?? params.participantId;
    const actorRole = params.actorRole ?? 'patient';

    const auth = this.governance.authorize({
      actorId,
      actorRole,
      action: 'session:create',
      targetParticipantId: params.participantId,
    });
    if (!auth.allowed) {
      throw new Error(auth.reason ?? 'Not authorized to create session.');
    }

    const activeConsent = this.governance.getActiveConsent(params.participantId);
    if (!params.consentId && !activeConsent) {
      throw new Error('Informed consent must be granted before starting a screening session.');
    }

    return this.sessionManager.createSession({
      participantId: params.participantId,
      consentId: params.consentId ?? activeConsent?.id ?? null,
      contextMetadata: params.contextMetadata,
      provenance: params.provenance,
    });
  }

  submitModality(
    sessionId: string,
    result: TestResult,
    options?: { submissionId?: string; provenance?: DataProvenance; isRetake?: boolean }
  ): AssessmentSession {
    if (options?.isRetake) {
      return this.sessionManager.retakeModality(sessionId, result, options);
    }
    return this.sessionManager.submitModalityResult(sessionId, result, options);
  }

  skipModality(sessionId: string, modality: Modality, reason: string): AssessmentSession {
    return this.sessionManager.skipModality(sessionId, modality, reason);
  }

  resumeSession(sessionId: string) {
    return this.sessionManager.resumeSession(sessionId);
  }

  finalizeSession(
    sessionId: string,
    options?: { primaryStrategy?: FusionMethod; minimumEligibleModalities?: number }
  ): AssessmentSession {
    return this.sessionManager.finalizeSession(sessionId, options);
  }

  getSession(params: {
    sessionId: string;
    actorId: string;
    actorRole: UserRole;
  }): AssessmentSession | null {
    const session = this.sessionManager.getSession(params.sessionId);
    if (!session) return null;

    const auth = this.governance.authorize({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.actorRole === 'patient' ? 'session:read_own' : 'session:read_cohort',
      targetParticipantId: session.participantId,
      requiredPurpose:
        params.actorRole === 'clinician'
          ? 'clinician_review_sharing'
          : params.actorRole === 'researcher'
          ? 'pseudonymous_research_export'
          : undefined,
    });
    if (!auth.allowed) {
      throw new Error(auth.reason ?? 'Unauthorized session read.');
    }
    return session;
  }

  listSessions(params: {
    actorId: string;
    actorRole: UserRole;
    participantId?: string;
    includeSimulated?: boolean;
  }): AssessmentSession[] {
    const targetId = params.participantId ?? (params.actorRole === 'patient' ? params.actorId : undefined);
    const auth = this.governance.authorize({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.actorRole === 'patient' ? 'session:read_own' : 'session:read_cohort',
      targetParticipantId: targetId,
      requiredPurpose:
        params.actorRole === 'clinician' && targetId
          ? 'clinician_review_sharing'
          : params.actorRole === 'researcher' && targetId
          ? 'pseudonymous_research_export'
          : undefined,
    });
    if (!auth.allowed) {
      throw new Error(auth.reason ?? 'Unauthorized session listing.');
    }

    return this.sessionManager.listSessions({
      participantId: targetId,
      includeSimulated: params.includeSimulated,
    });
  }

  compareSessions(baselineId: string, targetId: string): SessionComparisonResult {
    return this.sessionManager.compareSessions(baselineId, targetId);
  }
}
