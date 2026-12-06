/**
 * Longitudinal Session Management & Storage Engine
 * Stores session assessments locally in browser storage.
 * Provides pre-seeded longitudinal history for immediate demonstration of trend tracking.
 */

import { FusedSessionAssessment, LongitudinalSessionSummary } from '../types';

const STORAGE_KEY = 'neuroscreen_sessions_v1';

export function saveSessionAssessment(assessment: FusedSessionAssessment): void {
  try {
    const existing = loadAllSessionAssessments();
    const updated = [assessment, ...existing.filter((s) => s.sessionId !== assessment.sessionId)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to save assessment to localStorage:', err);
  }
}

export function loadAllSessionAssessments(): FusedSessionAssessment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = getSeededLongitudinalAssessments();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seeded = getSeededLongitudinalAssessments();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed;
  } catch {
    return getSeededLongitudinalAssessments();
  }
}

export function getLongitudinalSummaries(): LongitudinalSessionSummary[] {
  const sessions = loadAllSessionAssessments();
  return sessions.map((s) => ({
    sessionId: s.sessionId,
    date: new Date(s.timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    patternScore: s.patternScore,
    patternBand: s.patternBand,
    overallConfidence: s.overallConfidence,
    tremorScore: s.modalityResults.tremor?.score,
    tappingScore: s.modalityResults.tapping?.score,
    spiralScore: s.modalityResults.spiral?.score,
    gaitScore: s.modalityResults.gait?.score,
    voiceScore: s.modalityResults.voice?.score,
    primaryAttribution: s.featureAttributions[0]?.displayName,
    status: 'completed' as const,
  })).reverse(); // chronological order for graphs
}

/**
 * Pre-seeded realistic longitudinal sessions (demonstrates multi-week symptom tracking)
 */
function getSeededLongitudinalAssessments(): FusedSessionAssessment[] {
  const now = Date.now();
  const DAY_MS = 86400000;

  return [
    {
      sessionId: 'SES-003-CURRENT',
      subjectId: 'SUBJ-DEMO-104',
      timestamp: new Date(now - DAY_MS * 2).toISOString(),
      patternScore: 48,
      patternBand: 'INTERMEDIATE',
      activeFusionMethod: 'squared_confidence',
      overallConfidence: 0.89,
      fusion_version: '1.1.0',
      systemReliabilityScore: 89,
      researchNotes: '[SYNTHETIC DEMO SEED] Pre-loaded illustrative profile for demonstration; not real participant data.',
      qualitySummary: { highConfidenceCount: 4, acceptableCount: 1, lowConfidenceCount: 0, invalidCount: 0 },
      modalityWeights: { tremor: 0.23, tapping: 0.25, spiral: 0.18, gait: 0.20, voice: 0.14 },
      modalityResults: {
        tremor: {
          testId: 'tremor',
          testName: 'Hand Tremor Detection',
          score: 42,
          confidence: 0.92,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 2).toISOString(),
          features: {
            dominantFrequencyHz: 4.8,
            dominantAmplitude: 0.014,
            candidateBandPower4to7Hz: 0.38,
            physioBandPower8to12Hz: 0.12,
            spectralPurity: 0.76,
          },
        },
        tapping: {
          testId: 'tapping',
          testName: 'Finger-Tapping Test',
          score: 56,
          confidence: 0.90,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 2).toISOString(),
          features: {
            cadenceTapsPerSec: 3.4,
            interTapIntervalCv: 0.22,
            amplitudeDecrementSlopePercent: -2.8,
            meanSeparationPx: 72,
            freezingHesitationsCount: 1,
            totalTapsDetected: 14,
          },
        },
        spiral: {
          testId: 'spiral',
          testName: 'Spiral Drawing Test',
          score: 46,
          confidence: 0.88,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 2).toISOString(),
          features: {
            radialErrorMeanPx: 7.8,
            radialErrorRmsPx: 9.4,
            pathLengthRatio: 1.18,
            velocityVariability: 0.24,
            highFreqPerturbationScore: 1.62,
            logDimensionlessJerkLDLJ: -9.8,
          },
        },
        gait: {
          testId: 'gait',
          testName: 'Gait Analysis',
          score: 52,
          confidence: 0.86,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: ['Standardized video upload protocol'],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 2).toISOString(),
          features: {
            cadenceStepsPerMin: 98,
            strideTimeVariabilityPercent: 5.8,
            bilateralStepSymmetryRatio: 0.86,
            postureStoopAngleDeg: 11.2,
            armSwingAsymmetryIndexPercent: 26.5,
            landmarkVisibilityRatio: 0.94,
          },
        },
        voice: {
          testId: 'voice',
          testName: 'Voice Analysis',
          score: 38,
          confidence: 0.89,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 2).toISOString(),
          features: {
            f0MeanHz: 164.2,
            f0StdDevHz: 7.4,
            jitterLocalPercent: 1.25,
            jitterRapPercent: 0.72,
            shimmerLocalPercent: 4.1,
            shimmerApq3Percent: 2.3,
            hnrDb: 17.6,
            snrDb: 24.8,
            clippingRatio: 0.0,
            voicedFrameRatio: 0.84,
            silenceRatio: 0.12,
          },
        },
      },
      baselineComparisons: [
        {
          method: 'equal',
          displayName: 'Baseline 1: Equal Weighting',
          score: 47,
          formula: 'S = (1/M) * sum(S_i)',
          patternBand: 'INTERMEDIATE',
          modalityWeights: { tremor: 0.2, tapping: 0.2, spiral: 0.2, gait: 0.2, voice: 0.2 },
          notes: 'Averages all modalities equally without evaluating sensor quality or reliability.',
        },
        {
          method: 'linear_confidence',
          displayName: 'Baseline 2: Linear Confidence',
          score: 48,
          formula: 'S = sum(S_i * C_i) / sum(C_i)',
          patternBand: 'INTERMEDIATE',
          modalityWeights: { tremor: 0.21, tapping: 0.20, spiral: 0.20, gait: 0.19, voice: 0.20 },
          notes: 'Linearly scales test contribution with sensor confidence.',
        },
        {
          method: 'squared_confidence',
          displayName: 'Proposed: Squared Confidence',
          score: 48,
          formula: 'w_i = (w_base,i * C_i^2) / sum(w_base,k * C_k^2)',
          patternBand: 'INTERMEDIATE',
          modalityWeights: { tremor: 0.23, tapping: 0.25, spiral: 0.18, gait: 0.20, voice: 0.14 },
          notes: 'Accelerates down-weighting of noisy/degraded modalities.',
        },
      ],
      featureAttributions: [
        {
          featureKey: 'amplitudeDecrementSlopePercent',
          displayName: 'Tapping Amplitude Decrement',
          modality: 'tapping',
          value: -2.8,
          unit: '%/cycle',
          referenceHealthy: '> -2.0%',
          contribution: 14.2,
          importancePercent: 32,
          description: 'Progressive reduction in tapping opening amplitude, a movement feature associated with bradykinetic patterns.',
        },
        {
          featureKey: 'armSwingAsymmetryIndexPercent',
          displayName: 'Arm Swing Asymmetry Index',
          modality: 'gait',
          value: 26.5,
          unit: '%',
          referenceHealthy: '< 20.0%',
          contribution: 11.4,
          importancePercent: 26,
          description: 'Relative percentage difference between left and right arm swing amplitudes during walking.',
        },
        {
          featureKey: 'candidateBandPower4to7Hz',
          displayName: '4–7 Hz Candidate Tremor Power',
          modality: 'tremor',
          value: 0.38,
          unit: 'ratio',
          referenceHealthy: '< 0.20',
          contribution: 9.8,
          importancePercent: 22,
          description: 'Fraction of total motion spectral energy within candidate 4–7 Hz tremor frequency band.',
        },
        {
          featureKey: 'radialErrorRmsPx',
          displayName: 'Spiral Radial Deviation (RMS)',
          modality: 'spiral',
          value: 9.4,
          unit: 'px',
          referenceHealthy: '< 8.0 px',
          contribution: 5.6,
          importancePercent: 13,
          description: 'Root-mean-square distance from drawn trajectory to the mathematical Archimedean spiral template.',
        },
        {
          featureKey: 'jitterLocalPercent',
          displayName: 'Vocal Jitter (Pitch Perturbation)',
          modality: 'voice',
          value: 1.25,
          unit: '%',
          referenceHealthy: '< 1.04%',
          contribution: 3.1,
          importancePercent: 7,
          description: 'Cycle-to-cycle variation in fundamental frequency period during sustained vowel phonation.',
        },
      ],
    },
    {
      sessionId: 'SES-002-PRIOR',
      subjectId: 'SUBJ-RESEARCH-104',
      timestamp: new Date(now - DAY_MS * 32).toISOString(),
      patternScore: 42,
      patternBand: 'INTERMEDIATE',
      activeFusionMethod: 'squared_confidence',
      overallConfidence: 0.88,
      fusion_version: '1.1.0',
      systemReliabilityScore: 88,
      qualitySummary: { highConfidenceCount: 5, acceptableCount: 0, lowConfidenceCount: 0, invalidCount: 0 },
      modalityWeights: { tremor: 0.22, tapping: 0.24, spiral: 0.18, gait: 0.20, voice: 0.16 },
      modalityResults: {
        tremor: {
          testId: 'tremor',
          testName: 'Hand Tremor Detection',
          score: 38,
          confidence: 0.90,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 32).toISOString(),
          features: { candidateBandPower4to7Hz: 0.32, dominantAmplitude: 0.012 },
        },
        tapping: {
          testId: 'tapping',
          testName: 'Finger-Tapping Test',
          score: 48,
          confidence: 0.91,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 32).toISOString(),
          features: { amplitudeDecrementSlopePercent: -2.1, cadenceTapsPerSec: 3.6 },
        },
        spiral: {
          testId: 'spiral',
          testName: 'Spiral Drawing Test',
          score: 41,
          confidence: 0.87,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 32).toISOString(),
          features: { radialErrorRmsPx: 8.2, highFreqPerturbationScore: 1.3 },
        },
        gait: {
          testId: 'gait',
          testName: 'Gait Analysis',
          score: 45,
          confidence: 0.85,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 32).toISOString(),
          features: { armSwingAsymmetryIndexPercent: 21.0, bilateralStepSymmetryRatio: 0.89 },
        },
        voice: {
          testId: 'voice',
          testName: 'Voice Analysis',
          score: 34,
          confidence: 0.88,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 32).toISOString(),
          features: { jitterLocalPercent: 1.1, shimmerLocalPercent: 3.6 },
        },
      },
      baselineComparisons: [],
      featureAttributions: [],
    },
    {
      sessionId: 'SES-001-BASELINE',
      subjectId: 'SUBJ-RESEARCH-104',
      timestamp: new Date(now - DAY_MS * 65).toISOString(),
      patternScore: 35,
      patternBand: 'LOWER',
      activeFusionMethod: 'squared_confidence',
      overallConfidence: 0.91,
      fusion_version: '1.1.0',
      systemReliabilityScore: 91,
      qualitySummary: { highConfidenceCount: 5, acceptableCount: 0, lowConfidenceCount: 0, invalidCount: 0 },
      modalityWeights: { tremor: 0.22, tapping: 0.24, spiral: 0.18, gait: 0.20, voice: 0.16 },
      modalityResults: {
        tremor: {
          testId: 'tremor',
          testName: 'Hand Tremor Detection',
          score: 31,
          confidence: 0.94,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 65).toISOString(),
          features: { candidateBandPower4to7Hz: 0.24, dominantAmplitude: 0.009 },
        },
        tapping: {
          testId: 'tapping',
          testName: 'Finger-Tapping Test',
          score: 39,
          confidence: 0.93,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 65).toISOString(),
          features: { amplitudeDecrementSlopePercent: -1.4, cadenceTapsPerSec: 3.9 },
        },
        spiral: {
          testId: 'spiral',
          testName: 'Spiral Drawing Test',
          score: 35,
          confidence: 0.89,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 65).toISOString(),
          features: { radialErrorRmsPx: 7.1, highFreqPerturbationScore: 1.05 },
        },
        gait: {
          testId: 'gait',
          testName: 'Gait Analysis',
          score: 38,
          confidence: 0.88,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 65).toISOString(),
          features: { armSwingAsymmetryIndexPercent: 16.5, bilateralStepSymmetryRatio: 0.92 },
        },
        voice: {
          testId: 'voice',
          testName: 'Voice Analysis',
          score: 30,
          confidence: 0.91,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          algorithm_version: '1.1.0',
          feature_version: '1.0.0',
          timestamp: new Date(now - DAY_MS * 65).toISOString(),
          features: { jitterLocalPercent: 0.88, shimmerLocalPercent: 3.1 },
        },
      },
      baselineComparisons: [],
      featureAttributions: [],
    },
  ];
}
