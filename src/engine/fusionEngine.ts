/**
 * Multimodal Fusion Engine
 * Implements 3-Way Fusion Ablation Baselines:
 * 1. Baseline 1 — Equal Weighting
 * 2. Baseline 2 — Linear Confidence
 * 3. Proposed — Confidence-Aware Squared Weighting
 * 
 * Strict research positioning:
 * Produces a Multimodal Pattern Score (0-100) with non-clinical Pattern Bands (LOWER, INTERMEDIATE, HIGHER).
 * It is NOT a clinical diagnosis or probability of disease.
 */

import {
  FusedSessionAssessment,
  FusionComparison,
  FusionMethod,
  PatternBand,
  TestId,
  TestResult,
} from '../types';
import { computeFusionWeights } from './confidenceGating';
import { generateFeatureAttributions } from './xaiEngine';
import { fuseModalitiesV2 } from '../core/fusion/fusionEngineV2.ts';

export const FUSION_VERSION = '1.1.0';
export const ALGORITHM_VERSION = '1.1.0';
export const FEATURE_VERSION = '1.0.0';

export function getPatternBand(score: number): PatternBand {
  if (score < 36) return 'LOWER';
  if (score < 66) return 'INTERMEDIATE';
  return 'HIGHER';
}

export function formatPatternBandLabel(band: PatternBand): string {
  switch (band) {
    case 'LOWER':
      return 'Lower Pattern Score (0–35)';
    case 'INTERMEDIATE':
      return 'Intermediate Pattern Score (36–65)';
    case 'HIGHER':
      return 'Higher Pattern Score (66–100)';
  }
}

/**
 * Executes multimodal fusion across completed test results
 */
export function fuseAssessments(
  modalityResults: Partial<Record<TestId, TestResult>>,
  selectedMethod: FusionMethod = 'squared_confidence',
  sessionId = `SES-${Date.now().toString(36).toUpperCase()}`,
  subjectId = 'SUBJ-001'
): FusedSessionAssessment {
  const activeModalities = (Object.keys(modalityResults) as TestId[]).filter(
    (id) => modalityResults[id] !== undefined
  );

  const confidences: Record<TestId, number> = {
    tremor: modalityResults.tremor?.confidence ?? 0.5,
    tapping: modalityResults.tapping?.confidence ?? 0.5,
    spiral: modalityResults.spiral?.confidence ?? 0.5,
    gait: modalityResults.gait?.confidence ?? 0.5,
    voice: modalityResults.voice?.confidence ?? 0.5,
  };

  const scores: Record<TestId, number> = {
    tremor: modalityResults.tremor?.score ?? 0,
    tapping: modalityResults.tapping?.score ?? 0,
    spiral: modalityResults.spiral?.score ?? 0,
    gait: modalityResults.gait?.score ?? 0,
    voice: modalityResults.voice?.score ?? 0,
  };

  // Delegate core reliability/validation check via V2 engine (keeps 1-modality progressive preview intact)
  const v2Bundle = fuseModalitiesV2(
    activeModalities.map((id) => ({
      modality: id,
      score: modalityResults[id]!.score,
      confidence: modalityResults[id]!.confidence,
      qualityScore: modalityResults[id]!.confidence,
      qualityStatus: modalityResults[id]!.quality_status,
    })),
    { primaryStrategy: selectedMethod, minimumEligibleModalities: 1 }
  );

  const eligibleModalities = (v2Bundle.primary.includedModalities as TestId[]).length > 0
    ? (v2Bundle.primary.includedModalities as TestId[])
    : activeModalities;

  // 1. Compute scores across the 3 fusion strategies
  const methods: FusionMethod[] = ['equal', 'linear_confidence', 'squared_confidence'];
  const baselineComparisons: FusionComparison[] = [];

  const calculatedScores: Record<FusionMethod, number> = {
    equal: 0,
    linear_confidence: 0,
    squared_confidence: 0,
  };

  const calculatedWeights: Record<FusionMethod, Record<TestId, number>> = {
    equal: computeFusionWeights(confidences, eligibleModalities, 'equal'),
    linear_confidence: computeFusionWeights(confidences, eligibleModalities, 'linear_confidence'),
    squared_confidence: computeFusionWeights(confidences, eligibleModalities, 'squared_confidence'),
  };

  for (const m of methods) {
    const w = calculatedWeights[m];
    let totalS = 0;
    for (const testId of eligibleModalities) {
      totalS += (w[testId] || 0) * (scores[testId] || 0);
    }
    const finalS = v2Bundle.abstained ? 0 : Math.round(Math.max(0, Math.min(100, totalS)));
    calculatedScores[m] = finalS;

    let formulaStr = '';
    let nameStr = '';
    let notes = '';

    if (m === 'equal') {
      nameStr = 'Baseline 1: Equal Weighting';
      formulaStr = 'S = (1/M) * sum(S_i)';
      notes = 'Averages all modalities equally without evaluating sensor quality or reliability.';
    } else if (m === 'linear_confidence') {
      nameStr = 'Baseline 2: Linear Confidence';
      formulaStr = 'S = sum(S_i * C_i) / sum(C_i)';
      notes = 'Linearly scales test contribution with sensor confidence.';
    } else {
      nameStr = 'Proposed: Squared Confidence';
      formulaStr = 'w_i = (w_base,i * C_i^2) / sum(w_base,k * C_k^2)';
      notes = 'Accelerates down-weighting of noisy/degraded modalities to safeguard pattern score robustness.';
    }

    baselineComparisons.push({
      method: m,
      displayName: nameStr,
      score: finalS,
      formula: formulaStr,
      patternBand: getPatternBand(finalS),
      modalityWeights: w,
      notes,
    });
  }

  // 2. Active selection
  const activeScore = calculatedScores[selectedMethod];
  const activeWeights = calculatedWeights[selectedMethod];
  const activeBand = getPatternBand(activeScore);

  // 3. Overall System Confidence (weighted harmonic mean)
  let sumInvC = 0;
  let validCount = 0;
  for (const testId of activeModalities) {
    const c = confidences[testId];
    if (c > 0) {
      sumInvC += 1.0 / c;
      validCount++;
    }
  }
  const overallConfidence = validCount > 0 ? Number((validCount / sumInvC).toFixed(2)) : 0.5;

  // 4. Quality Status Summary Counts
  let highConfidenceCount = 0;
  let acceptableCount = 0;
  let lowConfidenceCount = 0;
  let invalidCount = 0;

  for (const testId of activeModalities) {
    const stat = modalityResults[testId]?.quality_status;
    if (stat === 'HIGH_CONFIDENCE') highConfidenceCount++;
    else if (stat === 'ACCEPTABLE') acceptableCount++;
    else if (stat === 'LOW_CONFIDENCE') lowConfidenceCount++;
    else if (stat === 'INVALID') invalidCount++;
  }

  // 5. Feature Attributions (Transparent Additive Model)
  const featureAttributions = generateFeatureAttributions(modalityResults, activeWeights, activeScore);

  return {
    sessionId,
    subjectId,
    timestamp: new Date().toISOString(),
    patternScore: activeScore,
    patternBand: activeBand,
    activeFusionMethod: selectedMethod,
    overallConfidence,
    modalityResults,
    modalityWeights: activeWeights,
    featureAttributions,
    baselineComparisons,
    fusion_version: FUSION_VERSION,
    systemReliabilityScore: Math.round(overallConfidence * 100),
    qualitySummary: {
      highConfidenceCount,
      acceptableCount,
      lowConfidenceCount,
      invalidCount,
    },
    researchNotes:
      'Research-oriented multimodal pattern assessment. Not a clinical diagnosis of Parkinson\'s disease.',
  };
}
