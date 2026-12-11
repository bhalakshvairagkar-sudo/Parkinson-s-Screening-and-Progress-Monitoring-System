/**
 * Multilingual Voice Command Recognition Parser (English, Hindi, Marathi + Romanized Phonetics)
 * Uses Unicode-aware boundary matching (including Devanagari combining marks) and
 * multi-alternative confidence scoring to prevent false substring triggers.
 */
import type { LanguageCode } from '../i18n/translations';

export type VoiceCommandIntent =
  | 'speak'
  | 'repeat'
  | 'pause'
  | 'resume'
  | 'continue'
  | 'start'
  | 'back'
  | 'home'
  | 'help'
  | 'exit'
  | 'next'
  | 'language_en'
  | 'language_hi'
  | 'language_mr';

export interface ParsedVoiceCommand {
  intent: VoiceCommandIntent | null;
  matchedPhrase: string | null;
  score: number;
}

export interface SpeechAlternativeInput {
  transcript: string;
  confidence?: number;
}

const WORD_CHAR_RE = /[\p{L}\p{M}\p{N}_]/u;
const MIN_REPORTED_CONFIDENCE = 0.32;

const NEGATED_CONTINUE_RE = /\b(?:don't|do not|not ready|wait a second|hold on)\b/i;
const NEGATED_GO_RE = /\b(?:don't go|do not go|not go)\b/i;

const COMMAND_PHRASES: ReadonlyArray<{
  intent: VoiceCommandIntent;
  keywords: string[];
}> = [
  {
    intent: 'pause',
    keywords: [
      'stop speaking', 'pause speaking', 'hold on', 'pause', 'wait', 'quiet', 'mute',
      'रुकें', 'रुको', 'ठहरो', 'रोकें', 'पॉज', 'पॉज़', 'बंद करो', 'चुप',
      'थांबा', 'थांब', 'पॉझ', 'थांबवा', 'ruko', 'thamba', 'band karo',
    ],
  },
  {
    intent: 'exit',
    keywords: [
      'close test', 'exit test', 'exit', 'cancel', 'quit', 'leave',
      'बाहर जाएं', 'बाहर निकलो', 'बाहर', 'रद्द करें', 'बंद करें',
      'बाहेर पडा', 'बाहेर', 'रद्द करा', 'बंद करा', 'baher pada',
    ],
  },
  {
    intent: 'repeat',
    keywords: [
      'say again', 'read again', 'repeat', 'again', 'replay',
      'दोहराएं', 'दोहराओ', 'फिर से बोलो', 'फिर से', 'दोबारा बोलो', 'रिपीट',
      'पुन्हा सांगा', 'परत सांगा', 'पुन्हा', 'रिपीट करा', 'phir se', 'punha sanga',
    ],
  },
  {
    intent: 'speak',
    keywords: [
      'read page', 'speak page', 'read aloud', 'read this', 'tell me',
      'पढ़कर सुनाएं', 'पढ़ें', 'सुनाएं', 'बोलकर सुनाएं',
      'वाचून दाखवा', 'वाचा', 'सांगा',
    ],
  },
  {
    intent: 'resume',
    keywords: [
      'keep talking', 'unpause', 'resume',
      'फिर से शुरू', 'जारी रखें', 'बोलो',
      'पुन्हा सुरू', 'सुरू ठेवा',
    ],
  },
  {
    intent: 'continue',
    keywords: [
      'go ahead', 'i understand', 'continue', 'proceed', 'ready',
      'आगे बढ़ें', 'मैं समझ गया', 'मैं तैयार हूं', 'आगे', 'तैयार', 'जारी',
      'पुढे जा', 'पुढे', 'समजले', 'तयार', 'aage badho', 'pudhe ja',
    ],
  },
  {
    intent: 'start',
    keywords: [
      'start test', 'start check', 'begin check', 'start recording', 'start', 'begin', 'record', 'go',
      'शुरू करें', 'शुरू', 'रिकॉर्ड', 'स्टार्ट',
      'सुरू करा', 'सुरू', 'रेकॉर्ड', 'shuru karo', 'suru kara',
    ],
  },
  {
    intent: 'next',
    keywords: [
      'next check', 'next test', 'skip check', 'next', 'skip',
      'अगली जांच', 'अगला', 'छोड़ें', 'नेक्स्ट',
      'पुढील तपासणी', 'पुढील', 'पुढचा', 'वगळा', 'agla', 'pudhil',
    ],
  },
  {
    intent: 'back',
    keywords: [
      'go back', 'previous step', 'back', 'previous',
      'पीछे जाएं', 'पीछे', 'वापस', 'पिछला', 'बैक',
      'मागे जा', 'मागे', 'परत जा', 'मागील', 'wapas', 'mage ja',
    ],
  },
  {
    intent: 'home',
    keywords: [
      'main screen', 'main menu', 'go home', 'home',
      'मुख्य स्क्रीन', 'होम स्क्रीन', 'होम', 'शुरुआत',
      'मुख्यपृष्ठ', 'मुख्य स्क्रीन',
    ],
  },
  {
    intent: 'help',
    keywords: [
      'help me', 'open help', 'help', 'guide', 'assist',
      'मदद करें', 'मदद', 'सहायता', 'गाइड', 'हेल्प',
      'मदत करा', 'मदत', 'मार्गदर्शन', 'madad', 'madat',
    ],
  },
  {
    intent: 'language_en',
    keywords: [
      'speak in english', 'switch to english', 'change language to english', 'change to english',
      'english language', 'in english', 'english',
      'अंग्रेजी में बोलो', 'अंग्रेजी', 'इंग्रजीत बोला', 'इंग्रजी',
    ],
  },
  {
    intent: 'language_hi',
    keywords: [
      'speak in hindi', 'switch to hindi', 'change language to hindi', 'change to hindi',
      'hindi language', 'in hindi', 'hindi',
      'हिंदी में बोलो', 'हिन्दी में बोलो', 'हिंदी में बताओ', 'हिंदी', 'हिन्दी', 'hindi mein bolo',
    ],
  },
  {
    intent: 'language_mr',
    keywords: [
      'speak in marathi', 'switch to marathi', 'change language to marathi', 'change to marathi',
      'marathi language', 'in marathi', 'marathi',
      'मराठी में बोलो', 'मराठीत बोला', 'मराठीत सांगा', 'मराठी', 'marathit bola',
    ],
  },
];

/**
 * Checks whether `phrase` matches cleanly on Unicode word boundaries inside `normalized`.
 * Prevents substrings like "go" matching "google"/"good" or "back" matching "feedback".
 */
function matchesAtWordBoundary(normalized: string, phrase: string): boolean {
  let startIndex = 0;
  while (startIndex <= normalized.length - phrase.length) {
    const idx = normalized.indexOf(phrase, startIndex);
    if (idx === -1) return false;

    const before = idx > 0 ? normalized[idx - 1] : '';
    const afterIdx = idx + phrase.length;
    const after = afterIdx < normalized.length ? normalized[afterIdx] : '';

    const beforeOk = !before || !WORD_CHAR_RE.test(before);
    const afterOk = !after || !WORD_CHAR_RE.test(after);
    if (beforeOk && afterOk) {
      return true;
    }
    startIndex = idx + 1;
  }
  return false;
}

export function parseVoiceCommand(
  transcript: string,
  _language?: LanguageCode
): ParsedVoiceCommand {
  const normalized = transcript
    .trim()
    .toLowerCase()
    .replace(/[.,!?।]+$/g, '')
    .replace(/\s+/g, ' ');

  if (!normalized) {
    return { intent: null, matchedPhrase: null, score: 0 };
  }

  let best: ParsedVoiceCommand = { intent: null, matchedPhrase: null, score: 0 };

  for (const entry of COMMAND_PHRASES) {
    for (const kw of entry.keywords) {
      const target = kw.toLowerCase();
      if (!matchesAtWordBoundary(normalized, target)) continue;

      if (entry.intent === 'continue' && NEGATED_CONTINUE_RE.test(normalized)) {
        continue;
      }
      if (target === 'go' && NEGATED_GO_RE.test(normalized)) {
        continue;
      }

      const wordCount = target.split(/\s+/).length;
      const isExact = normalized === target ? 1.5 : 0;
      const specificityScore = 1 + wordCount * 0.6 + target.length * 0.02 + isExact;

      if (specificityScore > best.score) {
        best = {
          intent: entry.intent,
          matchedPhrase: kw,
          score: specificityScore,
        };
      }
    }
  }

  return best;
}

/**
 * Picks the strongest recognized intent across Web Speech API recognition alternatives,
 * filtering out noisy low-confidence hypotheses.
 */
export function selectBestCommandAlternative(
  alternatives: ReadonlyArray<SpeechAlternativeInput>,
  language?: LanguageCode
): { parsed: ParsedVoiceCommand; transcript: string; confidence: number } | null {
  let winner: {
    parsed: ParsedVoiceCommand;
    transcript: string;
    confidence: number;
    combinedRank: number;
  } | null = null;

  for (let i = 0; i < alternatives.length; i++) {
    const alt = alternatives[i];
    const transcript = (alt?.transcript ?? '').trim();
    if (!transcript) continue;

    const conf = typeof alt.confidence === 'number' && Number.isFinite(alt.confidence)
      ? alt.confidence
      : 0;

    // 0 means browser did not provide a numeric score; non-zero below threshold is ambient noise
    if (conf > 0 && conf < MIN_REPORTED_CONFIDENCE) continue;

    const parsed = parseVoiceCommand(transcript, language);
    if (!parsed.intent) continue;

    const altRankBonus = Math.max(0, 0.25 - i * 0.06);
    const confWeight = conf > 0 ? conf : 0.72;
    const combinedRank = parsed.score * confWeight + altRankBonus;

    if (!winner || combinedRank > winner.combinedRank) {
      winner = {
        parsed,
        transcript,
        confidence: conf,
        combinedRank,
      };
    }
  }

  return winner
    ? {
        parsed: winner.parsed,
        transcript: winner.transcript,
        confidence: winner.confidence,
      }
    : null;
}

export function getSpeechRecognitionLocale(lang: LanguageCode): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'mr') return 'mr-IN';
  return 'en-IN';
}
