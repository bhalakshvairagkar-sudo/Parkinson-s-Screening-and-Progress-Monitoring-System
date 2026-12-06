import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatSpeechText } from '../../src/core/speech/pronunciation.ts';
import { getSpeechRecognitionLocale, parseVoiceCommand } from '../../src/core/speech/commands.ts';
import {
  getInitialVoicePreferences,
  getPitchForVoice,
  saveVoicePreferences,
  selectBestVoice,
} from '../../src/core/speech/voicePreferences.ts';
import type { SpeechVoiceLike } from '../../src/core/speech/voicePreferences.ts';

describe('Voice Assistance Engine: Pronunciation, Commands & Offline Personalization', () => {
  it('formats units and vowels naturally for English, Hindi, and Marathi', () => {
    const en = formatSpeechText('Hold palm 40–60 cm for 10s • Say "Ahhh..." at 45 dB', 'en');
    assert.ok(en.includes('40 to 60 centimeters'));
    assert.ok(en.includes('10 seconds'));
    assert.ok(en.includes('Aaaah'));
    assert.ok(en.includes('45 decibels'));

    const hi = formatSpeechText('माइक से 20–30 सेमी दूरी रखें', 'hi');
    assert.ok(hi.includes('20 से 30 सेंटीमीटर'));

    const mr = formatSpeechText('अंतर ४०–६० सेंमी ठेवा', 'mr');
    assert.ok(mr.includes('४० ते ६० सेंटीमीटर'));
  });

  it('recognizes English, Hindi, and Marathi spoken commands cleanly', () => {
    assert.equal(parseVoiceCommand('Please repeat that', 'en').intent, 'repeat');
    assert.equal(parseVoiceCommand('Pause for a second', 'en').intent, 'pause');
    assert.equal(parseVoiceCommand('Continue to test', 'en').intent, 'continue');
    assert.equal(parseVoiceCommand('आगे बढ़ें', 'hi').intent, 'continue');
    assert.equal(parseVoiceCommand('रुकें', 'hi').intent, 'pause');
    assert.equal(parseVoiceCommand('पुन्हा सांगा', 'mr').intent, 'repeat');
    assert.equal(parseVoiceCommand('पुढे जा', 'mr').intent, 'continue');
    assert.equal(parseVoiceCommand('थांबा', 'mr').intent, 'pause');
    assert.equal(parseVoiceCommand('बाहेर पडा', 'mr').intent, 'exit');

    assert.equal(getSpeechRecognitionLocale('mr'), 'mr-IN');
    assert.equal(getSpeechRecognitionLocale('hi'), 'hi-IN');
    assert.equal(getSpeechRecognitionLocale('en'), 'en-IN');
  });

  it('prefers offline local voices, matches male/female gender, and falls back gracefully', () => {
    const sampleVoices: SpeechVoiceLike[] = [
      { name: 'Microsoft David - English (US)', lang: 'en-US', localService: true },
      { name: 'Microsoft Zira - English (US)', lang: 'en-US', localService: true },
      { name: 'Microsoft Hemant - Hindi (India)', lang: 'hi-IN', localService: true },
      { name: 'Microsoft Swara Online - Hindi', lang: 'hi-IN', localService: false },
      { name: 'Google Marathi', lang: 'mr-IN', localService: false },
    ];

    const enFemale = selectBestVoice(sampleVoices, 'en', 'female', true);
    assert.equal(enFemale?.name, 'Microsoft Zira - English (US)');

    const enMale = selectBestVoice(sampleVoices, 'en', 'male', true);
    assert.equal(enMale?.name, 'Microsoft David - English (US)');

    // When preferring offline local voices, Hemant wins for Hindi offline
    const hiMaleOffline = selectBestVoice(sampleVoices, 'hi', 'male', true);
    assert.equal(hiMaleOffline?.name, 'Microsoft Hemant - Hindi (India)');

    // Marathi prefers mr-IN voice, and applies gender pitch adjustment when voice has no gender marker
    const mrFemale = selectBestVoice(sampleVoices, 'mr', 'female', false);
    assert.equal(mrFemale?.lang, 'mr-IN');
    assert.equal(getPitchForVoice(mrFemale, 'male'), 0.88);
    assert.equal(getPitchForVoice(enFemale, 'female'), 1.0);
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
