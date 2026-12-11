import React, { useState } from 'react';
import {
  Volume2,
  RotateCcw,
  Pause,
  Play,
  Mic,
  MicOff,
  Gauge,
  UserCheck,
  WifiOff,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant } from '../../core/speech/useVoiceAssistant';
import type { SpeechSpeed } from '../../core/speech/voicePreferences';
import { useDeviceLayout } from '../../core/responsive/useDeviceLayout';

interface VoiceAssistantBarProps {
  onSpeakCurrentScreen: () => void;
}

export const VoiceAssistantBar: React.FC<VoiceAssistantBarProps> = ({
  onSpeakCurrentScreen,
}) => {
  const { t } = useTranslation();
  const {
    preferences,
    effectiveVoiceLanguage: activeVoiceLang,
    isSupportedSTT,
    offlineVoiceAvailable,
    isSpeaking,
    isPaused,
    isListening,
    speechSuspended,
    lastHeardTranscript,
    speechError,
    setAutoSpeak,
    setGender,
    setRate,
    setVoiceLanguage,
    setListeningEnabled,
    pauseOrResume,
    repeat,
  } = useVoiceAssistant();
  const device = useDeviceLayout();
  const isCompactBar = device.viewportClass === 'mobile' || device.isCompactHeight;
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);

  if (!preferences.enabled) return null;

  const speeds: Array<{ value: SpeechSpeed; label: string }> = [
    { value: 0.75, label: t.voiceAssist.slow },
    { value: 1, label: t.voiceAssist.normal },
    { value: 1.25, label: t.voiceAssist.fast },
  ];

  return (
    <div className="bg-teal-50/85 dark:bg-[#0d1c2e] border-b border-teal-200 dark:border-slate-800 px-3 sm:px-6 py-1 transition-colors">
      <div className="w-full max-w-[1680px] mx-auto flex flex-wrap items-center justify-between gap-1.5 text-xs">
        {/* Left: Primary Spoken Playback Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSpeakCurrentScreen}
            className="min-h-[32px] px-2.5 sm:px-3 py-1 rounded-lg bg-[#1B7890] hover:bg-[#20A6A0] text-white font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? 'animate-pulse' : ''}`} />
            <span>{t.voiceAssist.speakPage}</span>
          </button>

          <button
            type="button"
            onClick={repeat}
            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-[#1B7890] dark:text-teal-400" />
            <span>{t.voiceAssist.repeat}</span>
          </button>

          {(isSpeaking || isPaused) && (
            <button
              type="button"
              onClick={pauseOrResume}
              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-500/40 font-semibold flex items-center gap-1 cursor-pointer"
            >
              {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span>{isPaused ? t.voiceAssist.resume : t.voiceAssist.pause}</span>
            </button>
          )}

          {/* Hands-Free Voice Command Mic Toggle */}
          {isSupportedSTT && (
            <button
              type="button"
              onClick={() => setListeningEnabled(!preferences.listeningEnabled)}
              disabled={speechSuspended}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                preferences.listeningEnabled && !speechSuspended
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-[#102438] dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#1B7890]'
              }`}
              title={t.voiceAssist.hintsLabel}
            >
              {preferences.listeningEnabled && !speechSuspended ? (
                <>
                  <Mic className={`w-4 h-4 ${isListening ? 'animate-pulse' : ''}`} />
                  <span className="hidden xs:inline sm:inline">
                    {isListening ? t.voiceAssist.listeningLabel : t.voiceAssist.micCommandsOn}
                  </span>
                </>
              ) : (
                <>
                  <MicOff className="w-4 h-4 text-slate-500" />
                  <span className="hidden sm:inline">{t.voiceAssist.micCommandsOff}</span>
                </>
              )}
            </button>
          )}

          {/* Compact mobile / landscape toggle for Voice Settings */}
          <button
            type="button"
            onClick={() => setMobileSettingsOpen((v) => !v)}
            aria-expanded={mobileSettingsOpen}
            className={`${
              isCompactBar ? 'flex' : 'md:hidden flex'
            } min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[#102438] dark:text-slate-200 items-center gap-1 cursor-pointer`}
            title={t.voiceAssist.voiceLabel}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
          </button>

          {lastHeardTranscript && preferences.listeningEnabled && (
            <span className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300 font-medium">
              {t.voiceAssist.heardPrefix}: &ldquo;{lastHeardTranscript}&rdquo;
            </span>
          )}
        </div>

        {/* Right: Personalized Voice (Collapsible on mobile or compact landscape height) */}
        <div
          className={`${
            mobileSettingsOpen
              ? 'flex w-full pt-1.5 border-t border-teal-200/70 dark:border-slate-800'
              : isCompactBar
              ? 'hidden'
              : 'hidden md:flex'
          } flex-wrap items-center gap-1.5 sm:gap-2`}
        >
          {/* Voice Language Picker */}
          <div className="flex items-center gap-0.5 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  setVoiceLanguage(opt.code);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  activeVoiceLang === opt.code
                    ? 'bg-[#1B7890] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={`${t.voiceAssist.voiceLabel}: ${opt.nativeLabel}`}
              >
                {opt.shortCode}
              </button>
            ))}
          </div>

          {/* Female / Male Voice */}
          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <UserCheck className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400 mx-1" />
            {(['female', 'male'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  preferences.gender === g
                    ? 'bg-[#1B7890] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {g === 'female' ? t.voiceAssist.female : t.voiceAssist.male}
              </button>
            ))}
          </div>

          {/* Speech Speed Control */}
          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <Gauge className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400 mx-1" />
            {speeds.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setRate(s.value)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  preferences.rate === s.value
                    ? 'bg-[#1B7890] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Auto-Read Toggle */}
          <button
            type="button"
            onClick={() => setAutoSpeak(!preferences.autoSpeak)}
            className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
              preferences.autoSpeak
                ? 'bg-teal-100 dark:bg-teal-500/20 text-[#102438] dark:text-teal-200 border-teal-300 dark:border-teal-500/40'
                : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700'
            }`}
          >
            {preferences.autoSpeak ? t.voiceAssist.autoReadOn : t.voiceAssist.autoReadOff}
          </button>

          {/* Offline Status Indicator */}
          <span
            className="hidden xl:inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            title={t.voiceAssist.hintsLabel}
          >
            <WifiOff className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            <span>
              {offlineVoiceAvailable ? t.voiceAssist.offlineReady : t.voiceAssist.browserLimited}
            </span>
          </span>
        </div>
      </div>

      {/* Hints & Gentle Error Strip */}
      {(preferences.listeningEnabled || speechError) && (
        <div className="w-full max-w-[1680px] mx-auto mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[#1B7890] dark:text-teal-300 font-medium">
            {t.voiceAssist.hintsLabel}
          </span>
          {speechError && (
            <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
              <AlertCircle className="w-3.5 h-3.5" />
              {speechError}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
