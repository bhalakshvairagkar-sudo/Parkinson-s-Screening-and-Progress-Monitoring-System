/**
 * Pre-Login Profile, Authentication (Password / Secure OTP), Health Background & Accessibility Engine
 */
import type { LanguageCode } from '../i18n/translations';

export type GenderOption = 'female' | 'male' | 'other' | 'prefer_not_to_say' | '';
export type AgeInputMode = 'age' | 'dob';
export type AuthMethod = 'password' | 'otp' | 'google';
export type ParkinsonsDiagnosisStatus = 'yes' | 'no' | 'prefer_not_to_say';
export type MovementDifficultyOption =
  | ''
  | 'none'
  | 'tremor'
  | 'slowness'
  | 'stiffness'
  | 'balance'
  | 'prefer_not_to_say';
export type PriorAssessmentStatus = 'yes' | 'no' | 'not_sure';
export type HearingDifficultyOption =
  | ''
  | 'no'
  | 'mild'
  | 'significant'
  | 'prefer_not_to_say';
export type TextSizeOption = 'normal' | 'large' | 'extra_large';

export interface BasicPersonalInfo {
  fullName: string;
  ageMode: AgeInputMode;
  ageYears?: number | null;
  dateOfBirth?: string;
  gender?: GenderOption;
  preferredLanguage: LanguageCode;
  contact: string; // mobile number or email address
}

export interface HealthBackgroundInfo {
  diagnosedWithParkinsons: ParkinsonsDiagnosisStatus;
  movementDifficulties?: MovementDifficultyOption;
  priorAssessment: PriorAssessmentStatus;
  hearingOrSpeechDifficulty?: HearingDifficultyOption;
}

export interface AccessibilitySettings {
  textSize: TextSizeOption;
  voiceAssistance: boolean;
  preferredVoiceLanguage: LanguageCode;
  guidedMode: boolean;
}

export interface GoogleAccountMeta {
  email: string;
  name: string;
  googleSub: string;
  picture?: string;
  mode: 'oauth_live' | 'local_demo';
}

export interface UserProfileRecord {
  id: string;
  createdAt: string;
  personal: BasicPersonalInfo;
  account: {
    authMethod: AuthMethod;
    passwordHash?: string;
    googleSub?: string;
    googleEmail?: string;
    acceptedPrivacyPolicy: boolean;
    consentedAccountStorage: boolean;
  };
  healthBackground: HealthBackgroundInfo;
  accessibility: AccessibilitySettings;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const PROFILES_KEY = 'pi_v2_user_profiles';
const CURRENT_USER_KEY = 'pi_v2_current_user_id';
const GUIDED_MODE_KEY = 'pi_v2_guided_mode';
const TEXT_SIZE_KEY = 'pi_v2_text_size';

export function hashCredentialSecret(secret: string): string {
  // Deterministic salted digest suitable for synchronous local demo/offline persistence
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const salted = `pi_v2_salt::${secret}`;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `sha_local_${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)}`;
}

export function normalizeContact(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidContact(contact: string): boolean {
  const c = normalizeContact(contact);
  if (!c) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneDigits = c.replace(/[\s\-()+]/g, '');
  const phoneRegex = /^\d{8,15}$/;
  return emailRegex.test(c) || phoneRegex.test(phoneDigits);
}

export function validateStep1Personal(personal: BasicPersonalInfo): ValidationResult {
  const errors: string[] = [];
  if (!personal.fullName || personal.fullName.trim().length < 2) {
    errors.push('fullName');
  }
  if (personal.ageMode === 'age') {
    if (
      personal.ageYears === null ||
      personal.ageYears === undefined ||
      !Number.isFinite(personal.ageYears) ||
      personal.ageYears < 10 ||
      personal.ageYears > 120
    ) {
      errors.push('age');
    }
  } else if (!personal.dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(personal.dateOfBirth)) {
    errors.push('dateOfBirth');
  }

  if (!isValidContact(personal.contact)) {
    errors.push('contact');
  }

  return { valid: errors.length === 0, errors };
}

export function validateStep2Account(params: {
  authMethod: AuthMethod;
  password: string;
  confirmPassword: string;
  otpVerified: boolean;
  googleLinked?: boolean;
  acceptedPrivacyPolicy: boolean;
  consentedAccountStorage: boolean;
}): ValidationResult {
  const errors: string[] = [];
  if (params.authMethod === 'password') {
    if (!params.password || params.password.length < 6) {
      errors.push('passwordLength');
    }
    if (params.password !== params.confirmPassword) {
      errors.push('passwordMismatch');
    }
  } else if (params.authMethod === 'otp') {
    if (!params.otpVerified) {
      errors.push('otpNotVerified');
    }
  } else if (params.authMethod === 'google' && !params.googleLinked) {
    errors.push('googleNotLinked');
  }

  if (!params.acceptedPrivacyPolicy) {
    errors.push('privacyRequired');
  }
  if (!params.consentedAccountStorage) {
    errors.push('consentRequired');
  }

  return { valid: errors.length === 0, errors };
}

export function generateOtpCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

export function listUserProfiles(): UserProfileRecord[] {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const raw = globalThis.localStorage.getItem(PROFILES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function findUserByContact(contact: string): UserProfileRecord | null {
  const target = normalizeContact(contact);
  if (!target) return null;
  return (
    listUserProfiles().find(
      (u) =>
        normalizeContact(u.personal.contact) === target ||
        normalizeContact(u.account.googleEmail ?? '') === target
    ) ?? null
  );
}

export function findUserByGoogleAccount(
  email: string,
  googleSub?: string
): UserProfileRecord | null {
  const normEmail = normalizeContact(email);
  return (
    listUserProfiles().find(
      (u) =>
        (googleSub && u.account.googleSub && u.account.googleSub === googleSub) ||
        (normEmail &&
          (normalizeContact(u.account.googleEmail ?? '') === normEmail ||
            normalizeContact(u.personal.contact) === normEmail))
    ) ?? null
  );
}

export function saveUserProfile(profile: UserProfileRecord): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const existing = listUserProfiles().filter((p) => p.id !== profile.id);
      existing.unshift(profile);
      globalThis.localStorage.setItem(PROFILES_KEY, JSON.stringify(existing));
    }
  } catch {
    // ignore storage errors
  }
}

export function verifyUserPasswordLogin(contact: string, password: string): UserProfileRecord | null {
  const user = findUserByContact(contact);
  if (!user || !user.account.passwordHash) return null;
  if (user.account.passwordHash === hashCredentialSecret(password)) {
    return user;
  }
  return null;
}

export function getCurrentAuthUser(): UserProfileRecord | null {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const currentId = globalThis.localStorage.getItem(CURRENT_USER_KEY);
      if (!currentId) return null;
      return listUserProfiles().find((p) => p.id === currentId) ?? null;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setCurrentAuthUser(userId: string | null): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      if (userId) {
        globalThis.localStorage.setItem(CURRENT_USER_KEY, userId);
      } else {
        globalThis.localStorage.removeItem(CURRENT_USER_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function getInitialTextSize(): TextSizeOption {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const saved = globalThis.localStorage.getItem(TEXT_SIZE_KEY);
      if (saved === 'normal' || saved === 'large' || saved === 'extra_large') {
        return saved;
      }
    }
  } catch {
    // ignore errors
  }
  return 'normal';
}

export function applyTextSizeScale(size: TextSizeOption): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(TEXT_SIZE_KEY, size);
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      const pct = size === 'extra_large' ? '122%' : size === 'large' ? '112%' : '100%';
      document.documentElement.style.fontSize = pct;
      document.documentElement.dataset.textSize = size;
    }
  } catch {
    // ignore Node DOM errors
  }
}

export function getInitialGuidedMode(): boolean {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const saved = globalThis.localStorage.getItem(GUIDED_MODE_KEY);
      if (saved === 'false') return false;
      if (saved === 'true') return true;
    }
  } catch {
    // ignore
  }
  return true;
}

export function saveGuidedMode(enabled: boolean): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(GUIDED_MODE_KEY, enabled ? 'true' : 'false');
    }
  } catch {
    // ignore
  }
}
