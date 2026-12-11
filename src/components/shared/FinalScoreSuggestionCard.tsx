import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Info,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
  Volume2,
} from 'lucide-react';
import type { FusedSessionAssessment } from '../../types';
import type { AssessmentSession, MultimodalFusionBundle } from '../../core/types';
import { buildScoreGuidanceFromAssessment } from '../../core/guidance/scoreGuidanceEngine';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant } from '../../core/speech/useVoiceAssistant';

interface FinalScoreSuggestionCardProps {
  assessment: FusedSessionAssessment;
  fusionBundle?: MultimodalFusionBundle | null;
  activeV2Session?: AssessmentSession | null;
  variant?: 'dashboard' | 'report' | 'compact';
  onGoToChecks?: () => void;
  onOpenReport?: () => void;
  onViewHistory?: () => void;
}

const TONE_CLASSES = {
  emerald: {
    container:
      'bg-emerald-50/75 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-700/50 print:bg-emerald-50 print:border-emerald-400',
    badge:
      'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40',
    iconBox: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
    stepNum: 'bg-emerald-600 text-white',
  },
  amber: {
    container:
      'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-700/50 print:bg-amber-50 print:border-amber-400',
    badge:
      'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-500/40',
    iconBox: 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300',
    stepNum: 'bg-amber-600 text-white',
  },
  rose: {
    container:
      'bg-rose-50/80 dark:bg-rose-950/25 border-rose-300 dark:border-rose-700/60 print:bg-rose-50 print:border-rose-400',
    badge:
      'bg-rose-100 dark:bg-rose-500/20 text-rose-900 dark:text-rose-200 border-rose-300 dark:border-rose-500/40',
    iconBox: 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300',
    stepNum: 'bg-rose-600 text-white',
  },
  slate: {
    container:
      'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 print:bg-slate-50 print:border-slate-300',
    badge:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
    iconBox: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
    stepNum: 'bg-slate-600 text-white',
  },
} as const;

export const FinalScoreSuggestionCard: React.FC<FinalScoreSuggestionCardProps> = ({
  assessment,
  fusionBundle = null,
  activeV2Session = null,
  variant = 'dashboard',
  onGoToChecks,
  onOpenReport,
  onViewHistory,
}) => {
  const { language } = useTranslation();
  const { effectiveVoiceLanguage, speak } = useVoiceAssistant();

  const guidance = buildScoreGuidanceFromAssessment({
    assessment,
    fusionBundle,
    activeV2Session,
    language,
  });

  const spokenGuidance =
    effectiveVoiceLanguage === language
      ? guidance
      : buildScoreGuidanceFromAssessment({
          assessment,
          fusionBundle,
          activeV2Session,
          language: effectiveVoiceLanguage,
        });

  const palette = TONE_CLASSES[guidance.tone];
  const completedCount = Object.keys(assessment.modalityResults).length;
  const remainingChecks = Math.max(0, 5 - completedCount);

  const ToneIcon =
    guidance.level === 'high'
      ? Stethoscope
      : guidance.level === 'moderate' || guidance.level === 'insufficient'
      ? AlertTriangle
      : CheckCircle2;

  return (
    <section
      aria-label={guidance.uiLabels.sectionTitle}
      className={`border rounded-2xl p-5 sm:p-6 shadow-sm space-y-4 ${palette.container}`}
    >
      {/* Top Row: Section Kicker, Band Badge & Read Aloud */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${palette.iconBox}`}>
            <ToneIcon className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 print:text-slate-700">
                {guidance.uiLabels.sectionTitle}
              </span>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${palette.badge}`}>
                {guidance.badgeLabel}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#102438] dark:text-slate-100 print:text-black">
              {guidance.headline}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => speak(spokenGuidance.spokenSummary, { force: true })}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#0e1a2b] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer print:hidden"
        >
          <Volume2 className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
          <span>{guidance.uiLabels.readAloudBtn}</span>
        </button>
      </div>

      {/* Summary Explanation */}
      <p className="text-xs sm:text-sm text-[#102438] dark:text-slate-200 print:text-black leading-relaxed">
        {guidance.summary}
      </p>

      {/* Numbered "What You Should Do Next" Steps */}
      <div className="bg-white/90 dark:bg-[#09121e]/85 print:bg-white border border-slate-200/80 dark:border-slate-800 print:border-slate-300 rounded-xl p-4 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wide text-[#1B7890] dark:text-teal-300 print:text-teal-800 flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4" />
          <span>{guidance.uiLabels.nextStepsHeading}</span>
        </div>
        <ol className="space-y-2">
          {(variant === 'compact' ? guidance.whatToDoSteps.slice(0, 2) : guidance.whatToDoSteps).map(
            (stepText, index) => (
              <li key={index} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#102438] dark:text-slate-200 print:text-black">
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${palette.stepNum}`}
                >
                  {index + 1}
                </span>
                <span className="leading-snug">{stepText}</span>
              </li>
            )
          )}
        </ol>
      </div>

      {/* Conditional Recheck / Simulated Warnings */}
      {(guidance.recheckTip || guidance.simulatedNotice) && (
        <div className="space-y-2">
          {guidance.recheckTip && (
            <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200 bg-amber-100/70 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-600/40 rounded-xl px-3.5 py-2.5 print:text-amber-950">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
              <span>{guidance.recheckTip}</span>
            </div>
          )}
          {guidance.simulatedNotice && (
            <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 print:text-black">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1B7890] dark:text-teal-300" />
              <span>{guidance.simulatedNotice}</span>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons (Hidden when printing or in Report view where report is already open) */}
      {variant !== 'report' && (onGoToChecks || onOpenReport || onViewHistory) && (
        <div className="flex flex-wrap items-center gap-2.5 pt-1 print:hidden">
          {onGoToChecks && (remainingChecks > 0 || guidance.recheckTip || guidance.level === 'insufficient') && (
            <button
              type="button"
              onClick={onGoToChecks}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#0e1a2b] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
              <span>
                {guidance.level === 'insufficient' || guidance.recheckTip
                  ? guidance.uiLabels.actionRetakeUnclear
                  : guidance.uiLabels.actionFinishChecks}
              </span>
            </button>
          )}

          {onOpenReport && guidance.level !== 'insufficient' && (
            <button
              type="button"
              onClick={onOpenReport}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>{guidance.uiLabels.actionOpenReport}</span>
            </button>
          )}

          {onViewHistory && (
            <button
              type="button"
              onClick={onViewHistory}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#0e1a2b] hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <span>{guidance.uiLabels.actionViewHistory}</span>
              <ArrowRight className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
            </button>
          )}
        </div>
      )}

      {/* Safety / Non-Diagnostic Footer */}
      <div className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400 print:text-slate-700 pt-1">
        <ShieldCheck className="w-4 h-4 text-[#1B7890] dark:text-teal-400 shrink-0 mt-0.5" />
        <span>{guidance.disclaimer}</span>
      </div>
    </section>
  );
};
