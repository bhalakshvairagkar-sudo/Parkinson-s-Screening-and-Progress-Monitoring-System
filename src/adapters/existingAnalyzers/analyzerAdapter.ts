/**
 * Existing Analyzer Adapter
 * Bridges legacy TestResult objects from the 5 preserved React analyzers
 * into standardized V2 DigitalBiomarker[], ReliabilityAssessment, and ModalityCaptureRecord contracts.
 */

import type { TestResult } from '../../types/index.ts';
import type { DataProvenance, ModalityCaptureRecord } from '../../core/types/index.ts';
import { buildBiomarkersFromTestResult } from '../../core/biomarkers/builder.ts';
import { assessModalityReliability } from '../../core/reliability/reliabilityEngine.ts';

export function inferProvenanceFromResult(result: TestResult, explicit?: DataProvenance): DataProvenance {
  if (explicit) return explicit;
  const note = (result.summaryNote || '').toLowerCase();
  const flags = (result.quality_flags || []).join(' ').toLowerCase();
  if (note.includes('simulated') || flags.includes('simulated')) {
    return 'simulated';
  }
  return 'measured';
}

export function adaptLegacyTestResult(
  result: TestResult,
  options?: { provenance?: DataProvenance; submissionId?: string }
): ModalityCaptureRecord {
  const provenance = inferProvenanceFromResult(result, options?.provenance);
  const biomarkers = buildBiomarkersFromTestResult(result, provenance);
  const reliability = assessModalityReliability({
    modality: result.testId,
    score: result.score,
    confidence: result.confidence,
    qualityScore: result.confidence,
    qualityStatus: result.quality_status,
    features: result.features,
    flags: result.quality_flags,
    provenance,
  });

  return {
    modality: result.testId,
    result,
    biomarkers,
    reliability,
    provenance,
    submissionId:
      options?.submissionId ?? `${result.testId}_${result.timestamp}_${Math.round(result.score * 100)}`,
    capturedAt: result.timestamp,
  };
}
