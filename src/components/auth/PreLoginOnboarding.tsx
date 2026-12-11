import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Globe,
  HeartPulse,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  User,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AUTH_TRANSLATIONS } from '../../core/i18n/authTranslations';
import { formatTemplate, LANGUAGE_OPTIONS, LanguageCode } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant } from '../../core/speech/useVoiceAssistant';
import type { ThemeMode } from '../../core/theme/theme';
import {
  AgeInputMode,
  applyTextSizeScale,
  AuthMethod,
  findUserByContact,
  findUserByGoogleAccount,
  GenderOption,
  generateOtpCode,
  GoogleAccountMeta,
  hashCredentialSecret,
  HearingDifficultyOption,
  listUserProfiles,
  MovementDifficultyOption,
  ParkinsonsDiagnosisStatus,
  PriorAssessmentStatus,
  saveGuidedMode,
  saveUserProfile,
  setCurrentAuthUser,
  TextSizeOption,
  UserProfileRecord,
  validateStep1Personal,
  validateStep2Account,
  verifyUserPasswordLogin,
} from '../../core/auth/profileEngine';
import {
  isGoogleOAuthConfigured,
  isValidGoogleEmail,
  signInWithGoogleOAuth,
} from '../../core/auth/googleAuth';

const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.98-2.19-6.96-5.14H1.03v3.14C3.05 21.15 7.21 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.04 14.01c-.25-.73-.39-1.51-.39-2.31 0-.8.14-1.58.39-2.31V6.25H1.03A11.98 11.98 0 0 0 0 11.7c0 1.93.46 3.75 1.03 5.45l4.01-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.85 1.03 7.05l4.01 3.14C6.02 6.94 8.76 4.75 12 4.75Z"
    />
  </svg>
);

interface PreLoginOnboardingProps {
  themeMode: ThemeMode;
  onThemeToggle: () => void;
  onAuthenticated: (profile: UserProfileRecord) => void;
  onGuestContinue: () => void;
}

export const PreLoginOnboarding: React.FC<PreLoginOnboardingProps> = ({
  themeMode,
  onThemeToggle,
  onAuthenticated,
  onGuestContinue,
}) => {
  const { language, setLanguage, t } = useTranslation();
  const at = AUTH_TRANSLATIONS[language];
  const { preferences: voicePrefs, effectiveVoiceLanguage, setEnabled: setVoiceEnabled, setVoiceLanguage, setRate, speak } =
    useVoiceAssistant();

  const [authTab, setAuthTab] = useState<'create' | 'signin'>('create');
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [errors, setErrors] = useState<string[]>([]);

  // Section 1: Basic Personal Info (1-5)
  const [fullName, setFullName] = useState('');
  const [ageMode, setAgeMode] = useState<AgeInputMode>('age');
  const [ageInput, setAgeInput] = useState('');
  const [dobInput, setDobInput] = useState('');
  const [gender, setGender] = useState<GenderOption>('');
  const [contact, setContact] = useState('');

  // Section 2: Account & Consent (6-8)
  const [authMethod, setAuthMethod] = useState<AuthMethod>('password');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [consentedStorage, setConsentedStorage] = useState(false);

  // Section 3: Basic Health Background (9-12)
  const [diagnosed, setDiagnosed] = useState<ParkinsonsDiagnosisStatus>('no');
  const [movementDiff, setMovementDiff] = useState<MovementDifficultyOption>('');
  const [priorAssessment, setPriorAssessment] = useState<PriorAssessmentStatus>('no');
  const [hearingDiff, setHearingDiff] = useState<HearingDifficultyOption>('');

  // Section 4: Accessibility Preferences (13-16)
  const [textSize, setTextSize] = useState<TextSizeOption>('normal');
  const [voiceAssistOn, setVoiceAssistOn] = useState<boolean>(voicePrefs.enabled);
  const [preferredVoiceLang, setPreferredVoiceLang] = useState<LanguageCode>(language);
  const [guidedModeOn, setGuidedModeOn] = useState<boolean>(true);

  // Sign In state
  const [loginContact, setLoginContact] = useState('');
  const [loginMethod, setLoginMethod] = useState<AuthMethod>('password');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginOtpGenerated, setLoginOtpGenerated] = useState<string | null>(null);
  const [loginOtpInput, setLoginOtpInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Google Sign-In state
  const [googleAccount, setGoogleAccount] = useState<GoogleAccountMeta | null>(null);
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleContext, setGoogleContext] = useState<'signin' | 'signup'>('signup');
  const [googleDraftName, setGoogleDraftName] = useState('');
  const [googleDraftEmail, setGoogleDraftEmail] = useState('');
  const [googleModalError, setGoogleModalError] = useState<string | null>(null);

  const handleSelectLanguage = (code: LanguageCode) => {
    setLanguage(code);
    setPreferredVoiceLang(code);
    setVoiceLanguage(code);
  };

  const handleSendOtp = () => {
    const code = generateOtpCode();
    setGeneratedOtp(code);
    setOtpVerified(false);
    setErrors((prev) => prev.filter((e) => e !== 'otpNotVerified'));
  };

  const handleVerifyOtp = () => {
    if (generatedOtp && otpInput.trim() === generatedOtp) {
      setOtpVerified(true);
      setErrors((prev) => prev.filter((e) => e !== 'otpNotVerified'));
    } else {
      setOtpVerified(false);
      setErrors(['invalidOtp']);
    }
  };

  const handleStepNext = () => {
    if (step === 1) {
      const check = validateStep1Personal({
        fullName,
        ageMode,
        ageYears: ageInput ? Number(ageInput) : null,
        dateOfBirth: dobInput,
        gender,
        preferredLanguage: language,
        contact,
      });
      if (!check.valid) {
        setErrors(check.errors);
        return;
      }
      setErrors([]);
      setStep(2);
      if (voiceAssistOn) speak(AUTH_TRANSLATIONS[effectiveVoiceLanguage].step2Title);
    } else if (step === 2) {
      const check = validateStep2Account({
        authMethod,
        password,
        confirmPassword,
        otpVerified,
        googleLinked: Boolean(googleAccount),
        acceptedPrivacyPolicy: acceptedPrivacy,
        consentedAccountStorage: consentedStorage,
      });
      if (!check.valid) {
        setErrors(check.errors);
        return;
      }
      setErrors([]);
      setStep(3);
      if (voiceAssistOn) speak(AUTH_TRANSLATIONS[effectiveVoiceLanguage].step3Title);
    } else if (step === 3) {
      setErrors([]);
      setStep(4);
      if (voiceAssistOn) speak(AUTH_TRANSLATIONS[effectiveVoiceLanguage].step4Title);
    }
  };

  const applyAuthenticatedProfile = (user: UserProfileRecord) => {
    setCurrentAuthUser(user.id);
    setLanguage(user.personal.preferredLanguage);
    applyTextSizeScale(user.accessibility.textSize);
    saveGuidedMode(user.accessibility.guidedMode);
    setVoiceEnabled(user.accessibility.voiceAssistance);
    setVoiceLanguage(user.accessibility.preferredVoiceLanguage);
    onAuthenticated(user);
  };

  const applyGoogleMeta = (meta: GoogleAccountMeta, context: 'signin' | 'signup') => {
    const existing = findUserByGoogleAccount(meta.email, meta.googleSub);
    if (context === 'signin' && existing) {
      setGoogleModalOpen(false);
      applyAuthenticatedProfile(existing);
      return;
    }

    setGoogleAccount(meta);
    setAuthMethod('google');
    if (!fullName.trim()) {
      setFullName(meta.name);
    }
    if (!contact.trim() || !contact.includes('@')) {
      setContact(meta.email);
    }
    setErrors((prev) => prev.filter((e) => e !== 'googleNotLinked' && e !== 'fullName' && e !== 'contact'));
    setGoogleModalOpen(false);
    if (context === 'signin') {
      setAuthTab('create');
      setStep(1);
    }
  };

  const handleTriggerGoogleSignIn = async (context: 'signin' | 'signup') => {
    setGoogleContext(context);
    setGoogleModalError(null);
    setLoginError(null);

    if (isGoogleOAuthConfigured()) {
      setGoogleLoading(true);
      try {
        const meta = await signInWithGoogleOAuth();
        applyGoogleMeta(meta, context);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
        if (context === 'signin') {
          setLoginError(msg);
        } else {
          setErrors([msg]);
        }
      } finally {
        setGoogleLoading(false);
      }
      return;
    }

    setGoogleDraftName(fullName.trim() || '');
    const candidateEmail = contact.includes('@')
      ? contact.trim()
      : loginContact.includes('@')
      ? loginContact.trim()
      : '';
    setGoogleDraftEmail(candidateEmail);
    setGoogleModalOpen(true);
  };

  const handleLocalGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = googleDraftEmail.trim();
    if (!isValidGoogleEmail(cleanEmail)) {
      setGoogleModalError(at.errors.googleInvalidEmail);
      return;
    }
    const cleanName = googleDraftName.trim() || cleanEmail.split('@')[0];
    applyGoogleMeta(
      {
        email: cleanEmail,
        name: cleanName,
        googleSub: `local_google_${cleanEmail.toLowerCase()}`,
        mode: 'local_demo',
      },
      googleContext
    );
  };

  const handleFinishSetup = () => {
    const profile: UserProfileRecord = {
      id: `PT-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      personal: {
        fullName: fullName.trim(),
        ageMode,
        ageYears: ageMode === 'age' && ageInput ? Number(ageInput) : null,
        dateOfBirth: ageMode === 'dob' ? dobInput : undefined,
        gender,
        preferredLanguage: language,
        contact: contact.trim(),
      },
      account: {
        authMethod,
        passwordHash: authMethod === 'password' ? hashCredentialSecret(password) : undefined,
        googleSub: authMethod === 'google' ? googleAccount?.googleSub : undefined,
        googleEmail: authMethod === 'google' ? googleAccount?.email : undefined,
        acceptedPrivacyPolicy: acceptedPrivacy,
        consentedAccountStorage: consentedStorage,
      },
      healthBackground: {
        diagnosedWithParkinsons: diagnosed,
        movementDifficulties: movementDiff,
        priorAssessment,
        hearingOrSpeechDifficulty: hearingDiff,
      },
      accessibility: {
        textSize,
        voiceAssistance: voiceAssistOn,
        preferredVoiceLanguage: preferredVoiceLang,
        guidedMode: guidedModeOn,
      },
    };

    saveUserProfile(profile);
    setCurrentAuthUser(profile.id);
    applyTextSizeScale(textSize);
    saveGuidedMode(guidedModeOn);
    setVoiceEnabled(voiceAssistOn);
    setVoiceLanguage(preferredVoiceLang);
    if (hearingDiff === 'mild' || hearingDiff === 'significant') {
      setRate(0.75);
    }
    onAuthenticated(profile);
  };

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const found = findUserByContact(loginContact);
    if (!found) {
      setLoginError(at.errors.accountNotFound);
      return;
    }

    if (loginMethod === 'password') {
      const authed = verifyUserPasswordLogin(loginContact, loginPassword);
      if (!authed) {
        setLoginError(at.errors.invalidLogin);
        return;
      }
      setCurrentAuthUser(authed.id);
      setLanguage(authed.personal.preferredLanguage);
      applyTextSizeScale(authed.accessibility.textSize);
      saveGuidedMode(authed.accessibility.guidedMode);
      setVoiceEnabled(authed.accessibility.voiceAssistance);
      setVoiceLanguage(authed.accessibility.preferredVoiceLanguage);
      onAuthenticated(authed);
    } else {
      if (!loginOtpGenerated || loginOtpInput.trim() !== loginOtpGenerated) {
        setLoginError(at.errors.invalidOtp);
        return;
      }
      setCurrentAuthUser(found.id);
      setLanguage(found.personal.preferredLanguage);
      applyTextSizeScale(found.accessibility.textSize);
      saveGuidedMode(found.accessibility.guidedMode);
      setVoiceEnabled(found.accessibility.voiceAssistance);
      setVoiceLanguage(found.accessibility.preferredVoiceLanguage);
      onAuthenticated(found);
    }
  };

  const renderErrorText = (key: string): string => {
    const dict = at.errors as Record<string, string>;
    return dict[key] ?? key;
  };

  return (
    <div className="min-h-dvh-screen bg-[#F4F7FA] dark:bg-[#09121e] text-[#102438] dark:text-slate-100 flex flex-col transition-colors overflow-x-clip safe-pb">
      {/* Top Accessibility & Language Header */}
      <header className="bg-[#102438] text-white border-b border-slate-700/70 px-3 sm:px-6 py-1.5 safe-pt">
        <div className="w-full max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src="./logo.png"
              alt="Parkinson's Intelligence"
              className="w-9 h-9 rounded-xl object-contain shadow-md shrink-0"
            />
            <div>
              <div className="text-sm font-bold leading-tight">{t.appName}</div>
              <div className="text-[10px] text-slate-300 hidden md:block">{t.appTagline}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Switch */}
            <div className="flex items-center gap-1 bg-[#091523] p-1 rounded-xl border border-slate-700">
              <Globe className="w-4 h-4 text-teal-300 mx-1.5" />
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleSelectLanguage(opt.code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    language === opt.code
                      ? 'bg-[#1B7890] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.nativeLabel}
                </button>
              ))}
            </div>

            {/* Speak Welcome */}
            <button
              type="button"
              onClick={() => {
                const next = !voiceAssistOn;
                setVoiceAssistOn(next);
                setVoiceEnabled(next);
                if (next) {
                  const spokenAt = AUTH_TRANSLATIONS[effectiveVoiceLanguage];
                  speak(`${spokenAt.pageTitle}. ${spokenAt.pageSubtitle}`, { force: true });
                }
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                voiceAssistOn
                  ? 'bg-[#1B7890] border-teal-400/50 text-white'
                  : 'bg-[#091523] border-slate-700 text-slate-300'
              }`}
            >
              {voiceAssistOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{t.voiceAssist.toggleButton}</span>
            </button>

            {/* Theme */}
            <button
              type="button"
              onClick={onThemeToggle}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#091523] border border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {themeMode === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-300" />
                  <span>{t.nav.bright}</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-teal-300" />
                  <span>{t.nav.dark}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Full-Screen Card */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-2 sm:py-3 flex flex-col justify-center gap-2.5 sm:gap-3">
        {/* Welcome Banner + Tab Switch */}
        <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h1 className="text-base sm:text-xl font-bold text-[#102438] dark:text-slate-100 leading-tight">
              {at.pageTitle}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {at.pageSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-[#F4F7FA] dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAuthTab('create');
                setLoginError(null);
              }}
              className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                authTab === 'create'
                  ? 'bg-[#1B7890] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {at.tabCreate}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('signin');
                setErrors([]);
              }}
              className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                authTab === 'signin'
                  ? 'bg-[#1B7890] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {at.tabSignIn}
            </button>
          </div>
        </div>

        {/* CREATE ACCOUNT (4 CLEAN SINGLE-SCREEN STEPS) */}
        {authTab === 'create' && (
          <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
            {/* Step Progress */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1B7890] dark:text-teal-300">
                {step === 1 && <User className="w-4 h-4" />}
                {step === 2 && <ShieldCheck className="w-4 h-4" />}
                {step === 3 && <HeartPulse className="w-4 h-4" />}
                {step === 4 && <Eye className="w-4 h-4" />}
                <span>
                  {step === 1 && at.step1Title}
                  {step === 2 && at.step2Title}
                  {step === 3 && at.step3Title}
                  {step === 4 && at.step4Title}
                </span>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30">
                {formatTemplate(at.stepOf4, { step })}
              </span>
            </div>

            {errors.length > 0 && (
              <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-700/60 rounded-xl p-2.5 text-xs text-rose-800 dark:text-rose-200 space-y-0.5">
                {errors.map((err) => (
                  <div key={err}>• {renderErrorText(err)}</div>
                ))}
              </div>
            )}

            {/* STEP 1: BASIC PERSONAL INFO */}
            {step === 1 && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={() => handleTriggerGoogleSignIn('signup')}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    <GoogleGIcon className="w-4 h-4" />
                    <span>{at.account.continueWithGoogleBtn}</span>
                  </button>
                  {googleAccount ? (
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{googleAccount.email}</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {at.account.orDivider}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* 1. Full Name */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-[#102438] dark:text-slate-100">
                    1. {at.personal.fullNameLabel} *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={at.personal.fullNamePlaceholder}
                    className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
                  />
                </div>

                {/* 2. Age or Date of Birth */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#102438] dark:text-slate-100">
                      2. {at.personal.ageOrDobLabel} *
                    </label>
                    <div className="flex gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setAgeMode('age')}
                        className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                          ageMode === 'age' ? 'bg-[#1B7890] text-white' : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      >
                        {at.personal.useAge}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAgeMode('dob')}
                        className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                          ageMode === 'dob' ? 'bg-[#1B7890] text-white' : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      >
                        {at.personal.useDob}
                      </button>
                    </div>
                  </div>
                  {ageMode === 'age' ? (
                    <input
                      type="number"
                      min={10}
                      max={120}
                      value={ageInput}
                      onChange={(e) => setAgeInput(e.target.value)}
                      placeholder={at.personal.agePlaceholder}
                      className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
                    />
                  ) : (
                    <input
                      type="date"
                      value={dobInput}
                      onChange={(e) => setDobInput(e.target.value)}
                      className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
                    />
                  )}
                </div>

                {/* 5. Mobile or Email */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#102438] dark:text-slate-100">
                    5. {at.personal.contactLabel} *
                  </label>
                  <input
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={at.personal.contactPlaceholder}
                    className="w-full min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
                  />
                </div>

                {/* 3. Gender (Optional) */}
                <div className="sm:col-span-2 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                  <div className="md:col-span-7 space-y-1">
                    <label className="block text-xs font-bold text-[#102438] dark:text-slate-100">
                      3. {at.personal.genderLabel}{' '}
                      <span className="text-[11px] font-normal text-slate-500">({at.optionalTag})</span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(
                        [
                          { v: 'female', label: at.personal.female },
                          { v: 'male', label: at.personal.male },
                          { v: 'other', label: at.personal.other },
                          { v: 'prefer_not_to_say', label: at.personal.preferNotToSay },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.v}
                          type="button"
                          onClick={() => setGender(opt.v)}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer truncate ${
                            gender === opt.v
                              ? 'bg-[#1B7890] text-white border-[#1B7890]'
                              : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4. Preferred Language */}
                  <div className="md:col-span-5 space-y-1">
                    <label className="block text-xs font-bold text-[#102438] dark:text-slate-100">
                      4. {at.personal.preferredLangLabel}
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => handleSelectLanguage(opt.code)}
                          className={`min-h-[36px] px-2 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                            language === opt.code
                              ? 'bg-[#1B7890] text-white border-[#1B7890]'
                              : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {opt.nativeLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                </div>
              </div>
            )}

            {/* STEP 2: ACCOUNT & CONSENT */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs sm:text-sm font-bold text-[#102438] dark:text-slate-100">
                    6. {at.account.loginMethodLabel}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setAuthMethod('password')}
                      className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
                        authMethod === 'password'
                          ? 'bg-[#1B7890] text-white border-[#1B7890]'
                          : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <Lock className="w-4 h-4" />
                      <span>{at.account.passwordOption}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMethod('otp')}
                      className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
                        authMethod === 'otp'
                          ? 'bg-[#1B7890] text-white border-[#1B7890]'
                          : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>{at.account.otpOption}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMethod('google')}
                      className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
                        authMethod === 'google'
                          ? 'bg-[#1B7890] text-white border-[#1B7890]'
                          : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <GoogleGIcon className="w-4 h-4" />
                      <span>{at.account.googleOption}</span>
                    </button>
                  </div>
                </div>

                {authMethod === 'password' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">{at.account.passwordLabel}</label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold">{at.account.confirmPasswordLabel}</label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
                      />
                    </div>
                  </div>
                ) : authMethod === 'otp' ? (
                  <div className="bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>{at.account.sendOtpBtn}</span>
                      </button>
                      {generatedOtp && (
                        <div className="px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-900/30 border border-teal-300 dark:border-teal-600 text-xs font-bold text-[#1B7890] dark:text-teal-200">
                          {at.account.otpSentBanner} <span className="font-mono text-sm ml-1">{generatedOtp}</span>
                        </div>
                      )}
                    </div>

                    {generatedOtp && !otpVerified && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value)}
                          placeholder={at.account.otpPlaceholder}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm font-mono w-48"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                        >
                          {at.account.verifyOtpBtn}
                        </button>
                      </div>
                    )}

                    {otpVerified && (
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{at.account.otpVerifiedLabel}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    {googleAccount ? (
                      <>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                            <GoogleGIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{at.account.googleLinkedLabel}</span>
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-300">
                              {googleAccount.name} ({googleAccount.email})
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleTriggerGoogleSignIn('signup')}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          {at.account.googleChangeBtn}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={googleLoading}
                        onClick={() => handleTriggerGoogleSignIn('signup')}
                        className="min-h-[46px] px-5 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm font-bold flex items-center gap-2.5 shadow-xs cursor-pointer disabled:opacity-60"
                      >
                        <GoogleGIcon className="w-4 h-4" />
                        <span>{at.account.continueWithGoogleBtn}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* 7 & 8 Checkboxes */}
                <div className="space-y-2.5 pt-1">
                  <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer text-xs sm:text-sm">
                    <input
                      type="checkbox"
                      checked={acceptedPrivacy}
                      onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                      className="mt-0.5 w-5 h-5 accent-[#1B7890]"
                    />
                    <span>
                      <strong>7.</strong> {at.account.privacyCheckLabel}
                    </span>
                  </label>

                  <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer text-xs sm:text-sm">
                    <input
                      type="checkbox"
                      checked={consentedStorage}
                      onChange={(e) => setConsentedStorage(e.target.checked)}
                      className="mt-0.5 w-5 h-5 accent-[#1B7890]"
                    />
                    <span>
                      <strong>8.</strong> {at.account.consentCheckLabel}
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* STEP 3: BASIC HEALTH BACKGROUND */}
            {step === 3 && (
              <div className="space-y-4">
                {/* 9. Diagnosed with PD */}
                <div className="space-y-1.5">
                  <label className="block text-xs sm:text-sm font-bold">
                    9. {at.health.diagnosedLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { v: 'yes', l: at.health.yes },
                        { v: 'no', l: at.health.no },
                        { v: 'prefer_not_to_say', l: at.health.preferNotToSay },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.v}
                        type="button"
                        onClick={() => setDiagnosed(opt.v)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer ${
                          diagnosed === opt.v
                            ? 'bg-[#1B7890] text-white border-[#1B7890]'
                            : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 10. Current movement difficulties (Optional) */}
                <div className="space-y-1.5">
                  <label className="block text-xs sm:text-sm font-bold">
                    10. {at.health.movementLabel}{' '}
                    <span className="text-xs font-normal text-slate-500">({at.optionalTag})</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(
                      ['none', 'tremor', 'slowness', 'stiffness', 'balance', 'prefer_not_to_say'] as const
                    ).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setMovementDiff(opt)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border text-left cursor-pointer ${
                          movementDiff === opt
                            ? 'bg-[#1B7890] text-white border-[#1B7890]'
                            : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {at.health.movementOptions[opt]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 11. Prior assessment */}
                <div className="space-y-1.5">
                  <label className="block text-xs sm:text-sm font-bold">
                    11. {at.health.priorAssessmentLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { v: 'yes', l: at.health.yes },
                        { v: 'no', l: at.health.no },
                        { v: 'not_sure', l: at.health.notSure },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.v}
                        type="button"
                        onClick={() => setPriorAssessment(opt.v)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer ${
                          priorAssessment === opt.v
                            ? 'bg-[#1B7890] text-white border-[#1B7890]'
                            : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 12. Hearing or understanding spoken instructions (Optional) */}
                <div className="space-y-1.5">
                  <label className="block text-xs sm:text-sm font-bold">
                    12. {at.health.hearingLabel}{' '}
                    <span className="text-xs font-normal text-slate-500">({at.optionalTag})</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(['no', 'mild', 'significant', 'prefer_not_to_say'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setHearingDiff(opt)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border text-left cursor-pointer ${
                          hearingDiff === opt
                            ? 'bg-[#1B7890] text-white border-[#1B7890]'
                            : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {at.health.hearingOptions[opt]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: ACCESSIBILITY PREFERENCES */}
            {step === 4 && (
              <div className="space-y-4">
                {/* 13. Text Size */}
                <div className="space-y-1.5">
                  <label className="block text-xs sm:text-sm font-bold">
                    13. {at.accessibility.textSizeLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {(
                      [
                        { v: 'normal', l: at.accessibility.textNormal },
                        { v: 'large', l: at.accessibility.textLarge },
                        { v: 'extra_large', l: at.accessibility.textExtraLarge },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.v}
                        type="button"
                        onClick={() => {
                          setTextSize(opt.v);
                          applyTextSizeScale(opt.v);
                        }}
                        className={`min-h-[48px] px-3 py-2 rounded-xl font-bold border cursor-pointer ${
                          opt.v === 'extra_large' ? 'text-base' : opt.v === 'large' ? 'text-sm' : 'text-xs'
                        } ${
                          textSize === opt.v
                            ? 'bg-[#1B7890] text-white border-[#1B7890]'
                            : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 14 & 15 Voice Assistance On/Off + Voice Language */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs sm:text-sm font-bold">
                      14. {at.accessibility.voiceAssistLabel}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {([true, false] as const).map((flag) => (
                        <button
                          key={String(flag)}
                          type="button"
                          onClick={() => {
                            setVoiceAssistOn(flag);
                            setVoiceEnabled(flag);
                          }}
                          className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer ${
                            voiceAssistOn === flag
                              ? 'bg-[#1B7890] text-white border-[#1B7890]'
                              : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {flag ? at.accessibility.on : at.accessibility.off}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs sm:text-sm font-bold">
                      15. {at.accessibility.voiceLangLabel}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setPreferredVoiceLang(opt.code)}
                          className={`min-h-[46px] px-2 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                            preferredVoiceLang === opt.code
                              ? 'bg-[#1B7890] text-white border-[#1B7890]'
                              : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {opt.nativeLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 16. Guided Mode On/Off */}
                <div className="bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 max-w-xl">
                    <div className="text-xs sm:text-sm font-bold">16. {at.accessibility.guidedModeLabel}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {at.accessibility.guidedModeDesc}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {([true, false] as const).map((flag) => (
                      <button
                        key={String(flag)}
                        type="button"
                        onClick={() => setGuidedModeOn(flag)}
                        className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          guidedModeOn === flag
                            ? 'bg-[#1B7890] text-white border-[#1B7890]'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {flag ? at.accessibility.on : at.accessibility.off}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Step Navigation Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{at.backStepBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGuestContinue}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-[#1B7890] underline cursor-pointer"
                >
                  {at.quickGuestBtn}
                </button>
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleStepNext}
                  className="min-h-[50px] px-6 py-3 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm sm:text-base font-bold flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <span>{at.nextStepBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishSetup}
                  className="min-h-[50px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm sm:text-base font-bold flex items-center gap-2 shadow-md cursor-pointer"
                >
                  <UserCheck className="w-5 h-5" />
                  <span>{at.finishBtn}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* SIGN IN MODE FOR REGISTERED ACCOUNTS */}
        {authTab === 'signin' && (
          <form
            onSubmit={handleSignInSubmit}
            className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4"
          >
            {loginError && (
              <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-700/60 rounded-xl p-3 text-xs sm:text-sm text-rose-800 dark:text-rose-200">
                {loginError}
              </div>
            )}

            {/* One-tap Continue with Google */}
            <button
              type="button"
              disabled={googleLoading}
              onClick={() => handleTriggerGoogleSignIn('signin')}
              className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900 text-[#102438] dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-sm font-bold flex items-center justify-center gap-3 shadow-xs cursor-pointer disabled:opacity-60"
            >
              <GoogleGIcon className="w-5 h-5" />
              <span>{at.account.continueWithGoogleBtn}</span>
            </button>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {at.account.orDivider}
              </span>
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold">{at.personal.contactLabel}</label>
              <input
                type="text"
                value={loginContact}
                onChange={(e) => setLoginContact(e.target.value)}
                placeholder={at.personal.contactPlaceholder}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLoginMethod('password')}
                className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                  loginMethod === 'password'
                    ? 'bg-[#1B7890] text-white border-[#1B7890]'
                    : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                }`}
              >
                <Lock className="w-4 h-4" />
                <span>{at.account.passwordOption}</span>
              </button>
              <button
                type="button"
                onClick={() => setLoginMethod('otp')}
                className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                  loginMethod === 'otp'
                    ? 'bg-[#1B7890] text-white border-[#1B7890]'
                    : 'bg-[#F4F7FA] dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>{at.account.otpOption}</span>
              </button>
            </div>

            {loginMethod === 'password' ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold">{at.account.passwordLabel}</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
                />
              </div>
            ) : (
              <div className="space-y-3 bg-[#F4F7FA] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setLoginOtpGenerated(generateOtpCode())}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B7890] text-white text-xs font-bold cursor-pointer"
                  >
                    {at.account.sendOtpBtn}
                  </button>
                  {loginOtpGenerated && (
                    <span className="text-xs font-bold text-[#1B7890] dark:text-teal-300">
                      {at.account.otpSentBanner} <span className="font-mono ml-1">{loginOtpGenerated}</span>
                    </span>
                  )}
                </div>
                {loginOtpGenerated && (
                  <input
                    type="text"
                    maxLength={6}
                    value={loginOtpInput}
                    onChange={(e) => setLoginOtpInput(e.target.value)}
                    placeholder={at.account.otpPlaceholder}
                    className="w-48 min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm font-mono"
                  />
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onGuestContinue}
                className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-[#1B7890] underline cursor-pointer"
              >
                {at.quickGuestBtn}
              </button>
              <button
                type="submit"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm font-bold cursor-pointer"
              >
                {at.signInBtn}
              </button>
            </div>
          </form>
        )}
      </main>

      {/* Google Account Chooser Modal (used when VITE_GOOGLE_CLIENT_ID is not set) */}
      {googleModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="google-signin-modal-title"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                <GoogleGIcon className="w-5 h-5" />
              </div>
              <div>
                <h2 id="google-signin-modal-title" className="text-base font-bold text-[#102438] dark:text-slate-100">
                  {at.account.googleModalTitle}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {at.account.googleModalSubtitle}
                </p>
              </div>
            </div>

            {(() => {
              const savedGoogleProfiles = listUserProfiles().filter(
                (u) => u.account.authMethod === 'google' || Boolean(u.account.googleEmail)
              );
              if (savedGoogleProfiles.length === 0) return null;
              return (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {at.account.googleSavedAccounts}
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {savedGoogleProfiles.map((u) => {
                      const mail = u.account.googleEmail ?? u.personal.contact;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() =>
                            applyGoogleMeta(
                              {
                                email: mail,
                                name: u.personal.fullName,
                                googleSub: u.account.googleSub ?? `local_google_${mail.toLowerCase()}`,
                                mode: 'local_demo',
                              },
                              googleContext
                            )
                          }
                          className="w-full p-2.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 hover:bg-teal-50 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3 text-left cursor-pointer"
                        >
                          <div className="w-8 h-8 rounded-full bg-[#1B7890] text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {u.personal.fullName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#102438] dark:text-slate-100 truncate">
                              {u.personal.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{mail}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <form onSubmit={handleLocalGoogleSubmit} className="space-y-3">
              {googleModalError && (
                <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-700/60 rounded-xl p-2.5 text-xs text-rose-800 dark:text-rose-200">
                  {googleModalError}
                </div>
              )}

              <input
                type="text"
                value={googleDraftName}
                onChange={(e) => setGoogleDraftName(e.target.value)}
                placeholder={at.account.googleNamePlaceholder}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              />
              <input
                type="email"
                value={googleDraftEmail}
                onChange={(e) => {
                  setGoogleDraftEmail(e.target.value);
                  setGoogleModalError(null);
                }}
                placeholder={at.account.googleEmailPlaceholder}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F4F7FA] dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
                required
              />

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {at.account.googleLocalNote}
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setGoogleModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
                >
                  {at.account.googleCancelBtn}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <GoogleGIcon className="w-4 h-4 bg-white rounded-full p-0.5" />
                  <span>{at.account.continueWithGoogleBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
