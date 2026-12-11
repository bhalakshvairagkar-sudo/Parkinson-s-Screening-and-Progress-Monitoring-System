import { createContext, useContext, useEffect } from 'react';
import type { VoiceCommandIntent } from './commands';
import type { LanguageCode } from '../i18n/translations';
import {
  DEFAULT_VOICE_PREFERENCES,
  SpeechSpeed,
  VoiceGender,
  VoicePreferences,
} from './voicePreferences';

export type VoiceCommandListener = (intent: VoiceCommandIntent, rawTranscript: string) => void;

export interface VoiceAssistantContextValue {
  preferences: VoicePreferences;
  effectiveVoiceLanguage: LanguageCode;
  isSupportedTTS: boolean;
  isSupportedSTT: boolean;
  offlineVoiceAvailable: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isListening: boolean;
  speechSuspended: boolean;
  lastHeardTranscript: string | null;
  lastCommand: VoiceCommandIntent | null;
  speechError: string | null;
  setEnabled: (enabled: boolean) => void;
  setAutoSpeak: (auto: boolean) => void;
  setGender: (gender: VoiceGender) => void;
  setRate: (rate: SpeechSpeed) => void;
  setVoiceLanguage: (lang: LanguageCode | null) => void;
  setListeningEnabled: (listening: boolean) => void;
  setSpeechSuspended: (suspended: boolean) => void;
  speak: (text: string, options?: { force?: boolean; language?: LanguageCode }) => void;
  repeat: () => void;
  pauseOrResume: () => void;
  stopSpeaking: () => void;
  subscribeToCommands: (listener: VoiceCommandListener) => () => void;
}

export const VoiceAssistantContext = createContext<VoiceAssistantContextValue>({
  preferences: DEFAULT_VOICE_PREFERENCES,
  effectiveVoiceLanguage: 'en',
  isSupportedTTS: false,
  isSupportedSTT: false,
  offlineVoiceAvailable: false,
  isSpeaking: false,
  isPaused: false,
  isListening: false,
  speechSuspended: false,
  lastHeardTranscript: null,
  lastCommand: null,
  speechError: null,
  setEnabled: () => {},
  setAutoSpeak: () => {},
  setGender: () => {},
  setRate: () => {},
  setVoiceLanguage: () => {},
  setListeningEnabled: () => {},
  setSpeechSuspended: () => {},
  speak: () => {},
  repeat: () => {},
  pauseOrResume: () => {},
  stopSpeaking: () => {},
  subscribeToCommands: () => () => {},
});

export function useVoiceAssistant(): VoiceAssistantContextValue {
  return useContext(VoiceAssistantContext);
}

/**
 * Clean hook allowing any active screen/component to react to hands-free spoken commands.
 */
export function useVoiceCommandHandler(listener: VoiceCommandListener): void {
  const { subscribeToCommands } = useVoiceAssistant();
  useEffect(() => {
    return subscribeToCommands(listener);
  }, [subscribeToCommands, listener]);
}
