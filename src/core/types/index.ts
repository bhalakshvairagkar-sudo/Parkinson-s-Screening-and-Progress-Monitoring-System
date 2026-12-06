/**
 * Core Domain Contracts — PARKINSON'S INTELLIGENCE V2
 *
 * UI-independent, framework-agnostic TypeScript interfaces covering:
 * - Digital Biomarkers (provenance, units, quality, confidence, algorithm version)
 * - Assessment Sessions & Consent Governance
 * - Multimodal Fusion, Reliability & Uncertainty, Explainability
 * - Personal Baseline & Longitudinal Monitoring
 * - Research Evaluation, Reviewer Notes & Audit Events
 *
 * Non-diagnostic positioning:
 * All scores represent computational screening pattern intensity (0-100),
 * never clinical diagnosis, disease probability, or disease severity.
 */

import type { FusionMethod, PatternBand, QualityStatus, TestResult } from '../../types/index.ts';

export type Modality = 'tremor' | 'tapping' | 'spiral' | 'gait' | 'voice';

export type MeasurementStatus = 'valid' | 'low_quality' | 'missing' | 'not_applicable';

export type DataProvenance = 'measured' | 'derived' | 'simulated';

export type UserRole = 'patient' | 'researcher' | 'clinician' | 'admin';

export interface DigitalBiomarker {
  id: string;
  modality: Modality;
  name: string;
  value: number | null;
  unit: string;
  qualityScore: number | null; // 0..1 capture quality
  confidence: number | null; // 0..1 heuristic/model confidence
  status: MeasurementStatus;
  timestamp: string; // ISO-8601
  algorithmVersion: string;
  provenance: DataProvenance;
  explanation?: string;
}

export interface BiomarkerCatalogEntry {
  id: string;
  featureKey: string;
  modality: Modality;
  name: string;
  unit: string;
  kind: 'motor_vocal' | 'signal_quality';
  defaultProvenance: DataProvenance;
  minPlausible: number;
  maxPlausible: number;
  direction: 'higher_atypical' | 'lower_atypical' | 'neutral';
  referenceBandLabel: string; // Research hypothesis threshold only, not clinical diagnosis
  explanation: string;
}

export type ReasonCode =
  | 'MODALITY_MISSING'
  | 'MODALITY_SKIPPED'
  | 'MODALITY_INVALID_QUALITY'
  | 'MODALITY_LOW_QUALITY'
  | 'NON_FINITE_INPUT'
  | 'SCORE_OUT_OF_RANGE'
  | 'CONFIDENCE_OUT_OF_RANGE'
  | 'LOW_ELIGIBLE_MODALITY_COUNT'
  | 'HIGH_MODEL_DISAGREEMENT'
  | 'HIGH_INTER_MODALITY_SPREAD'
  | 'OUT_OF_DISTRIBUTION_FEATURE'
  | 'HEURISTIC_CONFIDENCE_NOT_CALIBRATED'
  | 'SIMULATED_OR_DEMO_DATA';

export interface ReliabilityAssessment {
  modality: Modality;
  measurementQuality: number; // 0..1 objective capture signal quality
  modelConfidence: number; // 0..1 model certainty (explicitly tagged heuristic vs calibrated)
  confidenceKind: 'heuristic' | 'calibrated';
  statisticalUncertainty: number; // 0..1 uncertainty margin
  qualityStatus: QualityStatus;
  isEligibleForFusion: boolean;
  isOutOfDistribution: boolean;
  oodFeatures: string[];
  reasonCodes: ReasonCode[];
  flags: string[];
}

export type FusionStrategy = FusionMethod | 'learned_experimental';

export interface FusionModalityInput {
  modality: Modality;
  score: number | null;
  confidence: number | null;
  qualityScore: number | null;
  qualityStatus: QualityStatus;
  provenance?: DataProvenance;
  heuristicScore?: number | null;
}

export interface FusionResult {
  strategy: string;
  combinedScore: number | null;
  modalityWeights: Record<string, number>;
  includedModalities: string[];
  excludedModalities: string[];
  status: 'complete' | 'partial' | 'insufficient_data';
  uncertainty: number | null;
  explanation: string[];
  // Extended V2 metadata for research & governance
  patternBand: PatternBand | null;
  disagreementIndex: number | null;
  reasonCodes: ReasonCode[];
  fusionVersion: string;
  confidenceKind: 'heuristic' | 'calibrated';
  abstained: boolean;
}

export interface MultimodalFusionBundle {
  primary: FusionResult;
  comparators: Record<FusionMethod, FusionResult>;
  reliabilityByModality: Partial<Record<Modality, ReliabilityAssessment>>;
  overallMeasurementQuality: number | null;
  overallStatisticalUncertainty: number | null;
  abstained: boolean;
  reasonCodes: ReasonCode[];
}

export type SessionStatus =
  | 'CREATED'
  | 'IN_PROGRESS'
  | 'PARTIALLY_COMPLETED'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export interface ModalitySkipRecord {
  modality: Modality;
  reason: string;
  skippedAt: string;
}

export interface ModalityCaptureRecord {
  modality: Modality;
  result: TestResult;
  biomarkers: DigitalBiomarker[];
  reliability: ReliabilityAssessment;
  provenance: DataProvenance;
  submissionId: string;
  capturedAt: string;
}

export interface SessionContextMetadata {
  deviceType?: 'desktop' | 'tablet' | 'mobile' | 'unknown';
  environmentNote?: string;
  fatigueSelfReport?: 'low' | 'moderate' | 'high';
  medicationTimingNote?: string;
  isDemoOrSimulated?: boolean;
}

export interface AssessmentSession {
  id: string;
  participantId: string;
  startedAt: string;
  endedAt: string | null;
  status: SessionStatus;
  consentId: string | null;
  appVersion: string;
  algorithmVersions: Partial<Record<Modality, string>> & { fusion?: string };
  contextMetadata: SessionContextMetadata;
  modalityResults: Partial<Record<Modality, ModalityCaptureRecord>>;
  skippedModalities: Partial<Record<Modality, ModalitySkipRecord>>;
  fusionResult: MultimodalFusionBundle | null;
  provenance: DataProvenance;
  failureReason?: string;
  processedSubmissionIds: string[];
}

export interface BaselineStats {
  modality: Modality;
  biomarkerId: string;
  median: number;
  iqr: number;
  mean: number;
  std: number;
  min: number;
  max: number;
  sampleCount: number;
  baselineVersion: string;
  computedAt: string;
  sessionIds: string[];
}

export interface BaselineComparison {
  modality: string;
  biomarker: string;
  baselineValue: number | null;
  currentValue: number | null;
  difference: number | null;
  percentageChange: number | null;
  baselineSampleCount: number;
  status: 'available' | 'insufficient_history' | 'low_quality';
  interpretation: string;
  // Extended non-clinical details
  baselineIqr?: number | null;
  baselineMean?: number | null;
  baselineStd?: number | null;
  zScoreRelativeToSelf?: number | null;
  notableDeviationForReview?: boolean;
  baselineVersion?: string;
}

export type LongitudinalGranularity = 'session' | 'daily' | 'weekly' | 'monthly';

export interface LongitudinalDataPoint {
  bucketKey: string;
  label: string;
  timestamp: string;
  sessionIds: string[];
  combinedScore: number | null;
  measurementQuality: number | null;
  statisticalUncertainty: number | null;
  modalityScores: Partial<Record<Modality, number | null>>;
  biomarkerValues: Record<string, number | null>;
  missingModalities: Modality[];
  provenance: DataProvenance;
  notes?: string;
}

export interface LongitudinalQueryFilter {
  participantId?: string;
  startDateIso?: string;
  endDateIso?: string;
  granularity?: LongitudinalGranularity;
  includeSimulated?: boolean;
  minimumQualityScore?: number;
}

export interface SessionComparisonResult {
  baselineSessionId: string;
  targetSessionId: string;
  combinedScoreDelta: number | null;
  modalityDeltas: Partial<Record<Modality, { from: number | null; to: number | null; delta: number | null }>>;
  qualitySummary: string;
  caveats: string[];
}

export interface FeatureExplanation {
  biomarkerId: string;
  featureKey: string;
  name: string;
  modality: Modality;
  value: number | null;
  unit: string;
  contribution: number;
  importancePercent: number;
  method: 'heuristic_linear_zscore' | 'shap_tree_explainer' | 'logistic_coefficient';
  modelVersion: string;
  explanation: string;
}

export interface ModalityContribution {
  modality: Modality;
  rawScore: number | null;
  weight: number;
  weightedPoints: number;
  qualityScore: number;
  confidence: number;
  status: 'included' | 'excluded' | 'missing';
  reason: string;
}

export interface ExplainabilityBundle {
  sessionId: string;
  modelType: string;
  modelVersion: string;
  attributionMethod: 'heuristic_linear_zscore' | 'shap_tree_explainer' | 'unavailable';
  supportsShap: boolean;
  modalityContributions: ModalityContribution[];
  featureExplanations: FeatureExplanation[];
  fusionWeightRationale: string[];
  disagreementSummary: string;
  uncertaintySummary: string;
  caveats: string[];
}

// Governance, Persistence & Research Registry Entities
export interface UserAccount {
  id: string;
  email: string;
  role: UserRole;
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface ParticipantProfile {
  participantId: string; // pseudonymous e.g. PT-8492
  consentedContext?: {
    ageBand?: string;
    dominantHand?: 'left' | 'right' | 'ambidextrous';
  };
  baselineMinSessions: number;
  createdAt: string;
}

export type ConsentPurpose =
  | 'local_screening_assessment'
  | 'longitudinal_feature_storage'
  | 'pseudonymous_research_export'
  | 'clinician_review_sharing'
  | 'consented_media_retention';

export interface ConsentRecord {
  id: string;
  participantId: string;
  consentVersion: string;
  purposes: ConsentPurpose[];
  grantedAt: string;
  revokedAt: string | null;
  scope: 'local_only' | 'research_derived' | 'clinician_shared';
  retainRawMedia: false | true; // defaults strictly to false
}

export interface ReviewerNote {
  id: string;
  sessionId: string;
  participantId: string;
  authorId: string;
  authorRole: UserRole;
  note: string;
  createdAt: string;
  visibility: 'reviewer_only' | 'shared_with_participant';
}

export interface AuditEvent {
  id: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  resource: string;
  timestamp: string;
  outcome: 'allowed' | 'denied' | 'error';
  metadata?: Record<string, string | number | boolean>;
}

export interface ModelArtifact {
  modelId: string;
  name: string;
  modality: Modality | 'multimodal';
  version: string;
  algorithm: string;
  datasetLineage: string;
  validationStatus: 'research_prototype' | 'cross_validated' | 'external_validated' | 'deprecated';
  supportsShap: boolean;
  intendedUse: string;
  limitations: string;
  checksum?: string;
}

export interface ExperimentRun {
  runId: string;
  datasetId: string;
  datasetVersion: string;
  splitStrategy: 'participant_grouped_kfold' | 'nested_participant_cv' | 'synthetic_ablation';
  seed: number;
  codeCommit?: string;
  modelType: string;
  modelVersion: string;
  corruptionScenario?: string;
  metrics: Record<string, number | null>;
  isSimulated: boolean;
  createdAt: string;
  artifactRefs: string[];
}

export interface DatasetRegistryEntry {
  datasetId: string;
  name: string;
  source: string;
  license: string;
  accessCondition: string;
  modalitiesCovered: Modality[];
  participantCount: number | null;
  recordingCount: number | null;
  pairedFiveModalities: false;
  preprocessingVersion: string;
  notes: string;
}

export interface ApiError {
  code: string;
  message: string;
  requestId: string;
  statusCode?: number;
  retryable: boolean;
  details?: unknown;
}

export interface ServiceResponse<T> {
  ok: boolean;
  data: T | null;
  error: ApiError | null;
  source: 'local_engine' | 'python_research_api';
  requestId: string;
}
