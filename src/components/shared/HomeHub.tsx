import React from 'react';
import {
  Activity,
  Hand,
  PenTool,
  Footprints,
  Mic,
  Play,
  LayoutDashboard,
  FileText,
  HelpCircle,
  CheckCircle2,
  SkipForward,
  Sparkles,
  Globe,
  RotateCcw,
} from 'lucide-react';
import { CheckModality, formatTemplate, LANGUAGE_OPTIONS } from '../../core/i18n/translations';
import { AUTH_TRANSLATIONS } from '../../core/i18n/authTranslations';
import { useTranslation } from '../../core/i18n/useTranslation';
import type { TextSizeOption } from '../../core/auth/profileEngine';
import type { TestId, TestResult } from '../../types';
import { HomeBrainPreview } from './HomeBrainPreview';

interface HomeHubProps {
  completedResults: Partial<Record<TestId, TestResult>>;
  skippedModalities: Record<string, unknown>;
  userName?: string | null;
  textSize?: TextSizeOption;
  onChangeTextSize?: (size: TextSizeOption) => void;
  onStartChecks: (modality?: TestId) => void;
  onExploreBrain3D?: () => void;
  onOpenProgress: () => void;
  onOpenReport: () => void;
  onRunSampleDemo: () => void;
  onNewSession: () => void;
  onOpenHelp: () => void;
}

const CHECK_ORDER: ReadonlyArray<{ id: CheckModality; icon: React.ReactNode }> = [
  { id: 'tremor', icon: <Activity className="w-5 h-5 text-[#1B7890] dark:text-teal-400" /> },
  { id: 'tapping', icon: <Hand className="w-5 h-5 text-cyan-600 dark:text-cyan-400" /> },
  { id: 'spiral', icon: <PenTool className="w-5 h-5 text-sky-600 dark:text-sky-400" /> },
  { id: 'gait', icon: <Footprints className="w-5 h-5 text-blue-600 dark:text-blue-400" /> },
  { id: 'voice', icon: <Mic className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /> },
];

export const HomeHub: React.FC<HomeHubProps> = ({
  completedResults,
  skippedModalities,
  userName = null,
  textSize = 'normal',
  onChangeTextSize,
  onStartChecks,
  onExploreBrain3D,
  onOpenProgress,
  onOpenReport,
  onRunSampleDemo,
  onNewSession,
  onOpenHelp,
}) => {
  const { language, setLanguage, t } = useTranslation();
  const at = AUTH_TRANSLATIONS[language];

  const doneCount = CHECK_ORDER.filter((c) => completedResults[c.id] !== undefined).length;
  const remainingCount = Math.max(0, CHECK_ORDER.length - doneCount);

  return (
    <div className="w-full flex-1 flex flex-col justify-between gap-2.5 sm:gap-3 py-0.5">
      {/* Top Hero + Language Selection Card */}
      <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            {userName && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                {userName}
              </span>
            )}
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30">
              <span>{formatTemplate(t.progress.completedOfTotal, { done: doneCount, total: 5 })}</span>
              <span>•</span>
              <span>{formatTemplate(t.progress.remainingCount, { remaining: remainingCount })}</span>
            </div>
          </div>
          <h1 className="text-lg sm:text-2xl font-bold text-[#102438] dark:text-slate-100 leading-tight">
            {t.home.welcomeTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-snug">
            {t.home.welcomeSubtitle}
          </p>
        </div>

        {/* Clear Language & Text-Size Panel */}
        <div className="bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 sm:p-3 shrink-0 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            <Globe className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
            <span>{t.home.chooseLanguage}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = language === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-[#1B7890] text-white border-[#1B7890] shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-[#102438] dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-[#1B7890]'
                  }`}
                >
                  <span>{opt.nativeLabel}</span>
                </button>
              );
            })}
          </div>
          {onChangeTextSize && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">{at.accessibility.textSizeLabel}:</span>
              {(
                [
                  { v: 'normal', l: at.accessibility.textNormal },
                  { v: 'large', l: at.accessibility.textLarge },
                  { v: 'extra_large', l: at.accessibility.textExtraLarge },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.v}
                  type="button"
                  onClick={() => onChangeTextSize(sz.v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    textSize === sz.v
                      ? 'bg-[#1B7890] text-white border-[#1B7890]'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {sz.l}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Middle: Primary Action Bar + 3D Animated Brain Preview + 3 Easy Steps */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
        {/* Big Clear Action Buttons */}
        <div className="md:col-span-7 lg:col-span-5 bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-sm flex flex-col justify-between gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onStartChecks()}
              className="sm:col-span-2 min-h-[46px] py-2.5 px-5 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{doneCount > 0 ? t.home.continueBtn : t.home.startAllBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenProgress}
              className="min-h-[40px] py-2 px-3.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
              <span>{t.home.viewProgressBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenReport}
              className="min-h-[40px] py-2 px-3.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
              <span>{t.home.viewReportBtn}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onOpenHelp}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{t.nav.help}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onRunSampleDemo}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
                <span>{t.home.sampleDemoBtn}</span>
              </button>

              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={onNewSession}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span>{t.home.newSessionBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Realistic 3D Animated Brain (Silent Looping WebM + Mobile Fallback) */}
        <div className="md:col-span-5 lg:col-span-4 flex flex-col">
          <HomeBrainPreview
            onExploreInteractive={
              onExploreBrain3D ?? (() => onStartChecks('tremor'))
            }
          />
        </div>

        {/* Easy 3-Step Guide */}
        <div className="md:col-span-12 lg:col-span-3 bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-3.5 shadow-sm flex flex-col justify-center space-y-2">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#1B7890] dark:text-teal-400">
            {t.home.howItWorksTitle}
          </h2>
          <ol className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-1 gap-2">
            {t.home.howItWorksSteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-[#102438] dark:text-slate-200 leading-snug">
                <span className="w-5 h-5 rounded-full bg-[#1B7890] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Bottom: The 5 Simple Check Cards */}
      <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-3.5 shadow-sm space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
          {t.home.checksListTitle}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {CHECK_ORDER.map((item, idx) => {
            const copy = t.modalities[item.id];
            const res = completedResults[item.id];
            const skipped = skippedModalities[item.id] !== undefined;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onStartChecks(item.id)}
                className="p-2.5 sm:p-3 rounded-xl bg-[#F4F7FA] dark:bg-slate-950/70 hover:bg-teal-50/70 dark:hover:bg-[#102438] border border-slate-200 dark:border-slate-800 hover:border-[#1B7890] text-left transition-all flex flex-col justify-between gap-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {idx + 1}/5 • {copy.durationBadge}
                  </span>
                  {res ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t.progress.done}
                    </span>
                  ) : skipped ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      <SkipForward className="w-3.5 h-3.5" />
                      {t.progress.skipped}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500">{t.progress.pending}</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {item.icon}
                  <span className="text-xs sm:text-sm font-bold text-[#102438] dark:text-slate-100 truncate">
                    {copy.shortName}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1 leading-snug">
                  {copy.everydayDesc}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
