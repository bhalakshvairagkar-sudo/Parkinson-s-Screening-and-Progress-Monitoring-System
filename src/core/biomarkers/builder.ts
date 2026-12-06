/**
 * Standardized Digital Biomarker Engine
 * Converts raw modality feature dictionaries + capture telemetry into schema-validated
 * DigitalBiomarker contracts with explicit units, missingness, quality, provenance, and version metadata.
 */

import type { QualityStatus, TestResult } from '../../types/index.ts';
import type {
  BiomarkerCatalogEntry,
  DataProvenance,
  DigitalBiomarker,
  MeasurementStatus,
  Modality,
} from '../types/index.ts';
import { clamp01, isFiniteNumber, validateDigitalBiomarker } from '../validation/schemas.ts';
import { getCatalogByModality } from './catalog.ts';

export interface BuildBiomarkersOptions {
  modality: Modality;
  features: Record<string, number | null | undefined>;
  qualityScore: number | null;
  confidence: number | null;
  qualityStatus?: QualityStatus;
  provenance: DataProvenance;
  algorithmVersion: string;
  timestamp?: string;
}

function resolveMeasurementStatus(
  rawValue: unknown,
  entry: BiomarkerCatalogEntry,
  qualityScore: number | null,
  qualityStatus?: QualityStatus
): MeasurementStatus {
  if (rawValue === null || rawValue === undefined || !isFiniteNumber(rawValue)) {
    return 'missing';
  }
  if (rawValue < entry.minPlausible || rawValue > entry.maxPlausible) {
    return 'low_quality';
  }
  if (qualityStatus === 'INVALID') {
    return 'low_quality';
  }
  if (qualityStatus === 'LOW_CONFIDENCE' || (qualityScore !== null && qualityScore < 0.5)) {
    return 'low_quality';
  }
  return 'valid';
}

export function buildBiomarkersForModality(options: BuildBiomarkersOptions): DigitalBiomarker[] {
  const entries = getCatalogByModality(options.modality);
  const ts = options.timestamp ?? new Date().toISOString();
  const safeQuality = options.qualityScore !== null && isFiniteNumber(options.qualityScore)
    ? Number(clamp01(options.qualityScore).toFixed(3))
    : null;
  const safeConfidence = options.confidence !== null && isFiniteNumber(options.confidence)
    ? Number(clamp01(options.confidence).toFixed(3))
    : null;

  const biomarkers: DigitalBiomarker[] = [];

  for (const entry of entries) {
    const raw = options.features[entry.featureKey];
    const status = resolveMeasurementStatus(raw, entry, safeQuality, options.qualityStatus);
    const value = isFiniteNumber(raw) ? Number(raw.toFixed(4)) : null;

    // Provenance rule: simulated inputs remain explicitly labeled 'simulated' for all biomarkers
    const provenance: DataProvenance =
      options.provenance === 'simulated' ? 'simulated' : entry.defaultProvenance;

    const candidate: DigitalBiomarker = {
      id: entry.id,
      modality: options.modality,
      name: entry.name,
      value: status === 'missing' ? null : value,
      unit: entry.unit,
      qualityScore: safeQuality,
      confidence: safeConfidence,
      status,
      timestamp: ts,
      algorithmVersion: options.algorithmVersion,
      provenance,
      explanation: entry.explanation,
    };

    const checked = validateDigitalBiomarker(candidate);
    if (checked.valid && checked.value) {
      biomarkers.push(checked.value);
    } else {
      biomarkers.push({
        ...candidate,
        value: null,
        status: 'missing',
        explanation: `${entry.explanation} [Validation fallback: ${checked.issues.map((i) => i.code).join(', ')}]`,
      });
    }
  }

  return biomarkers;
}

export function buildBiomarkersFromTestResult(
  result: TestResult,
  provenance: DataProvenance = 'measured',
  qualityScoreOverride?: number
): DigitalBiomarker[] {
  return buildBiomarkersForModality({
    modality: result.testId,
    features: result.features,
    qualityScore: qualityScoreOverride ?? result.confidence,
    confidence: result.confidence,
    qualityStatus: result.quality_status,
    provenance,
    algorithmVersion: result.algorithm_version,
    timestamp: result.timestamp,
  });
}

export function buildMissingModalityBiomarkers(
  modality: Modality,
  algorithmVersion: string,
  reason = 'Assessment modality not performed in session.'
): DigitalBiomarker[] {
  const ts = new Date().toISOString();
  return getCatalogByModality(modality).map((entry) => ({
    id: entry.id,
    modality,
    name: entry.name,
    value: null,
    unit: entry.unit,
    qualityScore: null,
    confidence: null,
    status: 'missing' as const,
    timestamp: ts,
    algorithmVersion,
    provenance: 'derived' as const,
    explanation: reason,
  }));
}
