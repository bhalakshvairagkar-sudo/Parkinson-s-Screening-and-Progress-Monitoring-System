/**
 * Reliability & Uncertainty Engine
 * Explicitly separates:
 * 1. Measurement Quality (signal fidelity, SNR, visibility, completeness)
 * 2. Model Confidence (heuristic or calibrated predictor certainty)
 * 3. Statistical Uncertainty (disagreement, OOD inputs, missing modalities)
 */

import type { QualityStatus } from '../../types/index.ts';
import type {
  DataProvenance,
  Modality,
  ReasonCode,
  ReliabilityAssessment,
} from '../types/index.ts';
import { POPULATION_NORMS } from '../../engine/models/modalityMLModels.ts';
import { getCatalogByModality } from '../biomarkers/catalog.ts';
import { clamp01, isFiniteNumber } from '../validation/schemas.ts';

export interface AssessModalityReliabilityInput {
  modality: Modality;
  score: number | null;
  confidence: number | null;
  qualityScore?: number | null;
  qualityStatus: QualityStatus;
  features?: Record<string, number>;
  flags?: string[];
  provenance?: DataProvenance;
  heuristicScore?: number | null;
}

export function assessModalityReliability(input: AssessModalityReliabilityInput): ReliabilityAssessment {
  const reasonCodes: ReasonCode[] = ['HEURISTIC_CONFIDENCE_NOT_CALIBRATED'];
  const flags = [...(input.flags ?? [])];
  const oodFeatures: string[] = [];

  if (input.provenance === 'simulated') {
    reasonCodes.push('SIMULATED_OR_DEMO_DATA');
  }

  // Validate numeric bounds
  const scoreValid = input.score !== null && isFiniteNumber(input.score) && input.score >= 0 && input.score <= 100;
  const confRaw = input.confidence;
  const confValid = confRaw !== null && isFiniteNumber(confRaw) && confRaw >= 0 && confRaw <= 1;

  if ((input.score !== null && !isFiniteNumber(input.score)) || (confRaw !== null && !isFiniteNumber(confRaw))) {
    reasonCodes.push('NON_FINITE_INPUT');
  }
  if (input.score !== null && isFiniteNumber(input.score) && (input.score < 0 || input.score > 100)) {
    reasonCodes.push('SCORE_OUT_OF_RANGE');
  }
  if (confRaw !== null && isFiniteNumber(confRaw) && (confRaw < 0 || confRaw > 1)) {
    reasonCodes.push('CONFIDENCE_OUT_OF_RANGE');
  }

  // Check feature catalog plausible bounds & extreme z-score OOD detection
  if (input.features) {
    const entries = getCatalogByModality(input.modality);
    for (const entry of entries) {
      const val = input.features[entry.featureKey];
      if (val === undefined) continue;
      if (!isFiniteNumber(val)) {
        reasonCodes.push('NON_FINITE_INPUT');
        oodFeatures.push(entry.featureKey);
        continue;
      }
      if (val < entry.minPlausible || val > entry.maxPlausible) {
        oodFeatures.push(entry.featureKey);
      } else {
        const norm = POPULATION_NORMS[entry.featureKey];
        if (norm && norm.std > 0) {
          const z = Math.abs((val - norm.mean) / norm.std);
          if (z > 6.0) {
            oodFeatures.push(entry.featureKey);
          }
        }
      }
    }
  }

  const isOutOfDistribution = oodFeatures.length > 0;
  if (isOutOfDistribution) {
    reasonCodes.push('OUT_OF_DISTRIBUTION_FEATURE');
    flags.push(`Out-of-range features detected: ${oodFeatures.join(', ')}`);
  }

  const rawQuality = input.qualityScore ?? input.confidence ?? 0;
  const measurementQuality = isFiniteNumber(rawQuality) ? Number(clamp01(rawQuality).toFixed(3)) : 0;
  const modelConfidence = confValid && confRaw !== null ? Number(clamp01(confRaw).toFixed(3)) : 0;

  if (input.qualityStatus === 'INVALID') {
    reasonCodes.push('MODALITY_INVALID_QUALITY');
  } else if (input.qualityStatus === 'LOW_CONFIDENCE' || measurementQuality < 0.5) {
    reasonCodes.push('MODALITY_LOW_QUALITY');
  }

  // Disagreement between heuristic baseline & ML logistic predictor when available
  let disagreementTerm = 0;
  if (
    scoreValid &&
    input.score !== null &&
    input.heuristicScore !== undefined &&
    input.heuristicScore !== null &&
    isFiniteNumber(input.heuristicScore)
  ) {
    const diff = Math.abs(input.score - input.heuristicScore);
    if (diff >= 25) {
      reasonCodes.push('HIGH_MODEL_DISAGREEMENT');
      disagreementTerm = Math.min(0.4, (diff - 15) / 100);
    }
  }

  // Eligibility for fusion: finite score + finite confidence + non-INVALID status + quality > 0.2
  const isEligibleForFusion =
    scoreValid &&
    confValid &&
    input.qualityStatus !== 'INVALID' &&
    measurementQuality >= 0.2 &&
    modelConfidence >= 0.2;

  const qualityUncertainty = 1 - measurementQuality;
  const oodPenalty = isOutOfDistribution ? 0.25 : 0;
  const statisticalUncertainty = Number(
    clamp01(0.65 * qualityUncertainty + disagreementTerm + oodPenalty).toFixed(3)
  );

  const uniqueReasons = Array.from(new Set(reasonCodes));

  return {
    modality: input.modality,
    measurementQuality,
    modelConfidence,
    confidenceKind: 'heuristic',
    statisticalUncertainty,
    qualityStatus: input.qualityStatus,
    isEligibleForFusion,
    isOutOfDistribution,
    oodFeatures,
    reasonCodes: uniqueReasons,
    flags,
  };
}

export function computeCrossModalityDisagreement(scores: number[]): number {
  const valid = scores.filter((s) => isFiniteNumber(s));
  if (valid.length < 2) return 0;
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  const variance = valid.reduce((acc, s) => acc + (s - mean) ** 2, 0) / valid.length;
  const std = Math.sqrt(variance);
  // Normalize 0..50 score std spread into [0, 1] disagreement index
  return Number(clamp01(std / 40).toFixed(3));
}
