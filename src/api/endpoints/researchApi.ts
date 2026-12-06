/**
 * Research Service Endpoints Client
 * Safe wrapper around Python FastAPI optional service.
 */

import type { ServiceResponse } from '../../core/types/index.ts';
import { apiRequest } from '../client.ts';
import {
  type EvaluateExperimentPayload,
  type HealthResponse,
  type ResearchModelSummary,
  type RunStatusResponse,
  parseHealthResponse,
  parseModelsResponse,
  parseRunResponse,
} from '../schemas/pythonService.ts';

export const researchApiEndpoints = {
  getHealth(baseUrlOverride?: string): Promise<ServiceResponse<HealthResponse>> {
    return apiRequest('/health', {
      method: 'GET',
      validator: parseHealthResponse,
      baseUrlOverride,
    });
  },

  getModels(baseUrlOverride?: string): Promise<ServiceResponse<ResearchModelSummary[]>> {
    return apiRequest('/models', {
      method: 'GET',
      validator: parseModelsResponse,
      baseUrlOverride,
    });
  },

  evaluateExperiment(
    payload: EvaluateExperimentPayload,
    baseUrlOverride?: string
  ): Promise<ServiceResponse<RunStatusResponse>> {
    return apiRequest('/evaluate', {
      method: 'POST',
      body: payload,
      validator: parseRunResponse,
      timeoutMs: 15000,
      baseUrlOverride,
    });
  },

  getRun(runId: string, baseUrlOverride?: string): Promise<ServiceResponse<RunStatusResponse>> {
    return apiRequest(`/runs/${encodeURIComponent(runId)}`, {
      method: 'GET',
      validator: parseRunResponse,
      baseUrlOverride,
    });
  },

  explainCase(
    payload: { model_id: string; features: Record<string, number> },
    baseUrlOverride?: string
  ): Promise<ServiceResponse<Record<string, unknown>>> {
    return apiRequest('/explain', {
      method: 'POST',
      body: payload,
      baseUrlOverride,
    });
  },

  inferCase(
    payload: { model_id: string; features: Record<string, number> },
    baseUrlOverride?: string
  ): Promise<ServiceResponse<Record<string, unknown>>> {
    return apiRequest('/infer', {
      method: 'POST',
      body: payload,
      baseUrlOverride,
    });
  },
};
