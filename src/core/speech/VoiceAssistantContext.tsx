import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSpeechRecognitionLocale,
  selectBestCommandAlternative,
  SpeechAlternativeInput,
  VoiceCommandIntent,
} from './commands';
import { formatSpeechText, splitSpeechChunks } from './pronunciation';
import { VoiceAssistantContext, VoiceCommandListener } from './useVoiceAssistant';
import {
  doesVoiceMatchLanguage,
  getInitialVoicePreferences,
  getPitchForVoice,
  resolveUtteranceLocale,
  saveVoicePreferences,
  selectBestVoice,
  SpeechSpeed,
  VoiceGender,
  VoicePreferences,
} from './voicePreferences';
import { LanguageCode } from '../i18n/translations';
import { useTranslation } from '../i18n/useTranslation';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
  resultIndex: number;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const INTERRUPT_INTENTS = new Set<VoiceCommandIntent>([
  'pause',
  'exit',
  'repeat',
  'home',
  'help',
  'language_en',
  'language_hi',
  'language_mr',
]);

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function playOfflineCueTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
    setTimeout(() => {
      if (ctx.state !== 'closed') ctx.close().catch(() => {});
    }, 260);
  } catch {
    // ignore Web Audio errors
  }
}

export const VoiceAssistantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language } = useTranslation();

  const [preferences, setPreferences] = useState<VoicePreferences>(() =>
    getInitialVoicePreferences()
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      return window.speechSynthesis.getVoices();
    }
    return [];
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechSuspended, setSpeechSuspended] = useState(false);
  const [lastHeardTranscript, setLastHeardTranscript] = useState<string | null>(null);
  const [lastCommand, setLastCommand] = useState<VoiceCommandIntent | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const isSupportedTTS =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const isSupportedSTT = getSpeechRecognitionCtor() !== null;
  const offlineVoiceAvailable = voices.some((v) => v.localService) || voices.length > 0;

  const lastSpokenTextRef = useRef<string>('');
  const listenersRef = useRef<Set<VoiceCommandListener>>(new Set());
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isSpeakingRef = useRef(false);
  const lastSpeechEndedAtRef = useRef<number>(0);
  const voicesRef = useRef<SpeechSynthesisVoice[]>(voices);

  useEffect(() => {
    voicesRef.current = voices;
  }, [voices]);

  // Playback session & GC guard refs for reliable multi-sentence TTS queueing
  const playbackSessionRef = useRef<number>(0);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watchdogTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPlaybackTimers = useCallback(() => {
    if (speakDelayTimerRef.current !== null) {
      clearTimeout(speakDelayTimerRef.current);
      speakDelayTimerRef.current = null;
    }
    if (watchdogTimerRef.current !== null) {
      clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  }, []);

  const updatePreferences = useCallback((patch: Partial<VoicePreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      saveVoicePreferences(next);
      return next;
    });
  }, []);

  // Load OS speechSynthesis voices dynamically (handles delayed Chromium voice population)
  useEffect(() => {
    if (!isSupportedTTS) return;
    const synth = window.speechSynthesis;
    const handleVoicesChanged = () => {
      const nextVoices = synth.getVoices();
      if (nextVoices.length > 0) {
        setVoices(nextVoices);
      }
    };
    synth.addEventListener?.('voiceschanged', handleVoicesChanged);
    const pollTimer =
      voices.length === 0
        ? setTimeout(() => {
            const fetched = synth.getVoices();
            if (fetched.length > 0) setVoices(fetched);
          }, 250)
        : null;
    return () => {
      synth.removeEventListener?.('voiceschanged', handleVoicesChanged);
      if (pollTimer !== null) clearTimeout(pollTimer);
    };
  }, [isSupportedTTS, voices.length]);

  const stopSpeaking = useCallback(() => {
    playbackSessionRef.current += 1;
    clearPlaybackTimers();
    activeUtteranceRef.current = null;
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setIsPaused(false);
    if (isSupportedTTS) {
      window.speechSynthesis.cancel();
    }
  }, [clearPlaybackTimers, isSupportedTTS]);

  // Synchronize voice language whenever the user changes the UI screen language
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleUiLangChange = () => {
      stopSpeaking();
      updatePreferences({ voiceLanguage: null });
    };
    window.addEventListener('pi-ui-language-changed', handleUiLangChange);
    return () => {
      window.removeEventListener('pi-ui-language-changed', handleUiLangChange);
    };
  }, [stopSpeaking, updatePreferences]);

  const effectiveVoiceLanguage: LanguageCode = preferences.voiceLanguage ?? language;

  const speak = useCallback(
    (rawText: string, options?: { force?: boolean; language?: LanguageCode }) => {
      if (!rawText) return;
      lastSpokenTextRef.current = rawText;

      if (!preferences.enabled && !options?.force) return;

      const effectiveLang = options?.language ?? preferences.voiceLanguage ?? language;
      const formatted = formatSpeechText(rawText, effectiveLang);
      if (!formatted) return;

      const chunks = splitSpeechChunks(formatted, 175);
      if (chunks.length === 0) return;

      if (!isSupportedTTS) {
        playOfflineCueTone();
        return;
      }

      const synth = window.speechSynthesis;
      const sessionId = ++playbackSessionRef.current;
      clearPlaybackTimers();
      activeUtteranceRef.current = null;

      const liveVoices =
        voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices();
      const preferOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      const candidateVoice = selectBestVoice(
        liveVoices,
        effectiveLang,
        preferences.gender,
        preferOffline
      );
      const matchedVoice = doesVoiceMatchLanguage(candidateVoice, effectiveLang)
        ? candidateVoice
        : null;
      const fallbackLocale = getSpeechRecognitionLocale(effectiveLang);
      const targetLocale = resolveUtteranceLocale(matchedVoice, fallbackLocale);
      const targetPitch = getPitchForVoice(matchedVoice, preferences.gender);

      const enqueueChunk = (idx: number) => {
        if (sessionId !== playbackSessionRef.current) return;
        if (idx >= chunks.length) {
          activeUtteranceRef.current = null;
          isSpeakingRef.current = false;
          lastSpeechEndedAtRef.current = Date.now();
          setIsSpeaking(false);
          setIsPaused(false);
          return;
        }

        const chunkText = chunks[idx];
        const utterance = new SpeechSynthesisUtterance(chunkText);
        utterance.lang = targetLocale;
        utterance.rate = preferences.rate;
        utterance.pitch = targetPitch;
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        // Keep strong ref so Chromium GC cannot drop utterance & lose onend
        activeUtteranceRef.current = utterance;

        if (watchdogTimerRef.current !== null) {
          clearTimeout(watchdogTimerRef.current);
        }
        watchdogTimerRef.current = setTimeout(() => {
          if (sessionId !== playbackSessionRef.current) return;
          activeUtteranceRef.current = null;
          isSpeakingRef.current = false;
          lastSpeechEndedAtRef.current = Date.now();
          setIsSpeaking(false);
          setIsPaused(false);
        }, Math.max(12000, Math.round((chunkText.length * 140) / Math.max(0.5, preferences.rate))));

        utterance.onstart = () => {
          if (sessionId !== playbackSessionRef.current) return;
          isSpeakingRef.current = true;
          setIsSpeaking(true);
          setIsPaused(false);
          setSpeechError(null);
        };

        utterance.onend = () => {
          if (watchdogTimerRef.current !== null) {
            clearTimeout(watchdogTimerRef.current);
            watchdogTimerRef.current = null;
          }
          if (sessionId !== playbackSessionRef.current) return;
          enqueueChunk(idx + 1);
        };

        utterance.onerror = () => {
          if (watchdogTimerRef.current !== null) {
            clearTimeout(watchdogTimerRef.current);
            watchdogTimerRef.current = null;
          }
          if (sessionId !== playbackSessionRef.current) return;
          activeUtteranceRef.current = null;
          isSpeakingRef.current = false;
          lastSpeechEndedAtRef.current = Date.now();
          setIsSpeaking(false);
          setIsPaused(false);
        };

        synth.resume?.();
        synth.speak(utterance);
      };

      // Chrome/Edge drops utterances if synth.speak runs synchronously right after synth.cancel()
      const wasActive = synth.speaking || synth.pending;
      if (wasActive) {
        synth.cancel();
        speakDelayTimerRef.current = setTimeout(() => {
          speakDelayTimerRef.current = null;
          enqueueChunk(0);
        }, 45);
      } else {
        enqueueChunk(0);
      }
    },
    [
      clearPlaybackTimers,
      isSupportedTTS,
      language,
      preferences.enabled,
      preferences.gender,
      preferences.rate,
      preferences.voiceLanguage,
    ]
  );

  const repeat = useCallback(() => {
    if (lastSpokenTextRef.current) {
      speak(lastSpokenTextRef.current, { force: true });
    } else {
      playOfflineCueTone();
    }
  }, [speak]);

  const pauseOnly = useCallback(() => {
    if (!isSupportedTTS) return;
    const synth = window.speechSynthesis;
    if (synth.speaking || isSpeakingRef.current) {
      synth.pause();
      setIsPaused(true);
    }
  }, [isSupportedTTS]);

  const pauseOrResume = useCallback(() => {
    if (!isSupportedTTS) return;
    const synth = window.speechSynthesis;
    if (synth.paused || isPaused) {
      synth.resume();
      setIsPaused(false);
    } else if (synth.speaking || isSpeaking) {
      synth.pause();
      setIsPaused(true);
    }
  }, [isPaused, isSpeaking, isSupportedTTS]);

  const subscribeToCommands = useCallback((listener: VoiceCommandListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      playbackSessionRef.current += 1;
      clearPlaybackTimers();
      if (isSupportedTTS) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearPlaybackTimers, isSupportedTTS]);

  // Hands-free SpeechRecognition loop synchronized with preferred voiceLanguage & alternative ranking
  useEffect(() => {
    const RecognitionCtor = getSpeechRecognitionCtor();
    const shouldListen =
      RecognitionCtor !== null &&
      preferences.enabled &&
      preferences.listeningEnabled &&
      !speechSuspended;

    if (!shouldListen || !RecognitionCtor) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // ignore stop error
        }
        recognitionRef.current = null;
      }
      return;
    }

    let cancelled = false;
    let restartTimer: ReturnType<typeof setTimeout> | null = null;
    const recognitionLang = preferences.voiceLanguage ?? language;
    const recognition = new RecognitionCtor();
    recognition.lang = getSpeechRecognitionLocale(recognitionLang);
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    recognition.onstart = () => {
      if (!cancelled) {
        setIsListening(true);
        setSpeechError(null);
      }
    };

    recognition.onresult = (event) => {
      if (cancelled) return;
      const idx = Math.max(0, Math.min(event.results.length - 1, event.resultIndex ?? event.results.length - 1));
      const latestResult = event.results[idx];
      if (!latestResult || latestResult.length === 0) return;

      const alternatives: SpeechAlternativeInput[] = [];
      for (let i = 0; i < latestResult.length; i++) {
        const alt = latestResult[i];
        if (alt?.transcript) {
          alternatives.push({
            transcript: alt.transcript,
            confidence: alt.confidence,
          });
        }
      }
      if (alternatives.length === 0) return;

      const match = selectBestCommandAlternative(alternatives, recognitionLang);
      const displayTranscript = (match?.transcript ?? alternatives[0].transcript).trim();
      if (!displayTranscript) return;

      setLastHeardTranscript(displayTranscript);
      if (!match || !match.parsed.intent) return;

      const intent = match.parsed.intent;

      // Suppress TTS speaker self-echo except explicit interrupt / playback-control intents
      if (isSpeakingRef.current && !INTERRUPT_INTENTS.has(intent)) {
        return;
      }
      const msSinceSpeechEnd = Date.now() - lastSpeechEndedAtRef.current;
      if (!isSpeakingRef.current && msSinceSpeechEnd < 320 && !INTERRUPT_INTENTS.has(intent)) {
        return;
      }

      setLastCommand(intent);
      if (intent === 'repeat') {
        repeat();
      } else if (intent === 'pause') {
        pauseOnly();
      } else if (intent === 'resume') {
        pauseOrResume();
      } else if (intent === 'language_en') {
        stopSpeaking();
        updatePreferences({ voiceLanguage: 'en' });
      } else if (intent === 'language_hi') {
        stopSpeaking();
        updatePreferences({ voiceLanguage: 'hi' });
      } else if (intent === 'language_mr') {
        stopSpeaking();
        updatePreferences({ voiceLanguage: 'mr' });
      }
      listenersRef.current.forEach((cb) => cb(intent, displayTranscript));
    };

    recognition.onerror = (ev) => {
      if (cancelled) return;
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setSpeechError('Microphone permission needed for voice commands.');
        updatePreferences({ listeningEnabled: false });
      } else if (ev.error === 'audio-capture') {
        setSpeechError('No working microphone detected for voice commands.');
        updatePreferences({ listeningEnabled: false });
      } else if (ev.error === 'language-not-supported') {
        setSpeechError('Selected voice recognition language is not supported by this browser.');
      } else if (ev.error === 'network') {
        setSpeechError('Offline: spoken guidance works offline; voice mic recognition needs browser speech connection.');
        updatePreferences({ listeningEnabled: false });
      }
    };

    recognition.onend = () => {
      if (cancelled) {
        setIsListening(false);
        return;
      }
      if (restartTimer !== null) clearTimeout(restartTimer);
      restartTimer = setTimeout(() => {
        restartTimer = null;
        if (cancelled) return;
        try {
          recognition.start();
        } catch {
          setIsListening(false);
        }
      }, 260);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      // ignore start race
    }

    return () => {
      cancelled = true;
      if (restartTimer !== null) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
      setIsListening(false);
      try {
        recognition.onend = null;
        recognition.stop();
      } catch {
        // ignore stop error
      }
      recognitionRef.current = null;
    };
  }, [
    language,
    pauseOnly,
    pauseOrResume,
    preferences.enabled,
    preferences.listeningEnabled,
    preferences.voiceLanguage,
    repeat,
    speechSuspended,
    stopSpeaking,
    updatePreferences,
  ]);

  // Cancel TTS when disabling Voice Assist
  const setEnabled = useCallback(
    (enabled: boolean) => {
      if (!enabled) {
        stopSpeaking();
        updatePreferences({ enabled: false, listeningEnabled: false });
      } else {
        updatePreferences({ enabled: true });
      }
    },
    [stopSpeaking, updatePreferences]
  );

  return (
    <VoiceAssistantContext.Provider
      value={{
        preferences,
        effectiveVoiceLanguage,
        isSupportedTTS,
        isSupportedSTT,
        offlineVoiceAvailable,
        isSpeaking,
        isPaused,
        isListening,
        speechSuspended,
        lastHeardTranscript,
        lastCommand,
        speechError,
        setEnabled,
        setAutoSpeak: (auto) => updatePreferences({ autoSpeak: auto }),
        setGender: (gender: VoiceGender) => updatePreferences({ gender }),
        setRate: (rate: SpeechSpeed) => updatePreferences({ rate }),
        setVoiceLanguage: (voiceLanguage) => {
          stopSpeaking();
          updatePreferences({ voiceLanguage });
        },
        setListeningEnabled: (listeningEnabled) => {
          setSpeechError(null);
          updatePreferences({ listeningEnabled });
        },
        setSpeechSuspended,
        speak,
        repeat,
        pauseOrResume,
        stopSpeaking,
        subscribeToCommands,
      }}
    >
      {children}
    </VoiceAssistantContext.Provider>
  );
};
