import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Activity,
  ArrowRight,
  Scale,
  ClipboardCheck,
} from 'lucide-react';
import type { FusedSessionAssessment, LongitudinalSessionSummary, TestId } from '../../types';
import type {
  AssessmentSession,
  BaselineComparison,
  ConsentRecord,
  ExplainabilityBundle,
  LongitudinalGranularity,
  MultimodalFusionBundle,
} from '../../core/types';
import { formatPatternBandLabel } from '../../engine/fusionEngine';
import { buildScoreGuidanceFromAssessment } from '../../core/guidance/scoreGuidanceEngine';
import type { IntelligencePlatformContainer } from '../../adapters/futureUI/hooks';
import type { ThemeMode } from '../../core/theme/theme';
import { useTranslation } from '../../core/i18n/useTranslation';
import { LongitudinalTrendChart } from './LongitudinalTrendChart';
import { ResearchWorkbenchPanel } from './ResearchWorkbenchPanel';
import { FinalScoreSuggestionCard } from '../shared/FinalScoreSuggestionCard';

export type DashboardLayer = 'summary' | 'suggestion' | 'longitudinal';

interface ProgressDashboardProps {
  currentAssessment: FusedSessionAssessment | null;
  historySummaries: LongitudinalSessionSummary[];
  viewMode: 'user' | 'reviewer';
  onSelectSession?: (sessionId: string) => void;
  onGoToTest?: () => void;
  onOpenReport?: () => void;
  userLayer?: DashboardLayer;
  onUserLayerChange?: (layer: DashboardLayer) => void;
  platform?: IntelligencePlatformContainer;
  participantId?: string;
  activeConsent?: ConsentRecord | null;
  activeV2Session?: AssessmentSession | null;
  v2Sessions?: AssessmentSession[];
  fusionBundle?: MultimodalFusionBundle | null;
  baselineComparisons?: BaselineComparison[];
  explainabilityBundle?: ExplainabilityBundle | null;
  pythonServiceStatus?: 'checking' | 'online' | 'offline';
  themeMode?: ThemeMode;
}

export const ProgressDashboard: React.FC<ProgressDashboardProps> = ({
  currentAssessment,
  historySummaries,
  viewMode,
  onGoToTest,
  onOpenReport,
  userLayer: controlledLayer,
  onUserLayerChange,
  platform,
  participantId = 'PT-LOCAL-001',
  activeConsent = null,
  activeV2Session = null,
  v2Sessions = [],
  fusionBundle = null,
  baselineComparisons = [],
  explainabilityBundle = null,
  pythonServiceStatus = 'offline',
  themeMode = 'dark',
}) => {
  const { language, t } = useTranslation();
  const [granularity, setGranularity] = useState<LongitudinalGranularity>('session');
  const [includeSimulated, setIncludeSimulated] = useState<boolean>(true);
  const [internalLayer, setInternalLayer] = useState<DashboardLayer>('summary');
  const [historySubTab, setHistorySubTab] = useState<'chart' | 'baseline'>('chart');
  const userLayer = controlledLayer ?? internalLayer;
  const setUserLayer = (next: DashboardLayer) => {
    setInternalLayer(next);
    onUserLayerChange?.(next);
  };

  const longitudinalPoints = useMemo(() => {
    if (!platform || v2Sessions.length === 0) return [];
    return platform.longitudinal.getTrends(v2Sessions, {
      participantId,
      granularity,
      includeSimulated,
    });
  }, [platform, v2Sessions, participantId, granularity, includeSimulated]);

  if (!currentAssessment) {
    return (
      <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center max-w-xl mx-auto my-12 space-y-4 shadow-sm">
        <div className="w-16 h-16 rounded-full bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 flex items-center justify-center mx-auto text-[#1B7890] dark:text-teal-400">
          <Activity className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#102438] dark:text-slate-100">{t.dashboard.noDataTitle}</h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {t.dashboard.noDataDesc}
        </p>
        <button
          type="button"
          onClick={onGoToTest}
          className="min-h-[44px] py-2.5 px-6 bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm font-bold rounded-xl shadow-sm transition-all inline-flex items-center gap-2 cursor-pointer"
        >
          <span>{t.dashboard.startFirstCheck}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const isAbstained = fusionBundle?.abstained ?? false;
  const displayScore = isAbstained ? null : fusionBundle?.primary.combinedScore ?? currentAssessment.patternScore;
  const band = fusionBundle?.primary.patternBand ?? currentAssessment.patternBand;
  const isSimulatedSession =
    activeV2Session?.provenance === 'simulated' ||
    (currentAssessment.researchNotes || '').toLowerCase().includes('synthetic');

  const availableBaselines = baselineComparisons.filter((b) => b.status === 'available');
  const scoreGuidance = buildScoreGuidanceFromAssessment({
    assessment: currentAssessment,
    fusionBundle,
    activeV2Session,
    language,
  });

  return (
    <div className="space-y-2.5 sm:space-y-3 w-full">
      {/* Compact Overview Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 px-4 py-3 rounded-2xl shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1B7890] dark:text-teal-400">
              {viewMode === 'user' ? 'Participant Overview' : 'Research & Clinician Workbench'}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F4F7FA] dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 font-mono">
              {currentAssessment.sessionId}
            </span>
            {isSimulatedSession && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
                SYNTHETIC / DEMO DATA
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-[#102438] dark:text-slate-100">
            {viewMode === 'user'
              ? 'Personal Screening Summary & Longitudinal Trend'
              : 'Confidence-Aware Fusion, Biomarkers & Reproducibility'}
          </h1>
        </div>

        {/* Primary Pattern Score Badge */}
        <div className="bg-[#F4F7FA] dark:bg-[#09121e] border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 rounded-xl flex items-center gap-4 shrink-0 tabular-nums">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Multimodal Pattern Score
            </div>
            {displayScore !== null ? (
              <div className="text-2xl font-extrabold text-[#1B7890] dark:text-teal-300">
                {displayScore} <span className="text-xs font-normal text-slate-500">/ 100</span>
              </div>
            ) : (
              <div className="text-base font-bold text-amber-700 dark:text-amber-300 mt-0.5">INSUFFICIENT DATA</div>
            )}
            <div className="text-[10px] text-slate-600 dark:text-slate-400">
              {displayScore !== null && band ? formatPatternBandLabel(band) : 'Need >= 2 valid checks'}
            </div>
          </div>
          <div className="h-9 w-[1px] bg-slate-300 dark:bg-slate-800" />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">Capture Quality</div>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {fusionBundle?.overallMeasurementQuality !== null &&
              fusionBundle?.overallMeasurementQuality !== undefined
                ? `${Math.round(fusionBundle.overallMeasurementQuality * 100)}%`
                : `${currentAssessment.systemReliabilityScore}%`}
            </div>
            <div className="text-[10px] text-slate-500">
              Uncertainty: {fusionBundle?.overallStatisticalUncertainty ?? '—'}
            </div>
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: PARTICIPANT VIEW (3 Fit-to-Screen Layered Panels) */}
      {viewMode === 'user' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-[#0e1a2b] p-1 rounded-xl border border-slate-200 dark:border-slate-800 w-fit shadow-xs">
            <button
              type="button"
              onClick={() => setUserLayer('summary')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                userLayer === 'summary'
                  ? 'bg-[#1B7890] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#102438] dark:hover:text-slate-200'
              }`}
            >
              {t.dashboard.summaryTab}
            </button>
            <button
              type="button"
              onClick={() => setUserLayer('suggestion')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                userLayer === 'suggestion'
                  ? 'bg-[#1B7890] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#102438] dark:hover:text-slate-200'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>{scoreGuidance.uiLabels.nextStepsHeading}</span>
            </button>
            <button
              type="button"
              onClick={() => setUserLayer('longitudinal')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                userLayer === 'longitudinal'
                  ? 'bg-[#1B7890] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#102438] dark:hover:text-slate-200'
              }`}
            >
              {t.dashboard.historyTab}
            </button>
          </div>

          {userLayer === 'summary' ? (
            <div className="space-y-3">
              {/* 5 Modality Quality & Provenance Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
                {(['tremor', 'tapping', 'spiral', 'gait', 'voice'] as TestId[]).map((tid) => {
                  const res = currentAssessment.modalityResults[tid];
                  const rel = fusionBundle?.reliabilityByModality[tid];
                  const skipped = activeV2Session?.skippedModalities[tid];
                  const modLabel = t.modalities[tid].shortName;
                  return (
                    <div key={tid} className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 p-3.5 rounded-xl space-y-1.5 tabular-nums shadow-sm">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-[#102438] dark:text-slate-200">{modLabel}</span>
                        {res ? (
                          <CheckCircle2
                            className={`w-4 h-4 ${
                              res.quality_status === 'INVALID'
                                ? 'text-rose-500 dark:text-rose-400'
                                : res.quality_status === 'LOW_CONFIDENCE'
                                ? 'text-amber-500 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                        )}
                      </div>
                      <div className="text-2xl font-bold text-[#102438] dark:text-slate-100">
                        {res ? res.score : skipped ? t.progress.skipped : '—'}{' '}
                        {res && <span className="text-xs font-normal text-slate-500">/ 100</span>}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center justify-between">
                        <span>
                          {t.status.confidenceLabel}:{' '}
                          <strong className="text-[#102438] dark:text-slate-200">
                            {rel ? rel.measurementQuality : res ? res.confidence : '—'}
                          </strong>
                        </span>
                        <span className="text-slate-500">
                          {res ? t.progress.done : skipped ? skipped.reason : t.progress.pending}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Summary Strip pointing to Dedicated Layer 2 ("Suggested Next Steps") */}
              <div className="bg-teal-50/80 dark:bg-[#102438]/70 border border-teal-200 dark:border-slate-700/80 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 max-w-3xl">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#1B7890] dark:text-teal-300">
                    {scoreGuidance.badgeLabel}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#102438] dark:text-slate-100">
                    {scoreGuidance.headline}
                  </h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    {scoreGuidance.summary}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setUserLayer('suggestion')}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>{scoreGuidance.uiLabels.nextStepsHeading}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  {onOpenReport && (
                    <button
                      type="button"
                      onClick={onOpenReport}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      {scoreGuidance.uiLabels.actionOpenReport}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : userLayer === 'suggestion' ? (
            <FinalScoreSuggestionCard
              assessment={currentAssessment}
              fusionBundle={fusionBundle}
              activeV2Session={activeV2Session}
              variant="dashboard"
              onGoToChecks={onGoToTest}
              onOpenReport={onOpenReport}
              onViewHistory={() => setUserLayer('longitudinal')}
            />
          ) : (
            <div className="space-y-2.5">
              {/* Sub-layer switch between Trend Graph & Personal Baseline so both fit zero-scroll */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHistorySubTab('chart')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    historySubTab === 'chart'
                      ? 'bg-teal-50 dark:bg-teal-500/20 text-[#1B7890] dark:text-teal-300 border-[#1B7890]/50'
                      : 'bg-white dark:bg-[#0e1a2b] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {t.dashboard.historyTab}
                </button>
                <button
                  type="button"
                  onClick={() => setHistorySubTab('baseline')}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    historySubTab === 'baseline'
                      ? 'bg-teal-50 dark:bg-teal-500/20 text-[#1B7890] dark:text-teal-300 border-[#1B7890]/50'
                      : 'bg-white dark:bg-[#0e1a2b] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  Personal Baseline ({availableBaselines.length})
                </button>
              </div>

              {historySubTab === 'chart' ? (
                <LongitudinalTrendChart
                  points={longitudinalPoints}
                  granularity={granularity}
                  onGranularityChange={setGranularity}
                  includeSimulated={includeSimulated}
                  onIncludeSimulatedChange={setIncludeSimulated}
                  fallbackPoints={
                    includeSimulated
                      ? historySummaries.map((h) => ({
                          label: h.date,
                          score: h.patternScore,
                          sessionId: h.sessionId,
                          isSimulated: true,
                        }))
                      : []
                  }
                  themeMode={themeMode}
                />
              ) : (
                <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Scale className="w-5 h-5 text-[#1B7890] dark:text-teal-400" />
                      <div>
                        <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100">
                          Change from Personal Baseline (Robust Median &amp; IQR)
                        </h3>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          Computed strictly from real non-simulated sessions with acceptable/high capture quality. Never labels deviations as disease progression.
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {availableBaselines.length > 0
                        ? `${availableBaselines.length} Biomarkers Matched`
                        : 'Building Baseline (>=2 real valid sessions)'}
                    </span>
                  </div>

                  {availableBaselines.length === 0 ? (
                    <div className="bg-[#F4F7FA] dark:bg-[#09121e] border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs text-slate-600 dark:text-slate-400">
                      {baselineComparisons[0]?.interpretation ??
                        'Record at least 2 real (non-synthetic) sessions with valid measurement quality to establish your personal median & IQR baseline.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 tabular-nums">
                      {availableBaselines.slice(0, 6).map((b) => (
                        <div key={b.biomarker} className="bg-[#F4F7FA] dark:bg-[#09121e] border border-slate-200 dark:border-slate-800 p-3.5 rounded-xl space-y-1">
                          <div className="flex justify-between text-[11px] font-mono text-[#1B7890] dark:text-teal-300">
                            <span>{b.modality.toUpperCase()}</span>
                            <span>n={b.baselineSampleCount}</span>
                          </div>
                          <div className="text-xs font-semibold text-[#102438] dark:text-slate-200 truncate">{b.biomarker}</div>
                          <div className="text-xs text-slate-700 dark:text-slate-300">
                            Current: <strong>{b.currentValue}</strong> • Median: <strong>{b.baselineValue}</strong>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            Delta: {b.difference !== null && b.difference >= 0 ? `+${b.difference}` : b.difference}{' '}
                            {b.percentageChange !== null ? `(${b.percentageChange}%)` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 2: RESEARCH & REVIEWER WORKBENCH */}
      {viewMode === 'reviewer' && (
        <ResearchWorkbenchPanel
          currentAssessment={currentAssessment}
          platform={platform}
          participantId={participantId}
          activeConsent={activeConsent}
          activeV2Session={activeV2Session}
          fusionBundle={fusionBundle}
          explainabilityBundle={explainabilityBundle}
          pythonServiceStatus={pythonServiceStatus}
        />
      )}
    </div>
  );
};
