/**
 * Progressive Web App (PWA) Install Prompt & Download Link Metadata
 */
import { useEffect, useState, useCallback } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const APP_RELEASE_TAG = 'v2.0.0';
export const GITHUB_REPO_URL =
  'https://github.com/bhalakshvairagkar-sudo/Parkinson-s-Screening-and-Progress-Monitoring-System';
export const PORTABLE_ARCHIVE_NAME = 'parkinsons-intelligence-v2-web-app.zip';

export function getAppReleaseDownloadUrl(): string {
  return `${GITHUB_REPO_URL}/releases/download/${APP_RELEASE_TAG}/${PORTABLE_ARCHIVE_NAME}`;
}

export function detectStandaloneMode(): boolean {
  try {
    if (typeof window !== 'undefined') {
      const displayStandalone =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches;
      const iosStandalone = Boolean(
        (navigator as { standalone?: boolean } | undefined)?.standalone
      );
      return displayStandalone || iosStandalone;
    }
  } catch {
    // ignore headless/Node environments
  }
  return false;
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandaloneMode());

  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  return {
    canInstall: deferredPrompt !== null && !isInstalled,
    isInstalled,
    promptInstall,
  };
}
