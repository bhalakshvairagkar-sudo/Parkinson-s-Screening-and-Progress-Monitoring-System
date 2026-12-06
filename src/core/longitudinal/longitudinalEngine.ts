/**
 * Longitudinal Monitoring Engine
 * Processes real stored assessment sessions into structured time-series aggregations:
 * - Granularities: session, daily, weekly, monthly
 * - Preserves missing observations explicitly (null)
 * - Tracks capture quality & provenance per time bucket
 * - Never invents historical measurements or infers clinical progression
 */

import type {
  AssessmentSession,
  DataProvenance,
  LongitudinalDataPoint,
  LongitudinalGranularity,
  LongitudinalQueryFilter,
  Modality,
} from '../types/index.ts';
import { ALL_MODALITIES } from '../fusion/fusionEngineV2.ts';
import { isFiniteNumber } from '../validation/schemas.ts';

function formatDateBucket(date: Date, granularity: LongitudinalGranularity, sessionId: string): {
  key: string;
  label: string;
} {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');

  if (granularity === 'session') {
    return {
      key: sessionId,
      label: `${year}-${month}-${day}`,
    };
  }
  if (granularity === 'daily') {
    return {
      key: `${year}-${month}-${day}`,
      label: `${year}-${month}-${day}`,
    };
  }
  if (granularity === 'monthly') {
    return {
      key: `${year}-${month}`,
      label: `${year}-${month}`,
    };
  }

  // Weekly: ISO week Monday bucket
  const d = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - dayNum + 1);
  const wy = d.getUTCFullYear();
  const wm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const wd = String(d.getUTCDate()).padStart(2, '0');
  return {
    key: `W-${wy}-${wm}-${wd}`,
    label: `Week of ${wy}-${wm}-${wd}`,
  };
}

function meanNullable(vals: (number | null)[]): number | null {
  const finite = vals.filter((v): v is number => v !== null && isFiniteNumber(v));
  if (finite.length === 0) return null;
  return Number((finite.reduce((a, b) => a + b, 0) / finite.length).toFixed(2));
}

export function buildLongitudinalSeries(
  sessions: AssessmentSession[],
  filter: LongitudinalQueryFilter = {}
): LongitudinalDataPoint[] {
  const granularity: LongitudinalGranularity = filter.granularity ?? 'session';
  const startMs = filter.startDateIso ? Date.parse(filter.startDateIso) : null;
  const endMs = filter.endDateIso ? Date.parse(filter.endDateIso) : null;
  const minQuality = filter.minimumQualityScore ?? 0;

  const filtered = sessions
    .filter((s) => {
      if (filter.participantId && s.participantId !== filter.participantId) return false;
      if (filter.includeSimulated === false && s.provenance === 'simulated') return false;
      if (s.status === 'CANCELLED' || s.status === 'FAILED') return false;

      const ts = Date.parse(s.startedAt);
      if (startMs !== null && ts < startMs) return false;
      if (endMs !== null && ts > endMs) return false;

      const q = s.fusionResult?.overallMeasurementQuality ?? 1;
      if (minQuality > 0 && q < minQuality) return false;
      return true;
    })
    .slice()
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));

  const buckets = new Map<string, { label: string; items: AssessmentSession[] }>();

  for (const s of filtered) {
    const dt = new Date(s.startedAt);
    const { key, label } = formatDateBucket(dt, granularity, s.id);
    const existing = buckets.get(key);
    if (existing) {
      existing.items.push(s);
    } else {
      buckets.set(key, { label, items: [s] });
    }
  }

  const points: LongitudinalDataPoint[] = [];

  for (const [bucketKey, group] of buckets.entries()) {
    const items = group.items;
    const combinedScore = meanNullable(items.map((s) => s.fusionResult?.primary.combinedScore ?? null));
    const measurementQuality = meanNullable(
      items.map((s) => s.fusionResult?.overallMeasurementQuality ?? null)
    );
    const statisticalUncertainty = meanNullable(
      items.map((s) => s.fusionResult?.overallStatisticalUncertainty ?? null)
    );

    const modalityScores: Partial<Record<Modality, number | null>> = {};
    const missingModalities: Modality[] = [];
    const biomarkerMap = new Map<string, (number | null)[]>();

    for (const mod of ALL_MODALITIES) {
      const modVals: (number | null)[] = [];
      for (const s of items) {
        const cap = s.modalityResults[mod];
        if (!cap || cap.result.quality_status === 'INVALID') {
          modVals.push(null);
          continue;
        }
        modVals.push(cap.result.score);

        for (const bm of cap.biomarkers) {
          const arr = biomarkerMap.get(bm.id) ?? [];
          arr.push(bm.status === 'valid' ? bm.value : null);
          biomarkerMap.set(bm.id, arr);
        }
      }

      const avg = meanNullable(modVals);
      modalityScores[mod] = avg;
      if (avg === null) {
        missingModalities.push(mod);
      }
    }

    const biomarkerValues: Record<string, number | null> = {};
    for (const [bmId, vals] of biomarkerMap.entries()) {
      biomarkerValues[bmId] = meanNullable(vals);
    }

    const hasSimulated = items.some((s) => s.provenance === 'simulated');
    const provenance: DataProvenance = hasSimulated ? 'simulated' : items[0].provenance;

    const contextNotes = items
      .map((s) => s.contextMetadata.environmentNote)
      .filter((n): n is string => Boolean(n))
      .join('; ');

    points.push({
      bucketKey,
      label: group.label,
      timestamp: items[items.length - 1].startedAt,
      sessionIds: items.map((s) => s.id),
      combinedScore,
      measurementQuality,
      statisticalUncertainty,
      modalityScores,
      biomarkerValues,
      missingModalities,
      provenance,
      notes: contextNotes || undefined,
    });
  }

  return points;
}

export function extractBiomarkerTrendSeries(
  points: LongitudinalDataPoint[],
  biomarkerId: string
): { label: string; timestamp: string; value: number | null; provenance: DataProvenance }[] {
  return points.map((pt) => ({
    label: pt.label,
    timestamp: pt.timestamp,
    value: pt.biomarkerValues[biomarkerId] ?? null,
    provenance: pt.provenance,
  }));
}
