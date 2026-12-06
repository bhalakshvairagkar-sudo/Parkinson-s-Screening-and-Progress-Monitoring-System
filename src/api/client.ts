/**
 * Typed HTTP API Client
 * Features:
 * - Centralized base URL from config
 * - X-Request-ID correlation header
 * - AbortController timeout support
 * - Safe retries (GET-only, max 1 retry)
 * - Structured ServiceResponse<T> without crashing the main browser app
 */

import type { ApiError, ServiceResponse } from '../core/types/index.ts';
import { getApiConfig } from './config.ts';

export function createRequestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface RequestOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  validator?: (raw: unknown) => T | null;
  baseUrlOverride?: string;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions<T> = {}
): Promise<ServiceResponse<T>> {
  const cfg = getApiConfig();
  const method = options.method ?? 'GET';
  const requestId = createRequestId();
  const baseUrl = (options.baseUrlOverride ?? cfg.researchApiBaseUrl).replace(/\/+$/, '');
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const timeoutMs = options.timeoutMs ?? cfg.timeoutMs;
  const maxAttempts = method === 'GET' ? 2 : 1;

  let lastError: ApiError = {
    code: 'UNKNOWN_ERROR',
    message: 'Request failed before execution.',
    requestId,
    retryable: false,
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    if (options.signal) {
      if (options.signal.aborted) {
        clearTimeout(timer);
        return {
          ok: false,
          data: null,
          error: {
            code: 'REQUEST_CANCELLED',
            message: 'Request cancelled by caller.',
            requestId,
            retryable: false,
          },
          source: 'python_research_api',
          requestId,
        };
      }
      options.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Request-ID': requestId,
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!res.ok) {
        let details: unknown = undefined;
        try {
          details = await res.json();
        } catch {
          // non-JSON body
        }
        lastError = {
          code: `HTTP_${res.status}`,
          message: `Research service returned HTTP ${res.status}`,
          requestId,
          statusCode: res.status,
          retryable: res.status >= 500 && attempt < maxAttempts,
          details,
        };
        if (lastError.retryable) continue;
        return { ok: false, data: null, error: lastError, source: 'python_research_api', requestId };
      }

      const json = await res.json();
      if (options.validator) {
        const validated = options.validator(json);
        if (validated === null) {
          return {
            ok: false,
            data: null,
            error: {
              code: 'SCHEMA_VALIDATION_FAILED',
              message: 'API response failed runtime schema validation.',
              requestId,
              retryable: false,
            },
            source: 'python_research_api',
            requestId,
          };
        }
        return { ok: true, data: validated, error: null, source: 'python_research_api', requestId };
      }

      return { ok: true, data: json as T, error: null, source: 'python_research_api', requestId };
    } catch (err) {
      clearTimeout(timer);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      lastError = {
        code: isAbort ? 'REQUEST_TIMEOUT' : 'SERVICE_UNREACHABLE',
        message: isAbort
          ? `Request timed out after ${timeoutMs}ms.`
          : err instanceof Error
          ? err.message
          : 'Research API unavailable.',
        requestId,
        retryable: !isAbort && attempt < maxAttempts,
      };
      if (!lastError.retryable) {
        return { ok: false, data: null, error: lastError, source: 'python_research_api', requestId };
      }
    }
  }

  return { ok: false, data: null, error: lastError, source: 'python_research_api', requestId };
}
