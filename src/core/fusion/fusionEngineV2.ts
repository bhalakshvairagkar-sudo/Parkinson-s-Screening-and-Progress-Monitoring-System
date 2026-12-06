/**
 * Hardened Multimodal Fusion Engine V2
 *
 * Preserves all 3 required fusion comparators:
 * 1. Equal Weighting:           S = mean(S_i)
 * 2. Linear Confidence:         S = sum(S_i * C_i) / sum(C_i)
 * 3. Proposed Squared Confidence: w_i = (base_i * C_i^2) / sum(base_k * C_k^2), S = sum(w_i * S_i)
 *
 * Adds strict numerical validation, INVALID/missing modality exclusion,
 * minimum-evidence abstention (INSUFFICIENT_DATA), disagreement uncertainty,
 * and normalized weight transparency.
 */

import type { FusionMethod, PatternBand } from '../../types/index.ts';
import type {
  FusionModalityInput,
  FusionResult,
  Modality,
  MultimodalFusionBundle,
  ReasonCode,
  ReliabilityAssessment,
} from '../types/index.ts';
import {
  assessModalityReliability,
  computeCrossModalityDisagreement,
} from '../reliability/reliabilityEngine.ts';
import { clamp01, isFiniteNumber, validateFusionInput } from '../validation/schemas.ts';

export const FUSION_V2_VERSION = '2.0.0';

export const BASE_MODALITY_WEIGHTS: Record<Modality, number> = {
  tremor: 0.22,
  tapping: 0.24,
  spiral: 0.18,
  gait: 0.20,
  voice: 0.16,
};

export const ALL_MODALITIES: Modality[] = ['tremor', 'tapping', 'spiral', 'gait', 'voice'];

export interface FuseModalitiesOptions {
  primaryStrategy?: FusionMethod;
  minimumEligibleModalities?: number; // Default 2; 1 allowed explicitly only for single-test previews
  featureMapByModality?: Partial<Record<Modality, Record<string, number>>>;
}

export function getPatternBandV2(score: number): PatternBand {
  if (score < 36) return 'LOWER';
  if (score < 66) return 'INTERMEDIATE';
  return 'HIGHER';
}

function runSingleFusionStrategy(
  strategy: FusionMethod,
  eligibleInputs: { modality: Modality; score: number; confidence: number; quality: number }[],
  excludedModalities: Modality[],
  reliabilityByModality: Partial<Record<Modality, ReliabilityAssessment>>,
  minRequired: number,
  sharedReasons: ReasonCode[]
): FusionResult {
  const weights: Record<string, number> = {
    tremor: 0,
    tapping: 0,
    spiral: 0,
    gait: 0,
    voice: 0,
  };

  const includedModalities = eligibleInputs.map((i) => i.modality);
  const reasons = [...sharedReasons];

  if (eligibleInputs.length < minRequired || eligibleInputs.length === 0) {
    if (!reasons.includes('LOW_ELIGIBLE_MODALITY_COUNT')) {
      reasons.push('LOW_ELIGIBLE_MODALITY_COUNT');
    }
    return {
      strategy,
      combinedScore: null,
      modalityWeights: weights,
      includedModalities,
      excludedModalities,
      status: 'insufficient_data',
      uncertainty: 1.0,
      explanation: [
        `Insufficient valid evidence for ${strategy} fusion (${eligibleInputs.length} eligible modality/modalities < minimum ${minRequired}).`,
        'Excluded missing, non-finite, or INVALID capture-quality modalities rather than fabricating a score.',
      ],
      patternBand: null,
      disagreementIndex: null,
      reasonCodes: Array.from(new Set(reasons)),
      fusionVersion: FUSION_V2_VERSION,
      confidenceKind: 'heuristic',
      abstained: true,
    };
  }

  // Compute raw unnormalized weights
  const rawWeights: Partial<Record<Modality, number>> = {};
  let denominator = 0;

  for (const item of eligibleInputs) {
    let w = 0;
    if (strategy === 'equal') {
      w = 1.0;
    } else if (strategy === 'linear_confidence') {
      w = Math.max(0.05, item.confidence);
    } else {
      // Proposed squared confidence: w_i = base_i * C_i^2
      const base = BASE_MODALITY_WEIGHTS[item.modality] ?? 0.2;
      const c = Math.max(0.02, item.confidence);
      w = base * c * c;
    }
    rawWeights[item.modality] = w;
    denominator += w;
  }

  if (!Number.isFinite(denominator) || denominator <= 0) {
    return {
      strategy,
      combinedScore: null,
      modalityWeights: weights,
      includedModalities,
      excludedModalities,
      status: 'insufficient_data',
      uncertainty: 1.0,
      explanation: ['Normalization denominator collapsed to zero; abstaining safely.'],
      patternBand: null,
      disagreementIndex: null,
      reasonCodes: Array.from(new Set([...reasons, 'LOW_ELIGIBLE_MODALITY_COUNT'])),
      fusionVersion: FUSION_V2_VERSION,
      confidenceKind: 'heuristic',
      abstained: true,
    };
  }

  let weightedScoreSum = 0;
  let weightedQualitySum = 0;

  for (const item of eligibleInputs) {
    const normalizedW = (rawWeights[item.modality] ?? 0) / denominator;
    weights[item.modality] = Number(normalizedW.toFixed(6));
    weightedScoreSum += normalizedW * item.score;
    weightedQualitySum += normalizedW * item.quality;
  }

  const combinedScore = Math.round(Math.max(0, Math.min(100, weightedScoreSum)));
  const disagreementIndex = computeCrossModalityDisagreement(eligibleInputs.map((i) => i.score));
  if (disagreementIndex > 0.55) {
    reasons.push('HIGH_INTER_MODALITY_SPREAD');
  }

  const missingPenalty = (ALL_MODALITIES.length - eligibleInputs.length) / ALL_MODALITIES.length;
  const meanModalityUncertainty =
    eligibleInputs.reduce((acc, i) => {
      const rel = reliabilityByModality[i.modality];
      return acc + (rel?.statisticalUncertainty ?? 1 - i.quality);
    }, 0) / eligibleInputs.length;

  const uncertainty = Number(
    clamp01(0.45 * (1 - weightedQualitySum) + 0.35 * meanModalityUncertainty + 0.20 * disagreementIndex + 0.15 * missingPenalty).toFixed(3)
  );

  const status: 'complete' | 'partial' =
    eligibleInputs.length === ALL_MODALITIES.length && excludedModalities.length === 0
      ? 'complete'
      : 'partial';

  const explanation: string[] = [];
  if (strategy === 'equal') {
    explanation.push(`Equal weighting averaged ${eligibleInputs.length} eligible modalities with fixed 1/M shares.`);
  } else if (strategy === 'linear_confidence') {
    explanation.push(`Linear-confidence weighting scaled modality influence linearly by C_i across ${eligibleInputs.length} eligible tests.`);
  } else {
    explanation.push(
      `Squared-confidence fusion applied w_i ∝ base_i * C_i^2 across ${eligibleInputs.length} eligible tests to suppress low-quality inputs.`
    );
  }

  if (excludedModalities.length > 0) {
    explanation.push(
      `Excluded ${excludedModalities.length} unavailable/invalid modality(ies): ${excludedModalities.join(', ')}. Weights renormalized across valid inputs.`
    );
  }
  if (disagreementIndex > 0.55) {
    explanation.push(`High cross-modality score spread detected (disagreement=${disagreementIndex}).`);
  }

  return {
    strategy,
    combinedScore,
    modalityWeights: weights,
    includedModalities,
    excludedModalities,
    status,
    uncertainty,
    explanation,
    patternBand: getPatternBandV2(combinedScore),
    disagreementIndex,
    reasonCodes: Array.from(new Set(reasons)),
    fusionVersion: FUSION_V2_VERSION,
    confidenceKind: 'heuristic',
    abstained: false,
  };
}

export function fuseModalitiesV2(
  inputs: FusionModalityInput[],
  options: FuseModalitiesOptions = {}
): MultimodalFusionBundle {
  const primaryStrategy: FusionMethod = options.primaryStrategy ?? 'squared_confidence';
  const minRequired = Math.max(1, options.minimumEligibleModalities ?? 2);

  const byModality = new Map<Modality, FusionModalityInput>();
  for (const item of inputs) {
    byModality.set(item.modality, item);
  }

  const reliabilityByModality: Partial<Record<Modality, ReliabilityAssessment>> = {};
  const eligible: { modality: Modality; score: number; confidence: number; quality: number }[] = [];
  const excluded: Modality[] = [];
  const sharedReasons: ReasonCode[] = ['HEURISTIC_CONFIDENCE_NOT_CALIBRATED'];

  for (const mod of ALL_MODALITIES) {
    const raw = byModality.get(mod);
    if (!raw) {
      excluded.push(mod);
      sharedReasons.push('MODALITY_MISSING');
      continue;
    }

    const schemaCheck = validateFusionInput(raw);
    const reliability = assessModalityReliability({
      modality: mod,
      score: raw.score,
      confidence: raw.confidence,
      qualityScore: raw.qualityScore,
      qualityStatus: raw.qualityStatus,
      features: options.featureMapByModality?.[mod],
      provenance: raw.provenance,
      heuristicScore: raw.heuristicScore,
    });
    reliabilityByModality[mod] = reliability;
    sharedReasons.push(...reliability.reasonCodes);

    if (
      schemaCheck.valid &&
      reliability.isEligibleForFusion &&
      isFiniteNumber(raw.score) &&
      isFiniteNumber(raw.confidence)
    ) {
      eligible.push({
        modality: mod,
        score: raw.score,
        confidence: raw.confidence,
        quality: reliability.measurementQuality,
      });
    } else {
      excluded.push(mod);
    }
  }

  const strategies: FusionMethod[] = ['equal', 'linear_confidence', 'squared_confidence'];
  const comparators = {} as Record<FusionMethod, FusionResult>;

  for (const st of strategies) {
    comparators[st] = runSingleFusionStrategy(
      st,
      eligible,
      excluded,
      reliabilityByModality,
      minRequired,
      sharedReasons
    );
  }

  const primary = comparators[primaryStrategy];

  // Overall measurement quality (weighted harmonic mean across eligible modalities)
  let sumInvQ = 0;
  let countQ = 0;
  for (const item of eligible) {
    if (item.quality > 0) {
      sumInvQ += 1 / item.quality;
      countQ += 1;
    }
  }
  const overallMeasurementQuality =
    countQ > 0 ? Number((countQ / sumInvQ).toFixed(3)) : null;

  return {
    primary,
    comparators,
    reliabilityByModality,
    overallMeasurementQuality,
    overallStatisticalUncertainty: primary.uncertainty,
    abstained: primary.abstained,
    reasonCodes: primary.reasonCodes,
  };
}
