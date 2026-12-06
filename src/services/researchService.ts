/**
 * Research Service
 * Combines built-in dataset registry metadata with optional Python FastAPI Research Service calls.
 * Always degrades gracefully to offline/local mode if Python service is unavailable.
 */

import type {
  DatasetRegistryEntry,
  ModelArtifact,
  ServiceResponse,
} from '../core/types/index.ts';
import { researchApiEndpoints } from '../api/endpoints/researchApi.ts';
import type {
  EvaluateExperimentPayload,
  HealthResponse,
  ResearchModelSummary,
  RunStatusResponse,
} from '../api/schemas/pythonService.ts';

export const RESEARCH_DATASET_REGISTRY: DatasetRegistryEntry[] = [
  {
    datasetId: 'uci_parkinsons_voice',
    name: "Oxford Parkinson's Voice Dataset (UCI)",
    source: 'UCI Machine Learning Repository / Little et al. (2009)',
    license: 'CC BY 4.0 / Academic Research',
    accessCondition: 'Public benchmark CSV; subject ID mapped from `name` column for participant-grouped splits',
    modalitiesCovered: ['voice'],
    participantCount: 31,
    recordingCount: 195,
    pairedFiveModalities: false,
    preprocessingVersion: 'voice-v2.0',
    notes: 'Acoustic perturbation features only (195 sustained vowel phonations across 31 subjects).',
  },
  {
    datasetId: 'kaggle_spiral_kinematics',
    name: 'Parkinson Spiral Drawing Benchmark Distribution',
    source: 'Public Drawing Benchmark Protocol / Zham et al. (2017) reference parameterization',
    license: 'Research / Educational',
    accessCondition: 'Evaluates radial deviation, velocity variability, jitter, path ratio, LDLJ',
    modalitiesCovered: ['spiral'],
    participantCount: null,
    recordingCount: null,
    pairedFiveModalities: false,
    preprocessingVersion: 'spiral-v2.0',
    notes: 'Single-modality kinematics dataset; not paired with voice/gait/tapping participants.',
  },
  {
    datasetId: 'synthetic_5mod_ablation_v2',
    name: 'Controlled 5-Modality Fusion Simulation Cohort (SYNTHETIC)',
    source: 'Local Monte Carlo Simulator (N=500 generated profiles)',
    license: 'MIT (Project Synthetic Data)',
    accessCondition: 'Synthetic simulation for controlled missingness and sensor-noise ablation only',
    modalitiesCovered: ['tremor', 'tapping', 'spiral', 'gait', 'voice'],
    participantCount: 500,
    recordingCount: 500,
    pairedFiveModalities: false,
    preprocessingVersion: 'ablation-v2.0',
    notes: 'EXPLICITLY SYNTHETIC: Public datasets do not pair all 5 modalities on the same human participants.',
  },
];

export const LOCAL_MODEL_ARTIFACTS: ModelArtifact[] = [
  {
    modelId: 'ts_zscore_logistic_v1',
    name: 'Browser Z-Score Logistic Pattern Scorers (5 Modalities)',
    modality: 'multimodal',
    version: '1.1.0',
    algorithm: 'Standardized population z-score logistic transform + Heuristic Model 0 baseline',
    datasetLineage: 'Literature-informed parameter weights (not fitted on private clinic cohort)',
    validationStatus: 'research_prototype',
    supportsShap: false,
    intendedUse: 'Real-time client-side screening pattern indicator and linear feature attribution.',
    limitations: 'Probabilistic calibration against held-out multi-site clinical cohorts has not been performed.',
  },
  {
    modelId: 'ts_squared_confidence_fusion_v2',
    name: 'Confidence-Aware Squared Multimodal Fusion',
    modality: 'multimodal',
    version: '2.0.0',
    algorithm: 'w_i = base_i * C_i^2 / sum(base_k * C_k^2) with INVALID gating and abstention',
    datasetLineage: 'Stage B synthetic robustness ablation across 6 corruption scenarios',
    validationStatus: 'research_prototype',
    supportsShap: false,
    intendedUse: 'Suppressing low-quality/noisy modalities relative to equal-weight and linear-confidence comparators.',
    limitations: 'Quality confidence is a signal-fidelity heuristic, not calibrated posterior probability.',
  },
];

export class ResearchService {
  getDatasetRegistry(): DatasetRegistryEntry[] {
    return [...RESEARCH_DATASET_REGISTRY];
  }

  getLocalModelRegistry(): ModelArtifact[] {
    return [...LOCAL_MODEL_ARTIFACTS];
  }

  async checkPythonServiceHealth(baseUrlOverride?: string): Promise<ServiceResponse<HealthResponse>> {
    return researchApiEndpoints.getHealth(baseUrlOverride);
  }

  async listRemoteModels(
    baseUrlOverride?: string
  ): Promise<ServiceResponse<ResearchModelSummary[]>> {
    const res = await researchApiEndpoints.getModels(baseUrlOverride);
    if (!res.ok) {
      // Graceful non-crashing degradation: return empty list with structured error preserved
      return {
        ...res,
        data: [],
      };
    }
    return res;
  }

  async runRemoteEvaluation(
    payload: EvaluateExperimentPayload,
    baseUrlOverride?: string
  ): Promise<ServiceResponse<RunStatusResponse>> {
    return researchApiEndpoints.evaluateExperiment(payload, baseUrlOverride);
  }

  async getRemoteRun(
    runId: string,
    baseUrlOverride?: string
  ): Promise<ServiceResponse<RunStatusResponse>> {
    return researchApiEndpoints.getRun(runId, baseUrlOverride);
  }
}
