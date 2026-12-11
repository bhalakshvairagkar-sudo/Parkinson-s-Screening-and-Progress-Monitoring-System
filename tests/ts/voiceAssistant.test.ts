import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatSpeechText, splitSpeechChunks } from '../../src/core/speech/pronunciation.ts';
import {
  getSpeechRecognitionLocale,
  parseVoiceCommand,
  selectBestCommandAlternative,
} from '../../src/core/speech/commands.ts';
import {
  doesVoiceMatchLanguage,
  getInitialVoicePreferences,
  getPitchForVoice,
  resolveUtteranceLocale,
  saveVoicePreferences,
  selectBestVoice,
} from '../../src/core/speech/voicePreferences.ts';
import type { SpeechVoiceLike } from '../../src/core/speech/voicePreferences.ts';

describe('Voice Assistance Engine: Pronunciation, Commands & Offline Personalization', () => {
  it('formats units, clinical tokens, and vowels naturally for English, Hindi, and Marathi', () => {
    const en = formatSpeechText(
      'Hold palm 40–60 cm for 10s • Say "Ahhh..." at 45 dB • 1/5 • 3D Brain (4–7 Hz)',
      'en'
    );
    assert.ok(en.includes('40 to 60 centimeters'));
    assert.ok(en.includes('10 seconds'));
    assert.ok(en.includes('Aaaah'));
    assert.ok(en.includes('45 decibels'));
    assert.ok(en.includes('1 out of 5'));
    assert.ok(en.includes('3 D'));
    assert.ok(en.includes('hertz'));

    const hi = formatSpeechText('माइक से 20–30 सेमी दूरी रखें • 3D मस्तिष्क • 80%', 'hi');
    assert.ok(hi.includes('20 से 30 सेंटीमीटर'));
    assert.ok(hi.includes('थ्री डी'));
    assert.ok(hi.includes('80 प्रतिशत'));

    const mr = formatSpeechText('अंतर ४०–६० सेंमी ठेवा • 3D मेंदू • ७५%', 'mr');
    assert.ok(mr.includes('४० ते ६० सेंटीमीटर'));
    assert.ok(mr.includes('थ्री डी'));
    assert.ok(mr.includes('७५ टक्के'));
  });

  it('chunks long speech text cleanly on sentence boundaries to prevent browser cutoff', () => {
    const paragraph =
      'Welcome to Parkinson Intelligence. Keep your hand steady about forty centimeters away from the camera for ten seconds. Remember to sit comfortably in a bright room without harsh backlight. When you are ready, press start check or say continue.';
    const chunks = splitSpeechChunks(paragraph, 120);
    assert.ok(chunks.length >= 2);
    for (const chunk of chunks) {
      assert.ok(chunk.length <= 120);
    }
    assert.ok(chunks.join(' ').includes('Welcome to Parkinson Intelligence.'));
    assert.ok(chunks.join(' ').includes('press start check or say continue.'));
  });

  it('recognizes English, Hindi, Marathi, and phonetic spoken commands accurately without false substrings', () => {
    assert.equal(parseVoiceCommand('Please repeat that', 'en').intent, 'repeat');
    assert.equal(parseVoiceCommand('Pause for a second', 'en').intent, 'pause');
    assert.equal(parseVoiceCommand('Continue to test', 'en').intent, 'continue');
    assert.equal(parseVoiceCommand('Read page aloud', 'en').intent, 'speak');
    assert.equal(parseVoiceCommand('आगे बढ़ें', 'hi').intent, 'continue');
    assert.equal(parseVoiceCommand('रुकें', 'hi').intent, 'pause');
    assert.equal(parseVoiceCommand('पुन्हा सांगा', 'mr').intent, 'repeat');
    assert.equal(parseVoiceCommand('पुढे जा', 'mr').intent, 'continue');
    assert.equal(parseVoiceCommand('थांबा', 'mr').intent, 'pause');
    assert.equal(parseVoiceCommand('बाहेर पडा', 'mr').intent, 'exit');

    // Phonetic / Romanized variants produced by en-IN STT
    assert.equal(parseVoiceCommand('aage badho please', 'hi').intent, 'continue');
    assert.equal(parseVoiceCommand('thamba', 'mr').intent, 'pause');

    // Spoken language-switch instructions across EN, HI, and MR
    assert.equal(parseVoiceCommand('Speak in Hindi please', 'en').intent, 'language_hi');
    assert.equal(parseVoiceCommand('Switch to Marathi', 'en').intent, 'language_mr');
    assert.equal(parseVoiceCommand('Speak in English', 'hi').intent, 'language_en');
    assert.equal(parseVoiceCommand('हिंदी में बोलो', 'hi').intent, 'language_hi');
    assert.equal(parseVoiceCommand('मराठीत सांगा', 'mr').intent, 'language_mr');

    // Guard against false substring matches and negations
    assert.equal(parseVoiceCommand('Open google settings', 'en').intent, null);
    assert.equal(parseVoiceCommand('Give good feedback', 'en').intent, null);
    assert.equal(parseVoiceCommand("Don't go yet, I am not ready", 'en').intent, null);

    // Multi-alternative confidence ranking & noise rejection
    const noisyWinner = selectBestCommandAlternative(
      [
        { transcript: 'random background noise', confidence: 0.2 },
        { transcript: 'go back', confidence: 0.88 },
      ],
      'en'
    );
    assert.equal(noisyWinner?.parsed.intent, 'back');

    const tooNoisy = selectBestCommandAlternative(
      [{ transcript: 'start test', confidence: 0.12 }],
      'en'
    );
    assert.equal(tooNoisy, null);

    assert.equal(getSpeechRecognitionLocale('mr'), 'mr-IN');
    assert.equal(getSpeechRecognitionLocale('hi'), 'hi-IN');
    assert.equal(getSpeechRecognitionLocale('en'), 'en-IN');
  });

  it('prefers offline local voices offline, neural/natural online, and resolves fallback locales cleanly', () => {
    const sampleVoices: SpeechVoiceLike[] = [
      { name: 'Microsoft David - English (US)', lang: 'en-US', localService: true },
      { name: 'Microsoft Zira - English (US)', lang: 'en-US', localService: true },
      { name: 'Microsoft Neerja Online (Natural) - English (India)', lang: 'en-IN', localService: false },
      { name: 'Microsoft Hemant - Hindi (India)', lang: 'hi-IN', localService: true },
      { name: 'Microsoft Swara Online (Natural) - Hindi', lang: 'hi-IN', localService: false },
      { name: 'Google Marathi', lang: 'mr-IN', localService: false },
    ];

    const enFemaleOffline = selectBestVoice(sampleVoices, 'en', 'female', true);
    assert.equal(enFemaleOffline?.name, 'Microsoft Zira - English (US)');

    const enFemaleOnline = selectBestVoice(sampleVoices, 'en', 'female', false);
    assert.equal(enFemaleOnline?.name, 'Microsoft Neerja Online (Natural) - English (India)');

    const enMale = selectBestVoice(sampleVoices, 'en', 'male', true);
    assert.equal(enMale?.name, 'Microsoft David - English (US)');

    // When preferring offline local voices, Hemant wins for Hindi offline
    const hiMaleOffline = selectBestVoice(sampleVoices, 'hi', 'male', true);
    assert.equal(hiMaleOffline?.name, 'Microsoft Hemant - Hindi (India)');

    // When online neural voice is preferred for female Hindi, Swara Natural wins
    const hiFemaleOnline = selectBestVoice(sampleVoices, 'hi', 'female', false);
    assert.equal(hiFemaleOnline?.name, 'Microsoft Swara Online (Natural) - Hindi');

    // Marathi prefers mr-IN voice, and applies gender pitch adjustment when voice has no gender marker
    const mrFemale = selectBestVoice(sampleVoices, 'mr', 'female', false);
    assert.equal(mrFemale?.lang, 'mr-IN');
    assert.equal(resolveUtteranceLocale(mrFemale, 'mr-IN'), 'mr-IN');
    assert.equal(doesVoiceMatchLanguage(mrFemale, 'mr'), true);
    assert.equal(doesVoiceMatchLanguage(enFemaleOffline, 'hi'), false);
    assert.equal(doesVoiceMatchLanguage(enFemaleOffline, 'mr'), false);
    assert.equal(getPitchForVoice(mrFemale, 'male'), 0.88);
    assert.equal(getPitchForVoice(enFemaleOffline, 'female'), 1.0);
  });

  it('persists voice preferences safely in localStorage', () => {
    const store = new Map<string, string>();
    const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    });

    try {
      saveVoicePreferences({
        enabled: true,
        autoSpeak: false,
        listeningEnabled: true,
        gender: 'male',
        rate: 0.75,
      });
      const loaded = getInitialVoicePreferences();
      assert.equal(loaded.gender, 'male');
      assert.equal(loaded.rate, 0.75);
      assert.equal(loaded.autoSpeak, false);
      assert.equal(loaded.listeningEnabled, true);
    } finally {
      if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
      else delete (globalThis as Record<string, unknown>).localStorage;
    }
  });
});
