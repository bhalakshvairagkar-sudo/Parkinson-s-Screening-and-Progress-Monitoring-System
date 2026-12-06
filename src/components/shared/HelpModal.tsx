import React from 'react';
import { HelpCircle, Home, ArrowLeft, XCircle, ShieldCheck, CheckCircle2, X } from 'lucide-react';
import type { CheckModality } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeModality?: CheckModality | null;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose, activeModality = null }) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  const modalityCopy = activeModality ? t.modalities[activeModality] : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="simple-help-title"
    >
      <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-700 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#102438] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-teal-300" />
            <h2 id="simple-help-title" className="text-base sm:text-lg font-bold">
              {t.help.modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
          >
            <X className="w-4 h-4" />
            <span>{t.actions.close}</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto text-sm">
          <p className="text-[#102438] dark:text-slate-200 leading-relaxed">
            {t.help.generalIntro}
          </p>

          {modalityCopy && (
            <div className="bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-700/50 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#1B7890] dark:text-teal-300">
                {t.help.currentCheckHeading}: {modalityCopy.simpleTitle}
              </div>
              <ol className="space-y-2">
                {modalityCopy.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#102438] dark:text-slate-200">
                    <span className="w-5 h-5 rounded-full bg-[#1B7890] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="bg-[#F4F7FA] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t.help.navigationTipsTitle}
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <Home className="w-4 h-4 text-[#1B7890] dark:text-teal-400 shrink-0" />
                <span>{t.help.navigationTips[0]}</span>
              </li>
              <li className="flex items-center gap-2">
                <ArrowLeft className="w-4 h-4 text-[#1B7890] dark:text-teal-400 shrink-0" />
                <span>{t.help.navigationTips[1]}</span>
              </li>
              <li className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{t.help.navigationTips[2]}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{t.help.navigationTips[3]}</span>
              </li>
            </ul>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
            <ShieldCheck className="w-4 h-4 text-[#1B7890] dark:text-teal-400 shrink-0 mt-0.5" />
            <span>{t.help.safetyNote}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#F4F7FA] dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm font-semibold shadow-sm"
          >
            {t.actions.close}
          </button>
        </div>
      </div>
    </div>
  );
};
