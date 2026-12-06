/**
 * Central Session Management Engine
 * Completely decoupled from React components.
 * Supports pluggable persistence (localStorage in browser, in-memory in tests/Node).
 *
 * Lifecycle states:
 * CREATED -> IN_PROGRESS -> PARTIALLY_COMPLETED / COMPLETED / FAILED / CANCELLED
 */

import type { FusionMethod, TestResult } from '../../types/index.ts';
import type {
  AssessmentSession,
  DataProvenance,
  Modality,
  ModalityCaptureRecord,
  SessionComparisonResult,
  SessionContextMetadata,
} from '../types/index.ts';
import { adaptLegacyTestResult } from '../../adapters/existingAnalyzers/analyzerAdapter.ts';
import { ALL_MODALITIES, FUSION_V2_VERSION, fuseModalitiesV2 } from '../fusion/fusionEngineV2.ts';
import { validateAssessmentSession } from '../validation/schemas.ts';

export interface SessionStore {
  getAll(): AssessmentSession[];
  saveAll(sessions: AssessmentSession[]): void;
}

export class MemorySessionStore implements SessionStore {
  private sessions: AssessmentSession[] = [];

  constructor(initial: AssessmentSession[] = []) {
    this.sessions = initial;
  }

  getAll(): AssessmentSession[] {
    return this.sessions.map((s) => ({ ...s }));
  }

  saveAll(sessions: AssessmentSession[]): void {
    this.sessions = sessions.map((s) => ({ ...s }));
  }
}

export class BrowserLocalStorageSessionStore implements SessionStore {
  private readonly key: string;

  constructor(storageKey = 'parkinsons_intelligence_sessions_v2') {
    this.key = storageKey;
  }

  getAll(): AssessmentSession[] {
    try {
      if (typeof globalThis.localStorage === 'undefined') return [];
      const raw = globalThis.localStorage.getItem(this.key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  saveAll(sessions: AssessmentSession[]): void {
    try {
      if (typeof globalThis.localStorage === 'undefined') return;
      globalThis.localStorage.setItem(this.key, JSON.stringify(sessions));
    } catch (err) {
      console.error('Session persistence write failed:', err);
    }
  }
}

export class SessionManager {
  private readonly store: SessionStore;
  private readonly appVersion: string;

  constructor(store?: SessionStore, appVersion = '2.0.0-logic') {
    this.store =
      store ??
      (typeof globalThis.localStorage !== 'undefined'
        ? new BrowserLocalStorageSessionStore()
        : new MemorySessionStore());
    this.appVersion = appVersion;
  }

  private persistSession(session: AssessmentSession): AssessmentSession {
    const check = validateAssessmentSession(session);
    if (!check.valid) {
      throw new Error(`Invalid session state: ${check.issues.map((i) => i.message).join('; ')}`);
    }
    const all = this.store.getAll();
    const updated = [session, ...all.filter((s) => s.id !== session.id)];
    this.store.saveAll(updated);
    return session;
  }

  private requireSession(sessionId: string): AssessmentSession {
    const found = this.store.getAll().find((s) => s.id === sessionId);
    if (!found) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    return found;
  }

  createSession(params: {
    participantId: string;
    consentId: string | null;
    contextMetadata?: SessionContextMetadata;
    sessionId?: string;
    provenance?: DataProvenance;
  }): AssessmentSession {
    const now = new Date().toISOString();
    const provenance: DataProvenance =
      params.provenance ?? (params.contextMetadata?.isDemoOrSimulated ? 'simulated' : 'measured');

    const session: AssessmentSession = {
      id: params.sessionId ?? `SES-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      participantId: params.participantId,
      startedAt: now,
      endedAt: null,
      status: 'CREATED',
      consentId: params.consentId,
      appVersion: this.appVersion,
      algorithmVersions: { fusion: FUSION_V2_VERSION },
      contextMetadata: params.contextMetadata ?? {},
      modalityResults: {},
      skippedModalities: {},
      fusionResult: null,
      provenance,
      processedSubmissionIds: [],
    };

    return this.persistSession(session);
  }

  submitModalityResult(
    sessionId: string,
    result: TestResult,
    options?: { submissionId?: string; provenance?: DataProvenance; allowOverwrite?: boolean }
  ): AssessmentSession {
    const session = this.requireSession(sessionId);
    if (session.status === 'CANCELLED') {
      throw new Error(`Cannot submit modality to cancelled session ${sessionId}.`);
    }

    const capture: ModalityCaptureRecord = adaptLegacyTestResult(result, {
      provenance: options?.provenance ?? (session.provenance === 'simulated' ? 'simulated' : undefined),
      submissionId: options?.submissionId,
    });

    // Idempotency guard against duplicate submissions on retry
    if (
      !options?.allowOverwrite &&
      session.processedSubmissionIds.includes(capture.submissionId)
    ) {
      return session;
    }

    const nextSkipped = { ...session.skippedModalities };
    delete nextSkipped[capture.modality];

    const nextResults: Partial<Record<Modality, ModalityCaptureRecord>> = {
      ...session.modalityResults,
      [capture.modality]: capture,
    };

    const completedMods = Object.keys(nextResults).length;
    const skippedMods = Object.keys(nextSkipped).length;

    const updated: AssessmentSession = {
      ...session,
      status: completedMods + skippedMods > 0 ? 'IN_PROGRESS' : session.status,
      modalityResults: nextResults,
      skippedModalities: nextSkipped,
      algorithmVersions: {
        ...session.algorithmVersions,
        [capture.modality]: result.algorithm_version,
      },
      provenance:
        session.provenance === 'simulated' || capture.provenance === 'simulated'
          ? 'simulated'
          : capture.provenance,
      processedSubmissionIds: Array.from(new Set([...session.processedSubmissionIds, capture.submissionId])),
    };

    return this.persistSession(updated);
  }

  retakeModality(
    sessionId: string,
    result: TestResult,
    options?: { submissionId?: string; provenance?: DataProvenance }
  ): AssessmentSession {
    return this.submitModalityResult(sessionId, result, {
      ...options,
      allowOverwrite: true,
    });
  }

  skipModality(sessionId: string, modality: Modality, reason: string): AssessmentSession {
    const session = this.requireSession(sessionId);
    if (!reason || reason.trim().length < 2) {
      throw new Error('Skipping a modality requires a documented reason.');
    }

    const nextResults = { ...session.modalityResults };
    delete nextResults[modality];

    const updated: AssessmentSession = {
      ...session,
      status: session.status === 'CREATED' ? 'IN_PROGRESS' : session.status,
      modalityResults: nextResults,
      skippedModalities: {
        ...session.skippedModalities,
        [modality]: {
          modality,
          reason: reason.trim(),
          skippedAt: new Date().toISOString(),
        },
      },
    };

    return this.persistSession(updated);
  }

  resumeSession(sessionId: string): {
    session: AssessmentSession;
    remainingModalities: Modality[];
    canResume: boolean;
  } {
    const session = this.requireSession(sessionId);
    const remainingModalities = ALL_MODALITIES.filter(
      (mod) => !session.modalityResults[mod] && !session.skippedModalities[mod]
    );
    const canResume = session.status !== 'CANCELLED' && session.status !== 'FAILED';
    return { session, remainingModalities, canResume };
  }

  finalizeSession(
    sessionId: string,
    options?: { primaryStrategy?: FusionMethod; minimumEligibleModalities?: number }
  ): AssessmentSession {
    const session = this.requireSession(sessionId);

    try {
      const inputs = ALL_MODALITIES.flatMap((mod) => {
        const cap = session.modalityResults[mod];
        if (!cap) return [];
        return [
          {
            modality: mod,
            score: cap.result.score,
            confidence: cap.result.confidence,
            qualityScore: cap.reliability.measurementQuality,
            qualityStatus: cap.result.quality_status,
            provenance: cap.provenance,
          },
        ];
      });

      const featureMapByModality: Partial<Record<Modality, Record<string, number>>> = {};
      for (const mod of ALL_MODALITIES) {
        const cap = session.modalityResults[mod];
        if (cap) featureMapByModality[mod] = cap.result.features;
      }

      const fusionBundle = fuseModalitiesV2(inputs, {
        primaryStrategy: options?.primaryStrategy ?? 'squared_confidence',
        minimumEligibleModalities: options?.minimumEligibleModalities ?? 2,
        featureMapByModality,
      });

      const completedCount = Object.keys(session.modalityResults).length;
      const finalStatus =
        completedCount === ALL_MODALITIES.length
          ? 'COMPLETED'
          : completedCount > 0
          ? 'PARTIALLY_COMPLETED'
          : 'FAILED';

      const finalized: AssessmentSession = {
        ...session,
        status: finalStatus,
        endedAt: new Date().toISOString(),
        fusionResult: fusionBundle,
        failureReason:
          finalStatus === 'FAILED' ? 'No modality results recorded prior to finalization.' : undefined,
      };

      return this.persistSession(finalized);
    } catch (err) {
      const failed: AssessmentSession = {
        ...session,
        status: 'FAILED',
        endedAt: new Date().toISOString(),
        failureReason: err instanceof Error ? err.message : 'Unknown fusion finalization error',
      };
      return this.persistSession(failed);
    }
  }

  cancelSession(sessionId: string, reason = 'Participant cancelled session'): AssessmentSession {
    const session = this.requireSession(sessionId);
    return this.persistSession({
      ...session,
      status: 'CANCELLED',
      endedAt: new Date().toISOString(),
      failureReason: reason,
    });
  }

  getSession(sessionId: string): AssessmentSession | null {
    return this.store.getAll().find((s) => s.id === sessionId) ?? null;
  }

  listSessions(filter?: { participantId?: string; includeSimulated?: boolean }): AssessmentSession[] {
    return this.store
      .getAll()
      .filter((s) => {
        if (filter?.participantId && s.participantId !== filter.participantId) return false;
        if (filter?.includeSimulated === false && s.provenance === 'simulated') return false;
        return true;
      })
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  }

  compareSessions(baselineSessionId: string, targetSessionId: string): SessionComparisonResult {
    const base = this.requireSession(baselineSessionId);
    const target = this.requireSession(targetSessionId);

    const baseScore = base.fusionResult?.primary.combinedScore ?? null;
    const targetScore = target.fusionResult?.primary.combinedScore ?? null;
    const combinedScoreDelta =
      baseScore !== null && targetScore !== null ? targetScore - baseScore : null;

    const modalityDeltas: SessionComparisonResult['modalityDeltas'] = {};
    const caveats: string[] = [];

    for (const mod of ALL_MODALITIES) {
      const s1 = base.modalityResults[mod]?.result.score ?? null;
      const s2 = target.modalityResults[mod]?.result.score ?? null;
      modalityDeltas[mod] = {
        from: s1,
        to: s2,
        delta: s1 !== null && s2 !== null ? s2 - s1 : null,
      };
      if (s1 === null || s2 === null) {
        caveats.push(`Modality '${mod}' missing in one or both sessions.`);
      }
    }

    if (base.provenance === 'simulated' || target.provenance === 'simulated') {
      caveats.push('One or more compared sessions contain simulated/demo provenance.');
    }

    return {
      baselineSessionId,
      targetSessionId,
      combinedScoreDelta,
      modalityDeltas,
      qualitySummary: `Baseline quality: ${base.fusionResult?.overallMeasurementQuality ?? 'N/A'}, Target quality: ${target.fusionResult?.overallMeasurementQuality ?? 'N/A'}`,
      caveats,
    };
  }
}
