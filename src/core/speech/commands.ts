/**
 * Multilingual Voice Command Recognition Parser (English, Hindi, Marathi)
 */
import type { LanguageCode } from '../i18n/translations';

export type VoiceCommandIntent =
  | 'repeat'
  | 'pause'
  | 'resume'
  | 'continue'
  | 'start'
  | 'back'
  | 'home'
  | 'help'
  | 'exit'
  | 'next';

export interface ParsedVoiceCommand {
  intent: VoiceCommandIntent | null;
  matchedPhrase: string | null;
}

const COMMAND_PHRASES: ReadonlyArray<{
  intent: VoiceCommandIntent;
  keywords: string[];
}> = [
  {
    intent: 'repeat',
    keywords: [
      'repeat', 'say again', 'again', 'replay',
      'दोहराएं', 'दोहराओ', 'फिर से', 'दोबारा बोलो', 'रिपीट',
      'पुन्हा', 'पुन्हा सांगा', 'परत सांगा', 'रिपीट करा',
    ],
  },
  {
    intent: 'pause',
    keywords: [
      'pause', 'wait', 'hold on', 'stop speaking', 'quiet',
      'रुकें', 'रुको', 'ठहरो', 'रोकें', 'पॉज', 'पॉज़', 'बंद करो',
      'थांबा', 'थांब', 'पॉझ', 'थांबवा',
    ],
  },
  {
    intent: 'resume',
    keywords: [
      'resume', 'unpause', 'keep talking',
      'फिर से शुरू', 'बोलो', 'जारी रखें',
      'पुन्हा सुरू', 'सुरू ठेवा',
    ],
  },
  {
    intent: 'continue',
    keywords: [
      'continue', 'proceed', 'go ahead', 'i understand', 'ready',
      'आगे', 'आगे बढ़ें', 'मैं समझ गया', 'तैयार', 'जारी',
      'पुढे', 'पुढे जा', 'समजले', 'तयार',
    ],
  },
  {
    intent: 'start',
    keywords: [
      'start', 'begin', 'record', 'go',
      'शुरू', 'शुरू करें', 'रिकॉर्ड', 'स्टार्ट',
      'सुरू', 'सुरू करा', 'रेकॉर्ड', 'स्टार्ट',
    ],
  },
  {
    intent: 'next',
    keywords: [
      'next', 'next check', 'skip',
      'अगला', 'अगली जांच', 'छोड़ें',
      'पुढील', 'पुढचा', 'वगळा',
    ],
  },
  {
    intent: 'back',
    keywords: [
      'back', 'go back', 'previous',
      'पीछे', 'वापस', 'पिछला',
      'मागे', 'परत जा', 'मागील',
    ],
  },
  {
    intent: 'home',
    keywords: [
      'home', 'main screen', 'main menu',
      'होम', 'मुख्य स्क्रीन', 'शुरुआत',
      'मुख्यपृष्ठ', 'होम स्क्रीन',
    ],
  },
  {
    intent: 'help',
    keywords: [
      'help', 'guide', 'assist',
      'मदद', 'सहायता', 'गाइड',
      'मदत', 'मार्गदर्शन',
    ],
  },
  {
    intent: 'exit',
    keywords: [
      'exit', 'cancel', 'quit', 'close test', 'leave',
      'बाहर', 'बाहर जाएं', 'रद्द करें', 'बंद करें',
      'बाहेर पडा', 'बाहेर', 'रद्द करा', 'बंद करा',
    ],
  },
];

export function parseVoiceCommand(
  transcript: string,
  _language?: LanguageCode
): ParsedVoiceCommand {
  const normalized = transcript.trim().toLowerCase();
  if (!normalized) {
    return { intent: null, matchedPhrase: null };
  }

  for (const entry of COMMAND_PHRASES) {
    for (const kw of entry.keywords) {
      if (normalized.includes(kw.toLowerCase())) {
        return { intent: entry.intent, matchedPhrase: kw };
      }
    }
  }

  return { intent: null, matchedPhrase: null };
}

export function getSpeechRecognitionLocale(lang: LanguageCode): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'mr') return 'mr-IN';
  return 'en-IN';
}
