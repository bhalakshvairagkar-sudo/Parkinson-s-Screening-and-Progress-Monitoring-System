/**
 * Fusion, Explainability, Baseline, Longitudinal & Report Services
 */

import type { FusionMethod } from '../types/index.ts';
import type {
  AssessmentSession,
  BaselineComparison,
  DataProvenance,
  ExplainabilityBundle,
  FusionModalityInput,
  LongitudinalDataPoint,
  LongitudinalQueryFilter,
  MultimodalFusionBundle,
  SessionComparisonResult,
  UserRole,
} from '../core/types/index.ts';
import {
  ALL_MODALITIES,
  fuseModalitiesV2,
} from '../core/fusion/fusionEngineV2.ts';
import { buildExplainabilityBundle } from '../core/explainability/explainabilityEngine.ts';
import {
  type ComputeBaselineOptions,
  compareSessionToPersonalBaseline,
} from '../core/baseline/baselineEngine.ts';
import {
  buildLongitudinalSeries,
  extractBiomarkerTrendSeries,
} from '../core/longitudinal/longitudinalEngine.ts';
import { GovernanceEngine } from '../core/governance/privacyAndAuth.ts';

export class FusionService {
  computeFusion(
    inputs: FusionModalityInput[],
    options?: { primaryStrategy?: FusionMethod; minimumEligibleModalities?: number }
  ): MultimodalFusionBundle {
    return fuseModalitiesV2(inputs, options);
  }

  explainSession(session: AssessmentSession): ExplainabilityBundle {
    const inputs: FusionModalityInput[] = ALL_MODALITIES.flatMap((mod) => {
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

    const bundle = session.fusionResult ?? fuseModalitiesV2(inputs);
    return buildExplainabilityBundle({
      sessionId: session.id,
      captureRecords: session.modalityResults,
      fusionBundle: bundle,
    });
  }
}

export class BaselineService {
  compareCurrentSession(
    currentSession: AssessmentSession,
    historicalSessions: AssessmentSession[],
    options?: ComputeBaselineOptions
  ): BaselineComparison[] {
    return compareSessionToPersonalBaseline(currentSession, historicalSessions, options);
  }
}

export class LongitudinalService {
  getTrends(
    sessions: AssessmentSession[],
    filter?: LongitudinalQueryFilter
  ): LongitudinalDataPoint[] {
    return buildLongitudinalSeries(sessions, filter);
  }

  getBiomarkerTrend(
    sessions: AssessmentSession[],
    biomarkerId: string,
    filter?: LongitudinalQueryFilter
  ): { label: string; timestamp: string; value: number | null; provenance: DataProvenance }[] {
    const series = buildLongitudinalSeries(sessions, filter);
    return extractBiomarkerTrendSeries(series, biomarkerId);
  }

  compareTwoSessions(
    baseline: AssessmentSession,
    target: AssessmentSession
  ): SessionComparisonResult {
    const baseScore = baseline.fusionResult?.primary.combinedScore ?? null;
    const targetScore = target.fusionResult?.primary.combinedScore ?? null;
    const combinedScoreDelta =
      baseScore !== null && targetScore !== null ? targetScore - baseScore : null;

    const modalityDeltas: SessionComparisonResult['modalityDeltas'] = {};
    const caveats: string[] = [];

    for (const mod of ALL_MODALITIES) {
      const s1 = baseline.modalityResults[mod]?.result.score ?? null;
      const s2 = target.modalityResults[mod]?.result.score ?? null;
      modalityDeltas[mod] = {
        from: s1,
        to: s2,
        delta: s1 !== null && s2 !== null ? s2 - s1 : null,
      };
      if (s1 === null || s2 === null) {
        caveats.push(`Missing modality '${mod}' in one or both sessions.`);
      }
    }

    return {
      baselineSessionId: baseline.id,
      targetSessionId: target.id,
      combinedScoreDelta,
      modalityDeltas,
      qualitySummary: `Baseline quality=${baseline.fusionResult?.overallMeasurementQuality ?? 'N/A'}, Target quality=${target.fusionResult?.overallMeasurementQuality ?? 'N/A'}`,
      caveats,
    };
  }
}

export interface StructuredReportDocument {
  reportId: string;
  generatedAt: string;
  sessionId: string;
  participantId: string;
  provenance: DataProvenance;
  nonDiagnosticStatement: string;
  missingDataDisclosure: string[];
  algorithmVersions: AssessmentSession['algorithmVersions'];
  fusionSummary: MultimodalFusionBundle | null;
  explainability: ExplainabilityBundle;
  baselineComparisons: BaselineComparison[];
}

export class ReportService {
  private readonly governance: GovernanceEngine;
  private readonly fusionService = new FusionService();
  private readonly baselineService = new BaselineService();

  constructor(governance?: GovernanceEngine) {
    this.governance = governance ?? new GovernanceEngine();
  }

  generateReportBundle(params: {
    session: AssessmentSession;
    historicalSessions: AssessmentSession[];
    actorId: string;
    actorRole: UserRole;
  }): StructuredReportDocument {
    const auth = this.governance.authorize({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.actorRole === 'patient' ? 'report:export_own' : 'report:export_cohort',
      targetParticipantId: params.session.participantId,
      requiredPurpose:
        params.actorRole === 'clinician'
          ? 'clinician_review_sharing'
          : params.actorRole === 'researcher'
          ? 'pseudonymous_research_export'
          : undefined,
    });

    if (!auth.allowed) {
      throw new Error(auth.reason ?? 'Unauthorized report export.');
    }

    const missingDataDisclosure: string[] = [];
    for (const mod of ALL_MODALITIES) {
      if (!params.session.modalityResults[mod]) {
        const skip = params.session.skippedModalities[mod];
        missingDataDisclosure.push(
          skip
            ? `${mod}: skipped (${skip.reason})`
            : `${mod}: missing from session`
        );
      }
    }

    const explainability = this.fusionService.explainSession(params.session);
    const baselineComparisons = this.baselineService.compareCurrentSession(
      params.session,
      params.historicalSessions
    );

    return {
      reportId: `RPT-${Date.now().toString(36).toUpperCase()}`,
      generatedAt: new Date().toISOString(),
      sessionId: params.session.id,
      participantId: params.session.participantId,
      provenance: params.session.provenance,
      nonDiagnosticStatement:
        'Research/educational screening only. Not a diagnosis. Discuss health concerns with a qualified healthcare professional.',
      missingDataDisclosure,
      algorithmVersions: params.session.algorithmVersions,
      fusionSummary: params.session.fusionResult,
      explainability,
      baselineComparisons,
    };
  }
}
