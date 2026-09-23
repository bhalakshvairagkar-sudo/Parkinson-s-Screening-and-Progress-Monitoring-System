/**
 * Core Type Definitions
 * AI-Based Multimodal Parkinsonian Pattern Screening and Longitudinal Progress Monitoring System
 * 
 * Strict non-diagnostic framing:
 * - Multimodal Pattern Score (0-100)
 * - Pattern Bands: LOWER, INTERMEDIATE, HIGHER
 * - Confidence-Aware Multimodal Fusion with 3-way ablation baselines
 * - Algorithm Versioning & Signal Quality Flags
 */

export type TestId = 'tremor' | 'tapping' | 'spiral' | 'gait' | 'voice';

export type QualityStatus = 'HIGH_CONFIDENCE' | 'ACCEPTABLE' | 'LOW_CONFIDENCE' | 'INVALID';

export type PatternBand = 'LOWER' | 'INTERMEDIATE' | 'HIGHER';

export type FusionMethod = 'equal' | 'linear_confidence' | 'squared_confidence';

export interface TestMetadata {
  id: TestId;
  name: string;
  category: 'motor' | 'vocal';
  estimatedDurationSeconds: number;
  sensorRequired: 'webcam' | 'microphone' | 'canvas' | 'video_upload';
  instruction: string;
  researchRationale: string;
  mandatoryFeatures: string[];
  advancedFeatures?: string[];
}

export interface TestResult {
  testId: TestId;
  testName: string;
  score: number; // 0 - 100 normalized pattern score
  confidence: number; // 0.0 - 1.0
  quality_status: QualityStatus;
  quality_flags: string[];
  features: Record<string, number>;
  algorithm_version: string;
  feature_version: string;
  timestamp: string;
  summaryNote?: string;
}

export interface FeatureAttribution {
  featureKey: string;
  displayName: string;
  modality: TestId;
  value: number;
  unit: string;
  referenceHealthy: string;
  contribution: number; // Signed points towards pattern score delta
  importancePercent: number; // Absolute attribution percentage (0-100%)
  description: string;
}

export interface FusionComparison {
  method: FusionMethod;
  displayName: string;
  score: number;
  formula: string;
  patternBand: PatternBand;
  modalityWeights: Record<TestId, number>;
  notes: string;
}

export interface FusedSessionAssessment {
  sessionId: string;
  subjectId: string;
  timestamp: string;
  patternScore: number; // 0 - 100
  patternBand: PatternBand;
  activeFusionMethod: FusionMethod;
  overallConfidence: number; // 0.0 - 1.0 (weighted harmonic mean)
  modalityResults: Partial<Record<TestId, TestResult>>;
  modalityWeights: Record<TestId, number>;
  featureAttributions: FeatureAttribution[];
  baselineComparisons: FusionComparison[];
  fusion_version: string;
  systemReliabilityScore: number;
  qualitySummary: {
    highConfidenceCount: number;
    acceptableCount: number;
    lowConfidenceCount: number;
    invalidCount: number;
  };
  researchNotes?: string;
}

export interface LongitudinalSessionSummary {
  sessionId: string;
  date: string;
  patternScore: number;
  patternBand: PatternBand;
  overallConfidence: number;
  tremorScore?: number;
  tappingScore?: number;
  spiralScore?: number;
  gaitScore?: number;
  voiceScore?: number;
  primaryAttribution?: string;
  status: 'completed' | 'partial';
}

export interface NoiseInjectionConfig {
  voiceNoiseLevelDb: number; // 0 = clean, >20 = severe background noise
  lightingDegradationPercent: number; // 0% = ideal, 80% = dark
  handOcclusionRatePercent: number; // 0% = fully tracked, 50% = periodic loss
  gaitLandmarkDropoutPercent: number; // 0% = full body, 40% = truncated frame
  spiralPrematureStop: boolean; // false = completed, true = early lift
}
