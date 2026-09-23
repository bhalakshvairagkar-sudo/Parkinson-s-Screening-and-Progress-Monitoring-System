/**
 * Confidence Gating & Dynamic Reliability Evaluation Engine
 * Evaluates raw signal and environmental telemetry to compute per-modality confidence C_i in [0.0, 1.0]
 * and assign explicit QualityStatus and diagnostic flags.
 * 
 * Crucial research differentiator:
 * Allows the multimodal fusion layer to down-weight degraded modalities (e.g. low SNR audio, dark lighting)
 * rather than blindly accepting them.
 */

import { QualityStatus, TestId } from '../types';

export interface QualityAssessment {
  confidence: number; // 0.0 - 1.0
  status: QualityStatus;
  flags: string[];
}

export const BASE_WEIGHTS: Record<TestId, number> = {
  tremor: 0.22,
  tapping: 0.24,
  spiral: 0.18,
  gait: 0.20,
  voice: 0.16,
};

/**
 * Evaluates Hand Tremor test reliability
 */
export function evaluateTremorQuality(params: {
  handLandmarkConfidence: number; // 0..1
  frameRateFps: number;
  durationSeconds: number;
  grossMotionSpikes: number; // excessive non-rest hand movements
}): QualityAssessment {
  const flags: string[] = [];
  let score = 1.0;

  if (params.handLandmarkConfidence < 0.6) {
    flags.push('Low hand tracking confidence (<60%)');
    score -= 0.35;
  } else if (params.handLandmarkConfidence < 0.8) {
    flags.push('Marginal hand visibility');
    score -= 0.15;
  }

  if (params.frameRateFps < 20) {
    flags.push(`Low camera frame rate (${params.frameRateFps.toFixed(0)} FPS)`);
    score -= 0.25;
  }

  if (params.durationSeconds < 6) {
    flags.push(`Short hold window (${params.durationSeconds.toFixed(1)}s < 6s)`);
    score -= 0.3;
  }

  if (params.grossMotionSpikes > 3) {
    flags.push('Frequent gross hand adjustments detected');
    score -= 0.2;
  }

  const confidence = Math.max(0.05, Math.min(1.0, score));
  const status: QualityStatus =
    confidence >= 0.8 ? 'HIGH_CONFIDENCE' :
    confidence >= 0.5 ? 'ACCEPTABLE' :
    confidence >= 0.25 ? 'LOW_CONFIDENCE' : 'INVALID';

  return { confidence: Number(confidence.toFixed(2)), status, flags };
}

/**
 * Evaluates Finger Tapping test reliability
 */
export function evaluateTappingQuality(params: {
  tapsDetected: number;
  durationSeconds: number;
  landmarkTrackingConfidence: number;
}): QualityAssessment {
  const flags: string[] = [];
  let score = 1.0;

  if (params.tapsDetected < 6) {
    flags.push(`Insufficient tap cycles detected (${params.tapsDetected} < 6)`);
    score -= 0.45;
  } else if (params.tapsDetected < 10) {
    flags.push(`Limited tap cycles (${params.tapsDetected} cycles)`);
    score -= 0.15;
  }

  if (params.durationSeconds < 5) {
    flags.push(`Short tapping duration (${params.durationSeconds.toFixed(1)}s)`);
    score -= 0.2;
  }

  if (params.landmarkTrackingConfidence < 0.7) {
    flags.push('Intermittent fingertip occlusion');
    score -= 0.25;
  }

  const confidence = Math.max(0.05, Math.min(1.0, score));
  const status: QualityStatus =
    confidence >= 0.8 ? 'HIGH_CONFIDENCE' :
    confidence >= 0.5 ? 'ACCEPTABLE' :
    confidence >= 0.25 ? 'LOW_CONFIDENCE' : 'INVALID';

  return { confidence: Number(confidence.toFixed(2)), status, flags };
}

/**
 * Evaluates Spiral Drawing test reliability
 */
export function evaluateSpiralQuality(params: {
  pointCount: number;
  durationSeconds: number;
  pathLengthRatio: number;
  prematureStop: boolean;
}): QualityAssessment {
  const flags: string[] = [];
  let score = 1.0;

  if (params.prematureStop || params.pointCount < 60) {
    flags.push('Incomplete spiral trajectory (drawing stopped prematurely)');
    score -= 0.5;
  } else if (params.pointCount < 120) {
    flags.push('Low sampling density on canvas');
    score -= 0.15;
  }

  if (params.durationSeconds < 2.5) {
    flags.push(`Rapid drawing (${params.durationSeconds.toFixed(1)}s) - potential rushing`);
    score -= 0.2;
  }

  if (params.pathLengthRatio < 0.4) {
    flags.push('Trajectory covers less than 2 revolutions');
    score -= 0.25;
  }

  const confidence = Math.max(0.05, Math.min(1.0, score));
  const status: QualityStatus =
    confidence >= 0.8 ? 'HIGH_CONFIDENCE' :
    confidence >= 0.5 ? 'ACCEPTABLE' :
    confidence >= 0.25 ? 'LOW_CONFIDENCE' : 'INVALID';

  return { confidence: Number(confidence.toFixed(2)), status, flags };
}

/**
 * Evaluates Gait Analysis test reliability
 */
export function evaluateGaitQuality(params: {
  landmarkVisibilityRatio: number;
  gaitCyclesDetected: number;
  durationSeconds: number;
  isStandardVideo: boolean;
}): QualityAssessment {
  const flags: string[] = [];
  let score = 1.0;

  if (params.landmarkVisibilityRatio < 0.6) {
    flags.push(`Poor lower-limb visibility (${(params.landmarkVisibilityRatio * 100).toFixed(0)}%) - legs partially occluded`);
    score -= 0.45;
  } else if (params.landmarkVisibilityRatio < 0.8) {
    flags.push('Intermittent ankle tracking loss');
    score -= 0.15;
  }

  if (params.gaitCyclesDetected < 3) {
    flags.push(`Few walking cycles captured (${params.gaitCyclesDetected} cycles)`);
    score -= 0.3;
  }

  if (params.durationSeconds < 5) {
    flags.push(`Short walking duration (${params.durationSeconds.toFixed(1)}s)`);
    score -= 0.2;
  }

  if (!params.isStandardVideo) {
    flags.push('Live webcam capture (higher variability than standardized video upload)');
    score -= 0.1;
  }

  const confidence = Math.max(0.05, Math.min(1.0, score));
  const status: QualityStatus =
    confidence >= 0.8 ? 'HIGH_CONFIDENCE' :
    confidence >= 0.5 ? 'ACCEPTABLE' :
    confidence >= 0.25 ? 'LOW_CONFIDENCE' : 'INVALID';

  return { confidence: Number(confidence.toFixed(2)), status, flags };
}

/**
 * Evaluates Voice Analysis test reliability (Audio quality checks)
 */
export function evaluateVoiceQuality(params: {
  snrDb: number;
  clippingRatio: number;
  voicedFrameRatio: number;
  durationSeconds: number;
}): QualityAssessment {
  const flags: string[] = [];
  let score = 1.0;

  if (params.snrDb < 12) {
    flags.push(`Severe background noise (SNR: ${params.snrDb.toFixed(1)} dB < 12 dB)`);
    score -= 0.45;
  } else if (params.snrDb < 18) {
    flags.push(`Moderate ambient noise (SNR: ${params.snrDb.toFixed(1)} dB)`);
    score -= 0.2;
  }

  if (params.clippingRatio > 0.05) {
    flags.push(`Significant audio clipping/distortion (${(params.clippingRatio * 100).toFixed(1)}% clipped)`);
    score -= 0.35;
  }

  if (params.voicedFrameRatio < 0.4) {
    flags.push(`Brief sustained phonation (${(params.voicedFrameRatio * 100).toFixed(0)}% voiced frames)`);
    score -= 0.3;
  }

  if (params.durationSeconds < 2.5) {
    flags.push(`Short audio sample (${params.durationSeconds.toFixed(1)}s)`);
    score -= 0.2;
  }

  const confidence = Math.max(0.05, Math.min(1.0, score));
  const status: QualityStatus =
    confidence >= 0.8 ? 'HIGH_CONFIDENCE' :
    confidence >= 0.5 ? 'ACCEPTABLE' :
    confidence >= 0.25 ? 'LOW_CONFIDENCE' : 'INVALID';

  return { confidence: Number(confidence.toFixed(2)), status, flags };
}

/**
 * Calculates normalized weights for the 3 fusion strategies
 */
export function computeFusionWeights(
  confidences: Record<TestId, number>,
  activeModalities: TestId[],
  method: 'equal' | 'linear_confidence' | 'squared_confidence'
): Record<TestId, number> {
  const weights: Record<TestId, number> = {
    tremor: 0,
    tapping: 0,
    spiral: 0,
    gait: 0,
    voice: 0,
  };

  if (activeModalities.length === 0) return weights;

  if (method === 'equal') {
    const equalW = 1.0 / activeModalities.length;
    for (const m of activeModalities) {
      weights[m] = equalW;
    }
    return weights;
  }

  if (method === 'linear_confidence') {
    let sumW = 0;
    for (const m of activeModalities) {
      const c = Math.max(0.05, confidences[m] ?? 0.5);
      sumW += c;
    }
    for (const m of activeModalities) {
      const c = Math.max(0.05, confidences[m] ?? 0.5);
      weights[m] = c / (sumW || 1);
    }
    return weights;
  }

  // Proposed: Squared Confidence weighting
  // w_i = (w_base,i * C_i^2) / sum(w_base,k * C_k^2)
  let sumWeightedSquared = 0;
  for (const m of activeModalities) {
    const base = BASE_WEIGHTS[m] || 0.2;
    const c = Math.max(0.02, confidences[m] ?? 0.5);
    sumWeightedSquared += base * c * c;
  }

  for (const m of activeModalities) {
    const base = BASE_WEIGHTS[m] || 0.2;
    const c = Math.max(0.02, confidences[m] ?? 0.5);
    weights[m] = (base * c * c) / (sumWeightedSquared || 1);
  }

  return weights;
}
