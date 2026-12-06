/**
 * Google Sign-In Helper (Google Identity Services OAuth2 + Local Fallback Metadata)
 */
import type { GoogleAccountMeta } from './profileEngine';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (err: { type?: string; message?: string }) => void;
  }) => {
    requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
  };
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

export function getGoogleClientId(): string | null {
  try {
    const meta = import.meta as { env?: Record<string, string | undefined> };
    const id = meta?.env?.VITE_GOOGLE_CLIENT_ID?.trim();
    return id && id.length > 0 ? id : null;
  } catch {
    return null;
  }
}

export function isGoogleOAuthConfigured(): boolean {
  return getGoogleClientId() !== null;
}

export function isValidGoogleEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

let gsiLoadPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requires a browser environment.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gsiLoadPromise) {
    return gsiLoadPromise;
  }

  gsiLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google script')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiLoadPromise = null;
      reject(new Error('Could not reach Google Sign-In service.'));
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

export async function signInWithGoogleOAuth(): Promise<GoogleAccountMeta> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('VITE_GOOGLE_CLIENT_ID is not configured.');
  }

  await loadGoogleIdentityScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth2 client unavailable.');
  }

  return new Promise<GoogleAccountMeta>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: async (tokenResponse) => {
        if (tokenResponse.error || !tokenResponse.access_token) {
          reject(new Error(tokenResponse.error_description || tokenResponse.error || 'Cancelled'));
          return;
        }
        try {
          const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: {
              Authorization: `Bearer ${tokenResponse.access_token}`,
            },
          });
          if (!res.ok) {
            throw new Error(`Google userinfo request failed (${res.status})`);
          }
          const profile = (await res.json()) as {
            sub?: string;
            email?: string;
            name?: string;
            picture?: string;
          };
          if (!profile.email || !profile.sub) {
            throw new Error('Google profile did not include an email address.');
          }
          resolve({
            googleSub: profile.sub,
            email: profile.email,
            name: profile.name || profile.email.split('@')[0],
            picture: profile.picture,
            mode: 'oauth_live',
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Failed to fetch Google user profile.'));
        }
      },
      error_callback: (err) => {
        reject(new Error(err?.message || err?.type || 'Google Sign-In popup was closed.'));
      },
    });

    client.requestAccessToken({ prompt: 'select_account' });
  });
}
