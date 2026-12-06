import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getSpeechRecognitionLocale, parseVoiceCommand, VoiceCommandIntent } from './commands';
import { formatSpeechText } from './pronunciation';
import { VoiceAssistantContext, VoiceCommandListener } from './useVoiceAssistant';
import {
  getInitialVoicePreferences,
  getPitchForVoice,
  saveVoicePreferences,
  selectBestVoice,
  SpeechSpeed,
  VoiceGender,
  VoicePreferences,
} from './voicePreferences';
import { useTranslation } from '../i18n/useTranslation';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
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
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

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

  const updatePreferences = useCallback((patch: Partial<VoicePreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      saveVoicePreferences(next);
      return next;
    });
  }, []);

  // Load OS speechSynthesis voices dynamically
  useEffect(() => {
    if (!isSupportedTTS) return;
    const synth = window.speechSynthesis;
    const handleVoicesChanged = () => {
      setVoices(synth.getVoices());
    };
    synth.addEventListener?.('voiceschanged', handleVoicesChanged);
    return () => {
      synth.removeEventListener?.('voiceschanged', handleVoicesChanged);
    };
  }, [isSupportedTTS]);

  const stopSpeaking = useCallback(() => {
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setIsPaused(false);
    if (isSupportedTTS) {
      window.speechSynthesis.cancel();
    }
  }, [isSupportedTTS]);

  const speak = useCallback(
    (rawText: string, options?: { force?: boolean }) => {
      if (!rawText) return;
      lastSpokenTextRef.current = rawText;

      if (!preferences.enabled && !options?.force) return;

      const effectiveLang = preferences.voiceLanguage ?? language;
      const formatted = formatSpeechText(rawText, effectiveLang);
      if (!formatted) return;

      if (!isSupportedTTS) {
        playOfflineCueTone();
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(formatted);
      utterance.lang = getSpeechRecognitionLocale(effectiveLang);
      utterance.rate = preferences.rate;

      const chosenVoice = selectBestVoice(
        voices,
        effectiveLang,
        preferences.gender,
        true
      );
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }
      utterance.pitch = getPitchForVoice(chosenVoice, preferences.gender);

      utterance.onstart = () => {
        isSpeakingRef.current = true;
        setIsSpeaking(true);
        setIsPaused(false);
        setSpeechError(null);
      };
      utterance.onend = () => {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        setIsPaused(false);
      };
      utterance.onerror = () => {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        setIsPaused(false);
      };

      synth.speak(utterance);
    },
    [isSupportedTTS, language, preferences.enabled, preferences.gender, preferences.rate, preferences.voiceLanguage, voices]
  );

  const repeat = useCallback(() => {
    if (lastSpokenTextRef.current) {
      speak(lastSpokenTextRef.current, { force: true });
    } else {
      playOfflineCueTone();
    }
  }, [speak]);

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

  // Hands-free SpeechRecognition loop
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
    const recognition = new RecognitionCtor();
    recognition.lang = getSpeechRecognitionLocale(language);
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onstart = () => {
      if (!cancelled) {
        setIsListening(true);
        setSpeechError(null);
      }
    };

    recognition.onresult = (event) => {
      if (cancelled || isSpeakingRef.current) return;
      const latestResult = event.results[event.results.length - 1];
      if (!latestResult || !latestResult[0]) return;
      const transcript = latestResult[0].transcript.trim();
      if (!transcript) return;

      setLastHeardTranscript(transcript);
      const parsed = parseVoiceCommand(transcript, language);
      if (parsed.intent) {
        setLastCommand(parsed.intent);
        if (parsed.intent === 'repeat') {
          repeat();
        } else if (parsed.intent === 'pause') {
          stopSpeaking();
        } else if (parsed.intent === 'resume') {
          pauseOrResume();
        }
        listenersRef.current.forEach((cb) => cb(parsed.intent!, transcript));
      }
    };

    recognition.onerror = (ev) => {
      if (cancelled) return;
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setSpeechError('Microphone permission needed for voice commands.');
        updatePreferences({ listeningEnabled: false });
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
      try {
        recognition.start();
      } catch {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      // ignore start race
    }

    return () => {
      cancelled = true;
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
    pauseOrResume,
    preferences.enabled,
    preferences.listeningEnabled,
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
        setAutoSpeak: (autoSpeak) => updatePreferences({ autoSpeak }),
        setGender: (gender: VoiceGender) => updatePreferences({ gender }),
        setRate: (rate: SpeechSpeed) => updatePreferences({ rate }),
        setVoiceLanguage: (voiceLanguage) => updatePreferences({ voiceLanguage }),
        setListeningEnabled: (listeningEnabled) => updatePreferences({ listeningEnabled }),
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
