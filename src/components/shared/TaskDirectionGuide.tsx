import React from 'react';
import { ArrowRight, BarChart2, BookOpen, CheckCircle2, Info, Volume2 } from 'lucide-react';
import { CheckModality, TRANSLATIONS } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant } from '../../core/speech/useVoiceAssistant';

const GUIDE_IMAGES: Record<CheckModality, { src: string; alt: string }> = {
  tremor: {
    src: './guides/tremor-guide.png',
    alt: 'Participant holding open hand steadily inside the camera frame',
  },
  tapping: {
    src: './guides/tapping-guide.png',
    alt: 'Close-up hand tapping thumb and index fingertips widely and rapidly',
  },
  spiral: {
    src: './guides/spiral-guide.png',
    alt: 'Stylus tracing smoothly from the center dot outward along the dashed spiral',
  },
  gait: {
    src: './guides/gait-guide.png',
    alt: 'Full-body walking posture captured in side profile with pose landmarks',
  },
  voice: {
    src: './guides/voice-guide.png',
    alt: 'Participant phonating a steady sustained vowel with acoustic waveform',
  },
};

interface TaskDirectionGuideProps {
  modality: CheckModality;
  icon: React.ReactNode;
  versionLabel?: string;
  onProceed: () => void;
  onLoadBenchmark?: () => void;
  proceedLabel?: string;
  extraControls?: React.ReactNode;
  showTechnicalDetails?: boolean;
}

export const TaskDirectionGuide: React.FC<TaskDirectionGuideProps> = ({
  modality,
  icon,
  versionLabel,
  onProceed,
  onLoadBenchmark,
  proceedLabel,
  extraControls,
  showTechnicalDetails = false,
}) => {
  const { t } = useTranslation();
  const { effectiveVoiceLanguage, speak } = useVoiceAssistant();
  const copy = t.modalities[modality];
  const img = GUIDE_IMAGES[modality];

  const handleReadSteps = () => {
    const spokenCopy = TRANSLATIONS[effectiveVoiceLanguage].modalities[modality];
    const script = [
      spokenCopy.simpleTitle,
      spokenCopy.everydayDesc,
      ...spokenCopy.steps,
      spokenCopy.avoidTip ?? '',
    ]
      .filter(Boolean)
      .join('. ');
    speak(script, { force: true });
  };

  return (
    <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm dark:shadow-xl w-full flex-1 flex flex-col justify-between transition-colors">
      {/* Top Layer Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 rounded-xl text-[#1B7890] dark:text-teal-400">
            {icon}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#102438] dark:text-slate-100">
                {copy.simpleTitle}
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30">
                {t.progress.step1Of2}
              </span>
              {showTechnicalDetails && versionLabel && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                  {versionLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {copy.everydayDesc}
            </p>
          </div>
        </div>

        {showTechnicalDetails && extraControls && (
          <div className="flex flex-wrap items-center gap-2">{extraControls}</div>
        )}
      </div>

      {/* Main Single-Screen 2-Column Guide Body (side-by-side on tablets, landscape phones & desktops) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-5 items-center my-auto py-2">
        {/* Left: Visual Direction Card */}
        <div className="md:col-span-5 lg:col-span-6 space-y-2">
          <div className="bg-[#0c1624] rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-md overflow-hidden flex items-center justify-center p-1.5">
            <img
              src={img.src}
              alt={img.alt}
              className="w-full h-[clamp(155px,30dvh,360px)] object-contain rounded-lg"
              loading="eager"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {copy.setupBadges.map((badge) => (
              <div
                key={badge.label}
                className="px-2.5 py-1.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center"
              >
                <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                  {badge.label}
                </div>
                <div className="text-[11px] sm:text-xs font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                  {badge.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Step-by-Step Protocol + Large Proceed Button */}
        <div className="md:col-span-7 lg:col-span-6 flex flex-col justify-between space-y-2.5 sm:space-y-3">
          <div className="bg-[#F4F7FA] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#1B7890] dark:text-teal-400">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{t.progress.step1Of2}</span>
              </div>
              <button
                type="button"
                onClick={handleReadSteps}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-teal-50 dark:hover:bg-slate-800 border border-teal-200 dark:border-teal-700/60 text-[#1B7890] dark:text-teal-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t.voiceAssist.speakPage}</span>
              </button>
            </div>

            <ol className="space-y-2">
              {copy.steps.map((step, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-[#102438] dark:text-slate-200 leading-snug"
                >
                  <span className="shrink-0 w-6 h-6 rounded-full bg-[#1B7890] text-white font-bold text-[11px] flex items-center justify-center mt-0.5 shadow-xs">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            {copy.avoidTip && (
              <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0e1a2b] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
                <Info className="w-3.5 h-3.5 shrink-0 text-[#1B7890] dark:text-teal-400 mt-0.5" />
                <span>{copy.avoidTip}</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.everydayDesc}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={onProceed}
              className="flex-1 min-h-[44px] py-2.5 px-5 bg-[#1B7890] hover:bg-[#20A6A0] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <span>{proceedLabel ?? t.actions.proceedToCheck}</span>
              <ArrowRight className="w-5 h-5" />
            </button>

            {onLoadBenchmark && (
              <button
                type="button"
                onClick={onLoadBenchmark}
                className="min-h-[52px] py-3.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
              >
                <BarChart2 className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
                <span>{t.actions.trySample}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
