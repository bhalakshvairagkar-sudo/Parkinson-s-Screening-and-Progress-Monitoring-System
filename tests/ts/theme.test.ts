import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { applyThemeMode, getInitialThemeMode } from '../../src/core/theme/theme.ts';

describe('Theme Preference Engine', () => {
  it('defaults safely to dark in Node without localStorage or DOM', () => {
    assert.equal(getInitialThemeMode(), 'dark');
    assert.doesNotThrow(() => applyThemeMode('light'));
    assert.doesNotThrow(() => applyThemeMode('dark'));
  });

  it('persists light and dark modes in localStorage and updates document root attributes', () => {
    const store = new Map<string, string>();
    const classes = new Set<string>();
    const fakeDocumentElement = {
      dataset: {} as Record<string, string>,
      classList: {
        toggle(cls: string, force?: boolean) {
          if (force) classes.add(cls);
          else classes.delete(cls);
          return force ?? false;
        },
      },
    };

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
      value: { documentElement: fakeDocumentElement },
    });

    try {
      applyThemeMode('light');
      assert.equal(getInitialThemeMode(), 'light');
      assert.equal(fakeDocumentElement.dataset.theme, 'light');
      assert.equal(classes.has('dark'), false);

      applyThemeMode('dark');
      assert.equal(getInitialThemeMode(), 'dark');
      assert.equal(fakeDocumentElement.dataset.theme, 'dark');
      assert.equal(classes.has('dark'), true);
    } finally {
      if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
      else delete (globalThis as Record<string, unknown>).localStorage;

      if (prevDocument) Object.defineProperty(globalThis, 'document', prevDocument);
      else delete (globalThis as Record<string, unknown>).document;
    }
  });
});
