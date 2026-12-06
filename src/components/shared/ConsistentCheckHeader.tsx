import React from 'react';
import { ArrowLeft, HelpCircle, Home, XCircle } from 'lucide-react';
import { formatTemplate } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';

interface ConsistentCheckHeaderProps {
  currentIndex: number; // 1..5
  totalChecks?: number;
  remainingChecks: number;
  currentStepLabel: string;
  onHome?: () => void;
  onBack?: () => void;
  onHelp?: () => void;
  onExitCheck?: () => void;
}

/**
 * Fixed-position action bar rendered identically at the top of every check
 * so Home, Back, Progress, Help, and Exit Check always stay in the exact same location.
 */
export const ConsistentCheckHeader: React.FC<ConsistentCheckHeaderProps> = ({
  currentIndex,
  totalChecks = 5,
  remainingChecks,
  currentStepLabel,
  onHome,
  onBack,
  onHelp,
  onExitCheck,
}) => {
  const { t } = useTranslation();

  return (
    <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 sm:px-3.5 py-1.5 shadow-xs flex flex-wrap items-center justify-between gap-2">
      {/* Left: Consistent Home + Back Buttons */}
      <div className="flex items-center gap-1.5">
        {onHome && (
          <button
            type="button"
            onClick={onHome}
            className="min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Home className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
            <span>{t.nav.home}</span>
          </button>
        )}

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
            <span>{t.nav.back}</span>
          </button>
        )}
      </div>

      {/* Center: Clear Check Progress Indicator */}
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center px-1 order-3 w-full sm:order-none sm:w-auto border-t sm:border-t-0 border-slate-100 dark:border-slate-800 pt-1 sm:pt-0">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#102438] dark:text-slate-100 tabular-nums">
          <span>
            {formatTemplate(t.progress.checkOfTotal, {
              current: currentIndex,
              total: totalChecks,
            })}
          </span>
          <span className="text-slate-400">•</span>
          <span className="text-[#1B7890] dark:text-teal-300">
            {formatTemplate(t.progress.remainingCount, { remaining: remainingChecks })}
          </span>
        </div>
        <span className="hidden md:inline text-slate-400">•</span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {currentStepLabel}
        </span>
      </div>

      {/* Right: Consistent Help + Safe Exit Check */}
      <div className="flex items-center gap-1.5">
        {onHelp && (
          <button
            type="button"
            onClick={onHelp}
            className="min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 dark:hover:bg-teal-500/25 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{t.nav.help}</span>
          </button>
        )}

        {onExitCheck && (
          <button
            type="button"
            onClick={onExitCheck}
            className="min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>{t.nav.exitCheck}</span>
          </button>
        )}
      </div>
    </div>
  );
};
