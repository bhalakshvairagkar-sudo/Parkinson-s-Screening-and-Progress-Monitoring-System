/**
 * Theme Preference Engine (Dark / Bright Clinical-Research Modes)
 */

export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'pi_v2_theme_mode';

export function getInitialThemeMode(): ThemeMode {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const saved = globalThis.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    }
  } catch {
    // ignore storage read errors
  }
  return 'dark';
}

export function applyThemeMode(mode: ThemeMode): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(THEME_STORAGE_KEY, mode);
    }
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.toggle('dark', mode === 'dark');
      root.dataset.theme = mode;
    }
  } catch {
    // ignore DOM/storage errors in headless/Node environments
  }
}
