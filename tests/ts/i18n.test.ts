import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyLanguage,
  formatTemplate,
  getInitialLanguage,
  TRANSLATIONS,
} from '../../src/core/i18n/translations.ts';

describe('Multilingual Everyday Translations & Persistence', () => {
  it('provides complete English, Hindi, and Marathi modality copy', () => {
    (['en', 'hi', 'mr'] as const).forEach((lang) => {
      const dict = TRANSLATIONS[lang];
      assert.ok(dict.nav.home.length > 0);
      assert.ok(dict.nav.back.length > 0);
      assert.ok(dict.nav.help.length > 0);
      assert.ok(dict.nav.exitCheck.length > 0);
      (['tremor', 'tapping', 'spiral', 'gait', 'voice'] as const).forEach((mod) => {
        assert.ok(dict.modalities[mod].simpleTitle.length > 0);
        assert.equal(dict.modalities[mod].steps.length, 3);
      });
    });

    assert.equal(formatTemplate(TRANSLATIONS.en.progress.checkOfTotal, { current: 2, total: 5 }), 'Check 2 of 5');
  });

  it('persists selected language in localStorage without DOM crashes in Node', () => {
    assert.equal(getInitialLanguage(), 'en');
    assert.doesNotThrow(() => applyLanguage('hi'));

    const store = new Map<string, string>();
    const fakeDocEl: { lang: string } = { lang: 'en' };
    const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const prevDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    });
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { documentElement: fakeDocEl },
    });

    try {
      applyLanguage('mr');
      assert.equal(getInitialLanguage(), 'mr');
      assert.equal(fakeDocEl.lang, 'mr');

      applyLanguage('hi');
      assert.equal(getInitialLanguage(), 'hi');
      assert.equal(fakeDocEl.lang, 'hi');
    } finally {
      if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
      else delete (globalThis as Record<string, unknown>).localStorage;
      if (prevDocument) Object.defineProperty(globalThis, 'document', prevDocument);
      else delete (globalThis as Record<string, unknown>).document;
    }
  });
});
