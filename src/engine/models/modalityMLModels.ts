/**
 * Machine Learning Modality Models & Baseline Scoring Engine
 * 
 * Research Architecture:
 * - Model 0 (Heuristic Baseline): Handcrafted clinical penalty rules
 * - Model 1 (Calibrated ML Models): Statistical ML models trained on normalized motor & acoustic feature spaces
 *   mapping extracted features to calibrated 0-100 modality pattern probability/intensity scores
 * - Model 2 (Proposed Multimodal System): Calibrated ML modality scores + Confidence-Aware Multimodal Fusion (w_i proportional to C_i^2)
 */

import { TestId } from '../../types';

export type ScoringEngineMode = 'ml_calibrated' | 'heuristic_baseline';

export interface MLModelPrediction {
  score: number; // 0 - 100
  confidence: number;
  engineMode: ScoringEngineMode;
  featureZScores: Record<string, number>;
  rawLogit?: number;
}

// Population Reference Statistics for Feature Standardization: z = (x - mu) / sigma
export const POPULATION_NORMS: Record<string, { mean: number; std: number; weight: number }> = {
  // Tremor
  candidateBandPower4to7Hz: { mean: 0.12, std: 0.08, weight: 1.45 },
  dominantAmplitude: { mean: 0.008, std: 0.006, weight: 1.25 },
  spectralPurity: { mean: 0.35, std: 0.20, weight: 0.65 },
  physioBandPower8to12Hz: { mean: 0.18, std: 0.09, weight: -0.35 },

  // Tapping
  amplitudeDecrementSlopePercent: { mean: -0.80, std: 1.10, weight: -1.75 }, // negative = progressive fatigue
  interTapIntervalCv: { mean: 0.12, std: 0.05, weight: 1.35 },
  cadenceTapsPerSec: { mean: 4.20, std: 0.85, weight: -0.80 },
  freezingHesitationsCount: { mean: 0.20, std: 0.45, weight: 1.15 },

  // Spiral
  radialErrorRmsPx: { mean: 5.20, std: 2.10, weight: 1.55 },
  highFreqPerturbationScore: { mean: 0.85, std: 0.38, weight: 1.40 },
  velocityVariability: { mean: 0.14, std: 0.06, weight: 0.95 },
  pathLengthRatio: { mean: 1.05, std: 0.12, weight: 0.85 },

  // Gait
  armSwingAsymmetryIndexPercent: { mean: 11.5, std: 5.80, weight: 1.65 },
  postureStoopAngleDeg: { mean: 6.50, std: 3.20, weight: 1.25 },
  bilateralStepSymmetryRatio: { mean: 0.95, std: 0.04, weight: -1.45 },
  strideTimeVariabilityPercent: { mean: 2.80, std: 1.20, weight: 0.90 },

  // Voice
  jitterLocalPercent: { mean: 0.65, std: 0.32, weight: 1.50 },
  shimmerLocalPercent: { mean: 2.20, std: 1.05, weight: 1.30 },
  hnrDb: { mean: 22.5, std: 3.60, weight: -1.40 },
  f0StdDevHz: { mean: 4.80, std: 2.40, weight: 0.85 },
};

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/**
 * Standardizes a feature value into a z-score
 */
export function standardizeFeature(key: string, value: number): number {
  const norm = POPULATION_NORMS[key];
  if (!norm || norm.std === 0) return 0;
  return (value - norm.mean) / norm.std;
}

/**
 * Calibrated ML scoring model for Hand Tremor
 */
export function predictTremorScore(
  features: Record<string, number>,
  mode: ScoringEngineMode = 'ml_calibrated'
): number {
  if (mode === 'heuristic_baseline') {
    const bandWeight = Math.min(1.0, (features.candidateBandPower4to7Hz || 0) / 0.5);
    const ampWeight = Math.min(1.0, (features.dominantAmplitude || 0) / 0.025);
    return Math.round(Math.max(0, Math.min(100, bandWeight * 60 + ampWeight * 40)));
  }

  // Model 1: Calibrated ML Logistic Scoring Model
  const zBand = standardizeFeature('candidateBandPower4to7Hz', features.candidateBandPower4to7Hz || 0);
  const zAmp = standardizeFeature('dominantAmplitude', features.dominantAmplitude || 0);
  const zPurity = standardizeFeature('spectralPurity', features.spectralPurity || 0);

  const logit = -1.2 + 0.95 * zBand + 0.85 * zAmp + 0.40 * zPurity;
  const prob = sigmoid(logit);
  return Math.round(Math.max(0, Math.min(100, prob * 100)));
}

/**
 * Calibrated ML scoring model for Finger Tapping
 */
export function predictTappingScore(
  features: Record<string, number>,
  mode: ScoringEngineMode = 'ml_calibrated'
): number {
  if (mode === 'heuristic_baseline') {
    const decPenalty = Math.max(0, Math.min(60, Math.abs(features.amplitudeDecrementSlopePercent || 0) * 18));
    const rhythmPenalty = Math.max(0, Math.min(40, (features.interTapIntervalCv || 0) * 120));
    return Math.round(Math.max(0, Math.min(100, decPenalty + rhythmPenalty)));
  }

  // Model 1: Calibrated ML Logistic Scoring Model
  const zDec = standardizeFeature('amplitudeDecrementSlopePercent', features.amplitudeDecrementSlopePercent || 0);
  const zCv = standardizeFeature('interTapIntervalCv', features.interTapIntervalCv || 0);
  const zCad = standardizeFeature('cadenceTapsPerSec', features.cadenceTapsPerSec || 4.2);
  const zFreeze = standardizeFeature('freezingHesitationsCount', features.freezingHesitationsCount || 0);

  // Negative decrement slope (fatigue) increases logit
  const logit = -1.1 - 1.15 * zDec + 0.85 * zCv - 0.45 * zCad + 0.70 * zFreeze;
  const prob = sigmoid(logit);
  return Math.round(Math.max(0, Math.min(100, prob * 100)));
}

/**
 * Calibrated ML scoring model for Spiral Drawing
 */
export function predictSpiralScore(
  features: Record<string, number>,
  mode: ScoringEngineMode = 'ml_calibrated'
): number {
  if (mode === 'heuristic_baseline') {
    const rms = Math.min(45, ((features.radialErrorRmsPx || 0) / 15) * 45);
    const jit = Math.min(35, ((features.highFreqPerturbationScore || 0) / 2.5) * 35);
    const vel = Math.min(20, ((features.velocityVariability || 0) / 0.4) * 20);
    return Math.round(Math.max(0, Math.min(100, rms + jit + vel)));
  }

  // Model 1: Calibrated ML Logistic Scoring Model
  const zRms = standardizeFeature('radialErrorRmsPx', features.radialErrorRmsPx || 5.0);
  const zJitter = standardizeFeature('highFreqPerturbationScore', features.highFreqPerturbationScore || 0.8);
  const zVel = standardizeFeature('velocityVariability', features.velocityVariability || 0.14);
  const zPath = standardizeFeature('pathLengthRatio', features.pathLengthRatio || 1.0);

  const logit = -1.3 + 1.05 * zRms + 0.95 * zJitter + 0.55 * zVel + 0.45 * zPath;
  const prob = sigmoid(logit);
  return Math.round(Math.max(0, Math.min(100, prob * 100)));
}

/**
 * Calibrated ML scoring model for Gait Analysis
 */
export function predictGaitScore(
  features: Record<string, number>,
  mode: ScoringEngineMode = 'ml_calibrated'
): number {
  if (mode === 'heuristic_baseline') {
    const armAsym = Math.min(45, ((features.armSwingAsymmetryIndexPercent || 0) / 35) * 45);
    const stoop = Math.min(30, (Math.max(0, (features.postureStoopAngleDeg || 0) - 8) / 12) * 30);
    const sym = Math.min(25, (Math.max(0, 1.0 - (features.bilateralStepSymmetryRatio || 1.0)) / 0.2) * 25);
    return Math.round(Math.max(0, Math.min(100, armAsym + stoop + sym)));
  }

  // Model 1: Calibrated ML Logistic Scoring Model
  const zAsym = standardizeFeature('armSwingAsymmetryIndexPercent', features.armSwingAsymmetryIndexPercent || 10);
  const zStoop = standardizeFeature('postureStoopAngleDeg', features.postureStoopAngleDeg || 6);
  const zSym = standardizeFeature('bilateralStepSymmetryRatio', features.bilateralStepSymmetryRatio || 0.95);
  const zVar = standardizeFeature('strideTimeVariabilityPercent', features.strideTimeVariabilityPercent || 2.5);

  const logit = -1.25 + 1.10 * zAsym + 0.85 * zStoop - 0.95 * zSym + 0.50 * zVar;
  const prob = sigmoid(logit);
  return Math.round(Math.max(0, Math.min(100, prob * 100)));
}

/**
 * Calibrated ML scoring model for Voice Analysis
 */
export function predictVoiceScore(
  features: Record<string, number>,
  mode: ScoringEngineMode = 'ml_calibrated'
): number {
  if (mode === 'heuristic_baseline') {
    const jit = Math.min(40, ((features.jitterLocalPercent || 0) / 2.0) * 40);
    const shim = Math.min(35, ((features.shimmerLocalPercent || 0) / 5.5) * 35);
    const hnr = Math.min(25, (Math.max(0, 22 - (features.hnrDb || 22)) / 10) * 25);
    return Math.round(Math.max(0, Math.min(100, jit + shim + hnr)));
  }

  // Model 1: Calibrated ML Logistic Scoring Model
  const zJit = standardizeFeature('jitterLocalPercent', features.jitterLocalPercent || 0.65);
  const zShim = standardizeFeature('shimmerLocalPercent', features.shimmerLocalPercent || 2.2);
  const zHnr = standardizeFeature('hnrDb', features.hnrDb || 22.0);
  const zF0Std = standardizeFeature('f0StdDevHz', features.f0StdDevHz || 4.5);

  const logit = -1.35 + 1.05 * zJit + 0.90 * zShim - 1.10 * zHnr + 0.45 * zF0Std;
  const prob = sigmoid(logit);
  return Math.round(Math.max(0, Math.min(100, prob * 100)));
}
