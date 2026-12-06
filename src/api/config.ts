/**
 * Centralized API Configuration
 * Never expose secrets in VITE_ variables; only public base URLs and timeouts live here.
 */

export interface ApiRuntimeConfig {
  researchApiBaseUrl: string;
  timeoutMs: number;
  enableResearchApi: boolean;
}

function readEnvString(key: string): string | undefined {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (metaEnv && typeof metaEnv[key] === 'string') {
      return metaEnv[key];
    }
  } catch {
    // Running outside Vite (e.g. Node unit test runner)
  }
  const nodeEnv = (
    globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  if (nodeEnv && typeof nodeEnv[key] === 'string') {
    return nodeEnv[key];
  }
  return undefined;
}

export function getApiConfig(): ApiRuntimeConfig {
  const baseUrl = readEnvString('VITE_RESEARCH_API_URL') || 'http://127.0.0.1:8000';
  const rawTimeout = Number(readEnvString('VITE_API_TIMEOUT_MS') || '5000');
  const flagRaw = readEnvString('VITE_ENABLE_RESEARCH_API');

  return {
    researchApiBaseUrl: baseUrl.replace(/\/+$/, ''),
    timeoutMs: Number.isFinite(rawTimeout) && rawTimeout >= 500 ? rawTimeout : 5000,
    enableResearchApi: flagRaw !== 'false',
  };
}
