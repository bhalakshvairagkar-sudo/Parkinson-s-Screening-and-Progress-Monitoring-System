/**
 * Voice Assistance Preferences, Offline/Neural Voice Selection & Personalization
 */
import type { LanguageCode } from '../i18n/translations';

export type VoiceGender = 'female' | 'male';
export type SpeechSpeed = 0.75 | 1 | 1.25;

export interface VoicePreferences {
  enabled: boolean;
  autoSpeak: boolean;
  listeningEnabled: boolean;
  gender: VoiceGender;
  rate: SpeechSpeed;
  voiceLanguage?: LanguageCode | null;
}

const VOICE_PREFS_KEY = 'pi_v2_voice_assist';

export const DEFAULT_VOICE_PREFERENCES: VoicePreferences = {
  enabled: true,
  autoSpeak: true,
  listeningEnabled: false,
  gender: 'female',
  rate: 1,
  voiceLanguage: null,
};

export function getInitialVoicePreferences(): VoicePreferences {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const raw = globalThis.localStorage.getItem(VOICE_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<VoicePreferences>;
        const rate: SpeechSpeed =
          parsed.rate === 0.75 || parsed.rate === 1 || parsed.rate === 1.25 ? parsed.rate : 1;
        const gender: VoiceGender = parsed.gender === 'male' ? 'male' : 'female';
        const voiceLanguage: LanguageCode | null =
          parsed.voiceLanguage === 'en' ||
          parsed.voiceLanguage === 'hi' ||
          parsed.voiceLanguage === 'mr'
            ? parsed.voiceLanguage
            : null;
        return {
          enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
          autoSpeak: typeof parsed.autoSpeak === 'boolean' ? parsed.autoSpeak : true,
          listeningEnabled:
            typeof parsed.listeningEnabled === 'boolean' ? parsed.listeningEnabled : false,
          gender,
          rate,
          voiceLanguage,
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return { ...DEFAULT_VOICE_PREFERENCES };
}

export function saveVoicePreferences(prefs: VoicePreferences): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(prefs));
    }
  } catch {
    // ignore storage errors
  }
}

export interface SpeechVoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

const FEMALE_HINTS = [
  'female', 'woman', 'zira', 'samantha', 'victoria', 'karen', 'moira', 'tessa',
  'heera', 'kalpana', 'swara', 'ananya', 'lekha', 'aarohi', 'neerja', 'aria',
  'jenny', 'sonia', 'emma', 'kavya', 'veena', 'kanya', 'tara', 'google हिन्दी',
  'google uk english female', 'google us english',
];
const MALE_HINTS = [
  'male', 'man', 'david', 'mark', 'daniel', 'alex', 'rishi', 'ravi', 'hemant',
  'madhur', 'prabhat', 'manohar', 'guy', 'ryan', 'andrew', 'google uk english male',
];

const HIGH_CLARITY_HINTS = ['natural', 'neural', 'online', 'google', 'aria', 'jenny', 'neerja', 'swara', 'aarohi', 'prabhat', 'madhur', 'samantha'];
const LOW_CLARITY_HINTS = ['espeak', 'festival', 'mbrola', 'compact'];

function matchesGenderHint(name: string, gender: VoiceGender): boolean {
  const lower = name.toLowerCase();
  const list = gender === 'female' ? FEMALE_HINTS : MALE_HINTS;
  const opposite = gender === 'female' ? MALE_HINTS : FEMALE_HINTS;
  if (list.some((h) => lower.includes(h))) return true;
  if (opposite.some((h) => lower.includes(h))) return false;
  return false;
}

/**
 * Selects the clearest available voice for EN/HI/MR with accuracy scoring across
 * locale fit, gender match, neural/natural clarity, and offline local fallback.
 */
export function selectBestVoice<T extends SpeechVoiceLike>(
  voices: readonly T[],
  language: LanguageCode,
  gender: VoiceGender,
  preferOffline: boolean = true
): T | null {
  if (!voices || voices.length === 0) return null;

  const langChain =
    language === 'mr'
      ? ['mr-in', 'mr', 'hi-in', 'hi', 'en-in', 'en']
      : language === 'hi'
      ? ['hi-in', 'hi', 'en-in', 'en']
      : ['en-in', 'en-us', 'en-gb', 'en'];

  let bestVoice: T | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const voice of voices) {
    const vLang = voice.lang.toLowerCase().replace('_', '-');
    let langScore = 0;
    for (let i = 0; i < langChain.length; i++) {
      const target = langChain[i];
      if (vLang === target || vLang.startsWith(`${target}-`) || vLang.startsWith(target)) {
        // Native language match strictly outranks cross-language script fallback (e.g. mr-IN > hi-IN > en-IN)
        const isExactLangFamily =
          (language === 'en' && vLang.startsWith('en')) ||
          (language === 'hi' && vLang.startsWith('hi')) ||
          (language === 'mr' && vLang.startsWith('mr'));
        const isScriptFallback = language === 'mr' && vLang.startsWith('hi');
        const familyBase = isExactLangFamily ? 95 : isScriptFallback ? 50 : 15;
        langScore = familyBase + (langChain.length - i) * 6;
        break;
      }
    }
    if (langScore === 0) continue;

    const lowerName = voice.name.toLowerCase();
    let score = langScore;

    if (matchesGenderHint(voice.name, gender)) {
      score += 18;
    } else if (matchesGenderHint(voice.name, gender === 'female' ? 'male' : 'female')) {
      score -= 8;
    }

    if (preferOffline) {
      score += voice.localService ? 26 : -10;
    } else if (HIGH_CLARITY_HINTS.some((h) => lowerName.includes(h))) {
      score += 16;
    }

    if (HIGH_CLARITY_HINTS.some((h) => lowerName.includes(h))) score += 4;
    if (LOW_CLARITY_HINTS.some((h) => lowerName.includes(h))) score -= 22;
    if (voice.default) score += 1;

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice ?? voices[0] ?? null;
}

export function getPitchForVoice(voice: SpeechVoiceLike | null, gender: VoiceGender): number {
  if (voice && matchesGenderHint(voice.name, gender)) {
    return 1.0;
  }
  return gender === 'female' ? 1.08 : 0.88;
}

/**
 * Ensures utterance.lang agrees with the selected fallback voice's script/locale
 * (for example, using hi-IN voice cleanly for Marathi Devanagari when no mr-IN voice is installed).
 */
export function resolveUtteranceLocale(
  voice: SpeechVoiceLike | null,
  fallbackLocale: string
): string {
  if (voice?.lang) {
    return voice.lang;
  }
  return fallbackLocale;
}

/**
 * Verifies whether a candidate OS voice genuinely supports the target script/language family.
 * Prevents binding an en-US/en-GB voice onto Hindi/Marathi Devanagari text when no hi/mr voice exists.
 */
export function doesVoiceMatchLanguage(
  voice: SpeechVoiceLike | null,
  language: LanguageCode
): boolean {
  if (!voice?.lang) return false;
  const vLang = voice.lang.toLowerCase().replace('_', '-');
  if (language === 'en') return vLang.startsWith('en');
  if (language === 'hi') return vLang.startsWith('hi');
  if (language === 'mr') return vLang.startsWith('mr') || vLang.startsWith('hi');
  return false;
}
