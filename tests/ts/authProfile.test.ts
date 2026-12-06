import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyTextSizeScale,
  findUserByContact,
  findUserByGoogleAccount,
  getCurrentAuthUser,
  getInitialTextSize,
  hashCredentialSecret,
  saveUserProfile,
  setCurrentAuthUser,
  validateStep1Personal,
  validateStep2Account,
  verifyUserPasswordLogin,
} from '../../src/core/auth/profileEngine.ts';
import type { UserProfileRecord } from '../../src/core/auth/profileEngine.ts';
import { isGoogleOAuthConfigured, isValidGoogleEmail } from '../../src/core/auth/googleAuth.ts';

describe('Pre-Login Registration, Auth, Health Profile & Accessibility Preferences', () => {
  it('validates personal information (name, age/DOB, mobile/email) and account consent strictly', () => {
    const badStep1 = validateStep1Personal({
      fullName: 'A',
      ageMode: 'age',
      ageYears: 5,
      preferredLanguage: 'en',
      contact: 'invalid-contact',
    });
    assert.equal(badStep1.valid, false);
    assert.ok(badStep1.errors.includes('fullName'));
    assert.ok(badStep1.errors.includes('age'));
    assert.ok(badStep1.errors.includes('contact'));

    const goodStep1Dob = validateStep1Personal({
      fullName: 'Asha Kulkarni',
      ageMode: 'dob',
      dateOfBirth: '1962-04-15',
      gender: 'female',
      preferredLanguage: 'mr',
      contact: '+91 9876543210',
    });
    assert.equal(goodStep1Dob.valid, true);

    const missingConsent = validateStep2Account({
      authMethod: 'otp',
      password: '',
      confirmPassword: '',
      otpVerified: true,
      acceptedPrivacyPolicy: true,
      consentedAccountStorage: false,
    });
    assert.equal(missingConsent.valid, false);
    assert.ok(missingConsent.errors.includes('consentRequired'));

    const validPasswordAccount = validateStep2Account({
      authMethod: 'password',
      password: 'strong-pass-1',
      confirmPassword: 'strong-pass-1',
      otpVerified: false,
      acceptedPrivacyPolicy: true,
      consentedAccountStorage: true,
    });
    assert.equal(validPasswordAccount.valid, true);
  });

  it('persists registered profile, verifies password login, and scales text safely without Node DOM crash', () => {
    const store = new Map<string, string>();
    const fakeDocEl = { style: { fontSize: '100%' }, dataset: {} as Record<string, string> };
    const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { documentElement: fakeDocEl },
    });

    try {
      const profile: UserProfileRecord = {
        id: 'PT-USR-001',
        createdAt: new Date().toISOString(),
        personal: {
          fullName: 'Ramesh Deshmukh',
          ageMode: 'age',
          ageYears: 64,
          gender: 'male',
          preferredLanguage: 'hi',
          contact: 'ramesh@example.com',
        },
        account: {
          authMethod: 'password',
          passwordHash: hashCredentialSecret('secret123'),
          acceptedPrivacyPolicy: true,
          consentedAccountStorage: true,
        },
        healthBackground: {
          diagnosedWithParkinsons: 'no',
          movementDifficulties: 'none',
          priorAssessment: 'not_sure',
          hearingOrSpeechDifficulty: 'mild',
        },
        accessibility: {
          textSize: 'extra_large',
          voiceAssistance: true,
          preferredVoiceLanguage: 'hi',
          guidedMode: true,
        },
      };

      saveUserProfile(profile);
      setCurrentAuthUser(profile.id);

      assert.equal(findUserByContact('RAMESH@example.com')?.id, 'PT-USR-001');
      assert.equal(verifyUserPasswordLogin('ramesh@example.com', 'secret123')?.id, 'PT-USR-001');
      assert.equal(verifyUserPasswordLogin('ramesh@example.com', 'wrong'), null);
      assert.equal(getCurrentAuthUser()?.personal.fullName, 'Ramesh Deshmukh');

      applyTextSizeScale('extra_large');
      assert.equal(getInitialTextSize(), 'extra_large');
      assert.equal(fakeDocEl.style.fontSize, '122%');
      assert.equal(fakeDocEl.dataset.textSize, 'extra_large');
    } finally {
      if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
      else delete (globalThis as Record<string, unknown>).localStorage;
      if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc);
      else delete (globalThis as Record<string, unknown>).document;
    }
  });

  it('validates Google Sign-In linking, consent, and lookup by Google email or sub', () => {
    const unlinkedGoogle = validateStep2Account({
      authMethod: 'google',
      password: '',
      confirmPassword: '',
      otpVerified: false,
      googleLinked: false,
      acceptedPrivacyPolicy: true,
      consentedAccountStorage: true,
    });
    assert.equal(unlinkedGoogle.valid, false);
    assert.ok(unlinkedGoogle.errors.includes('googleNotLinked'));

    const linkedGoogle = validateStep2Account({
      authMethod: 'google',
      password: '',
      confirmPassword: '',
      otpVerified: false,
      googleLinked: true,
      acceptedPrivacyPolicy: true,
      consentedAccountStorage: true,
    });
    assert.equal(linkedGoogle.valid, true);
    assert.equal(isValidGoogleEmail('asha@gmail.com'), true);
    assert.equal(isValidGoogleEmail('invalid-google'), false);
    assert.equal(isGoogleOAuthConfigured(), false);

    const store = new Map<string, string>();
    const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v));
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });

    try {
      saveUserProfile({
        id: 'PT-GOOG-01',
        createdAt: new Date().toISOString(),
        personal: {
          fullName: 'Asha Kulkarni',
          ageMode: 'age',
          ageYears: 61,
          preferredLanguage: 'mr',
          contact: 'asha.kulkarni@gmail.com',
        },
        account: {
          authMethod: 'google',
          googleSub: 'sub_123456',
          googleEmail: 'asha.kulkarni@gmail.com',
          acceptedPrivacyPolicy: true,
          consentedAccountStorage: true,
        },
        healthBackground: {
          diagnosedWithParkinsons: 'no',
          priorAssessment: 'no',
        },
        accessibility: {
          textSize: 'large',
          voiceAssistance: true,
          preferredVoiceLanguage: 'mr',
          guidedMode: true,
        },
      });

      assert.equal(
        findUserByGoogleAccount('ASHA.KULKARNI@GMAIL.COM', 'sub_123456')?.id,
        'PT-GOOG-01'
      );
      assert.equal(findUserByGoogleAccount('other@gmail.com', 'sub_123456')?.id, 'PT-GOOG-01');
      assert.equal(findUserByGoogleAccount('unknown@gmail.com', 'sub_none'), null);
    } finally {
      if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
      else delete (globalThis as Record<string, unknown>).localStorage;
    }
  });
});
