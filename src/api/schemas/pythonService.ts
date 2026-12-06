/**
 * Runtime Response Schemas for Python FastAPI Research Service
 */

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
}

export interface ResearchModelSummary {
  model_id: string;
  name: string;
  modality: string;
  version: string;
  validation_status: string;
  supports_shap: boolean;
  intended_use: string;
}

export interface EvaluateExperimentPayload {
  dataset_id: string;
  model_type: 'random_forest' | 'logistic_regression' | 'xgboost';
  split_strategy: 'participant_grouped_kfold' | 'nested_participant_cv';
  seed: number;
  corruption_scenario?: string;
}

export interface RunStatusResponse {
  run_id: string;
  status: 'completed' | 'failed';
  dataset_id: string;
  model_type: string;
  model_version: string;
  split_strategy: string;
  seed: number;
  metrics: Record<string, number | null>;
  is_simulated: boolean;
  leakage_check_passed: boolean;
  created_at: string;
}

export function parseHealthResponse(raw: unknown): HealthResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if ((r.status !== 'ok' && r.status !== 'degraded') || typeof r.service !== 'string') return null;
  return {
    status: r.status,
    service: r.service,
    version: typeof r.version === 'string' ? r.version : 'unknown',
    timestamp: typeof r.timestamp === 'string' ? r.timestamp : new Date().toISOString(),
  };
}

export function parseModelsResponse(raw: unknown): ResearchModelSummary[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.models)) return null;
  return r.models.filter((m): m is ResearchModelSummary => Boolean(m && typeof m === 'object' && typeof (m as Record<string, unknown>).model_id === 'string'));
}

export function parseRunResponse(raw: unknown): RunStatusResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.run_id !== 'string' || typeof r.metrics !== 'object' || r.metrics === null) return null;
  return raw as RunStatusResponse;
}
