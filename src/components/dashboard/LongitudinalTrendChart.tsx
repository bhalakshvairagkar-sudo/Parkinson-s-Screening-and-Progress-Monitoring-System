import React, { useState } from 'react';
import { TrendingUp, Info } from 'lucide-react';
import type { LongitudinalDataPoint, LongitudinalGranularity } from '../../core/types';
import type { ThemeMode } from '../../core/theme/theme';

interface LongitudinalTrendChartProps {
  points: LongitudinalDataPoint[];
  granularity: LongitudinalGranularity;
  onGranularityChange: (g: LongitudinalGranularity) => void;
  includeSimulated: boolean;
  onIncludeSimulatedChange: (inc: boolean) => void;
  fallbackPoints?: { label: string; score: number; sessionId: string; isSimulated?: boolean }[];
  themeMode?: ThemeMode;
}

export const LongitudinalTrendChart: React.FC<LongitudinalTrendChartProps> = ({
  points,
  granularity,
  onGranularityChange,
  includeSimulated,
  onIncludeSimulatedChange,
  fallbackPoints = [],
  themeMode = 'dark',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const isLight = themeMode === 'light';

  const chartData =
    points.length > 0
      ? points.map((p) => ({
          key: p.bucketKey,
          label: p.label,
          score: p.combinedScore,
          quality: p.measurementQuality,
          uncertainty: p.statisticalUncertainty,
          missingCount: p.missingModalities.length,
          isSimulated: p.provenance === 'simulated',
        }))
      : fallbackPoints.map((fp) => ({
          key: fp.sessionId,
          label: fp.label,
          score: fp.score,
          quality: null as number | null,
          uncertainty: null as number | null,
          missingCount: 0,
          isSimulated: fp.isSimulated ?? true,
        }));

  const svgWidth = 680;
  const svgHeight = 165;
  const padLeft = 42;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const validPoints = chartData.map((d, idx) => {
    const x =
      chartData.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (chartData.length - 1)) * plotW;
    const y =
      d.score !== null ? padTop + ((100 - Math.max(0, Math.min(100, d.score))) / 100) * plotH : null;
    return { ...d, idx, x, y };
  });

  const polylineCoords = validPoints
    .filter((pt) => pt.y !== null)
    .map((pt) => `${pt.x.toFixed(1)},${(pt.y as number).toFixed(1)}`)
    .join(' ');

  const gridStroke = isLight ? '#e2e8f0' : '#1e293b';
  const tickFill = isLight ? '#475569' : '#94a3b8';
  const lineColor = isLight ? '#1B7890' : '#20A6A0';
  const valueTextFill = isLight ? '#102438' : '#e2e8f0';
  const pointRingStroke = isLight ? '#ffffff' : '#09121e';

  return (
    <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 space-y-3 sm:space-y-4 shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#1B7890] dark:text-teal-400" />
          <div>
            <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100">
              Longitudinal Pattern Trajectory Over Time
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Within-person tracking (0–100 pattern units). Missing observations remain gaps — never clinical progression claims.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-[#102438] dark:text-slate-300 bg-[#F4F7FA] dark:bg-[#09121e] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSimulated}
              onChange={(e) => onIncludeSimulatedChange(e.target.checked)}
              className="accent-[#1B7890] rounded"
            />
            <span>Include Synthetic/Demo</span>
          </label>

          <div
            className="flex items-center bg-[#F4F7FA] dark:bg-[#09121e] p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px]"
            role="group"
            aria-label="Trend aggregation granularity"
          >
            {(['session', 'daily', 'weekly', 'monthly'] as LongitudinalGranularity[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onGranularityChange(g)}
                className={`px-2 py-1 rounded-md capitalize transition-colors ${
                  granularity === g
                    ? 'bg-[#1B7890] text-white font-semibold shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#102438] dark:hover:text-slate-200'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="bg-[#F4F7FA] dark:bg-[#09121e] border border-dashed border-slate-300 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
          <Info className="w-5 h-5 text-slate-400 dark:text-slate-500 mx-auto" />
          <p className="font-medium text-[#102438] dark:text-slate-300">No Matching Recorded Sessions</p>
          <p>
            Complete real assessment tasks (or enable &ldquo;Include Synthetic/Demo&rdquo;) to plot longitudinal trajectory data.
          </p>
        </div>
      ) : (
        <div className="bg-[#F4F7FA] dark:bg-[#09121e] rounded-xl border border-slate-200 dark:border-slate-800/80 p-3">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto max-h-[clamp(140px,28dvh,280px)] overflow-visible"
            role="img"
            aria-label="Longitudinal Multimodal Pattern Score trend chart"
          >
            {[0, 25, 50, 75, 100].map((val) => {
              const yPos = padTop + ((100 - val) / 100) * plotH;
              return (
                <g key={val}>
                  <line
                    x1={padLeft}
                    y1={yPos}
                    x2={svgWidth - padRight}
                    y2={yPos}
                    stroke={gridStroke}
                    strokeDasharray={val === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={yPos + 4}
                    textAnchor="end"
                    fill={tickFill}
                    fontSize="10"
                    className="font-mono tabular-nums"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            <text
              x={12}
              y={padTop + plotH / 2}
              transform={`rotate(-90 12 ${padTop + plotH / 2})`}
              textAnchor="middle"
              fill={tickFill}
              fontSize="9"
            >
              Pattern Score (0–100)
            </text>

            {validPoints.filter((p) => p.y !== null).length > 1 && (
              <polyline
                fill="none"
                stroke={lineColor}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylineCoords}
              />
            )}

            {validPoints.map((pt) => (
              <g
                key={pt.key}
                onMouseEnter={() => setHoveredIdx(pt.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <text
                  x={pt.x}
                  y={svgHeight - 8}
                  textAnchor="middle"
                  fill={tickFill}
                  fontSize="9.5"
                  className="font-mono"
                >
                  {pt.label}
                </text>

                {pt.y !== null ? (
                  <>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredIdx === pt.idx ? 6 : 4.5}
                      fill={pt.isSimulated ? '#d97706' : lineColor}
                      stroke={pointRingStroke}
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      fill={valueTextFill}
                      fontSize="10"
                      className="font-mono font-semibold tabular-nums"
                    >
                      {pt.score}
                      {pt.isSimulated ? '*' : ''}
                    </text>
                  </>
                ) : (
                  <text
                    x={pt.x}
                    y={padTop + plotH / 2}
                    textAnchor="middle"
                    fill="#d97706"
                    fontSize="9"
                    className="font-mono"
                  >
                    ABSTAINED
                  </text>
                )}
              </g>
            ))}
          </svg>

          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1B7890] dark:bg-[#20A6A0]" /> Real Capture
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600 dark:bg-amber-500" /> *Synthetic / Demo
              </span>
            </div>
            {hoveredIdx !== null && chartData[hoveredIdx] && (
              <span className="font-mono text-[#1B7890] dark:text-teal-300 tabular-nums">
                [{chartData[hoveredIdx].label}] Score: {chartData[hoveredIdx].score ?? 'Abstained'} •
                Quality: {chartData[hoveredIdx].quality ?? 'N/A'} •
                Missing Modalities: {chartData[hoveredIdx].missingCount}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
