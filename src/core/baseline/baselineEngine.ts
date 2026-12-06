/**
 * Personal Baseline Engine
 * Establishes an individual's own within-person reference baseline using repeated valid sessions.
 *
 * Scientific & Ethical Rules:
 * - Uses robust statistics (median, IQR) alongside mean/SD.
 * - Requires minimum valid sample count before enabling comparison.
 * - Excludes simulated/demo sessions and INVALID quality captures from real personal baselines.
 * - Never labels within-person changes as clinical disease progression.
 */

import type {
  AssessmentSession,
  BaselineComparison,
  BaselineStats,
  Modality,
} from '../types/index.ts';
import { getCatalogByModality } from '../biomarkers/catalog.ts';
import { ALL_MODALITIES } from '../fusion/fusionEngineV2.ts';
import { isFiniteNumber } from '../validation/schemas.ts';

export const BASELINE_ENGINE_VERSION = '2.0.0';
export const DEFAULT_MIN_BASELINE_SESSIONS = 2;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

export function computeRobustStats(values: number[]): {
  median: number;
  iqr: number;
  mean: number;
  std: number;
  min: number;
  max: number;
} {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const median = percentile(sorted, 0.5);
  const q1 = percentile(sorted, 0.25);
  const q3 = percentile(sorted, 0.75);
  const iqr = q3 - q1;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const variance =
    n > 1 ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
  return {
    median: Number(median.toFixed(4)),
    iqr: Number(iqr.toFixed(4)),
    mean: Number(mean.toFixed(4)),
    std: Number(Math.sqrt(variance).toFixed(4)),
    min: sorted[0],
    max: sorted[n - 1],
  };
}

export interface ComputeBaselineOptions {
  minimumValidObservations?: number;
  minimumQualityScore?: number;
  excludeSessionId?: string;
  allowSimulated?: boolean;
}

export function buildModalityBaseline(
  historicalSessions: AssessmentSession[],
  modality: Modality,
  biomarkerId: string,
  options: ComputeBaselineOptions = {}
): BaselineStats | null {
  const minObs = options.minimumValidObservations ?? DEFAULT_MIN_BASELINE_SESSIONS;
  const minQuality = options.minimumQualityScore ?? 0.5;

  const validValues: number[] = [];
  const usedSessionIds: string[] = [];

  for (const session of historicalSessions) {
    if (options.excludeSessionId && session.id === options.excludeSessionId) continue;
    if (!options.allowSimulated && session.provenance === 'simulated') continue;
    if (session.status === 'CANCELLED' || session.status === 'FAILED') continue;

    const cap = session.modalityResults[modality];
    if (!cap) continue;
    if (!options.allowSimulated && cap.provenance === 'simulated') continue;
    if (cap.result.quality_status === 'INVALID') continue;
    if (cap.reliability.measurementQuality < minQuality) continue;

    const bm = cap.biomarkers.find((b) => b.id === biomarkerId);
    if (bm && bm.status === 'valid' && bm.value !== null && isFiniteNumber(bm.value)) {
      validValues.push(bm.value);
      usedSessionIds.push(session.id);
    }
  }

  if (validValues.length < minObs) {
    return null;
  }

  const stats = computeRobustStats(validValues);
  return {
    modality,
    biomarkerId,
    median: stats.median,
    iqr: stats.iqr,
    mean: stats.mean,
    std: stats.std,
    min: stats.min,
    max: stats.max,
    sampleCount: validValues.length,
    baselineVersion: BASELINE_ENGINE_VERSION,
    computedAt: new Date().toISOString(),
    sessionIds: usedSessionIds,
  };
}

export function compareSessionToPersonalBaseline(
  currentSession: AssessmentSession,
  historicalSessions: AssessmentSession[],
  options: ComputeBaselineOptions = {}
): BaselineComparison[] {
  const minObs = options.minimumValidObservations ?? DEFAULT_MIN_BASELINE_SESSIONS;
  const minQuality = options.minimumQualityScore ?? 0.5;
  const comparisons: BaselineComparison[] = [];

  for (const modality of ALL_MODALITIES) {
    const cap = currentSession.modalityResults[modality];
    const catalogEntries = getCatalogByModality(modality).filter((e) => e.kind === 'motor_vocal');

    for (const entry of catalogEntries) {
      const bm = cap?.biomarkers.find((b) => b.id === entry.id);
      const currentValue = bm && bm.value !== null && isFiniteNumber(bm.value) ? bm.value : null;

      if (!cap || currentValue === null) {
        comparisons.push({
          modality,
          biomarker: entry.id,
          baselineValue: null,
          currentValue: null,
          difference: null,
          percentageChange: null,
          baselineSampleCount: 0,
          status: 'insufficient_history',
          interpretation: `${entry.name} was not captured in the current session.`,
          baselineVersion: BASELINE_ENGINE_VERSION,
        });
        continue;
      }

      if (cap.result.quality_status === 'INVALID' || cap.reliability.measurementQuality < minQuality) {
        comparisons.push({
          modality,
          biomarker: entry.id,
          baselineValue: null,
          currentValue,
          difference: null,
          percentageChange: null,
          baselineSampleCount: 0,
          status: 'low_quality',
          interpretation: `Baseline comparison withheld because current ${modality} capture quality (${cap.reliability.measurementQuality}) is below threshold.`,
          baselineVersion: BASELINE_ENGINE_VERSION,
        });
        continue;
      }

      const baseline = buildModalityBaseline(historicalSessions, modality, entry.id, {
        ...options,
        excludeSessionId: currentSession.id,
      });

      if (!baseline || baseline.sampleCount < minObs) {
        const count = baseline?.sampleCount ?? 0;
        comparisons.push({
          modality,
          biomarker: entry.id,
          baselineValue: null,
          currentValue,
          difference: null,
          percentageChange: null,
          baselineSampleCount: count,
          status: 'insufficient_history',
          interpretation: `At least ${minObs} prior valid non-simulated sessions are required for a personal baseline (found ${count}).`,
          baselineVersion: BASELINE_ENGINE_VERSION,
        });
        continue;
      }

      const difference = Number((currentValue - baseline.median).toFixed(4));
      const pctDenominator = Math.abs(baseline.median) > 1e-4 ? Math.abs(baseline.median) : null;
      const percentageChange =
        pctDenominator !== null ? Number(((difference / pctDenominator) * 100).toFixed(1)) : null;

      // Robust dispersion estimate: IQR / 1.349 approximates SD, fallback to SD or small tolerance
      const robustScale = baseline.iqr > 1e-4 ? baseline.iqr / 1.349 : baseline.std;
      const zRel =
        robustScale > 1e-4 ? Number((difference / robustScale).toFixed(2)) : null;
      const notableDeviation = zRel !== null ? Math.abs(zRel) >= 2.0 : false;

      comparisons.push({
        modality,
        biomarker: entry.id,
        baselineValue: baseline.median,
        currentValue,
        difference,
        percentageChange,
        baselineSampleCount: baseline.sampleCount,
        status: 'available',
        baselineIqr: baseline.iqr,
        baselineMean: baseline.mean,
        baselineStd: baseline.std,
        zScoreRelativeToSelf: zRel,
        notableDeviationForReview: notableDeviation,
        baselineVersion: BASELINE_ENGINE_VERSION,
        interpretation: notableDeviation
          ? `Observed change from personal baseline (${difference >= 0 ? `+${difference}` : difference} ${entry.unit} vs median ${baseline.median}) flagged for contextual review; not a measure of disease progression.`
          : `Measurement lies within participant's historical variability around personal median (${baseline.median} ${entry.unit}, IQR ${baseline.iqr}).`,
      });
    }
  }

  return comparisons;
}
