import React, { Suspense, useState, useEffect, useMemo, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Activity,
  Brain,
  Hand,
  PenTool,
  Footprints,
  Mic,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  Home,
  HelpCircle,
  AlertCircle,
  SkipForward,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { Navbar, AppTab, ViewMode } from './components/navigation/Navbar';
import { ConsentModal } from './components/consent/ConsentModal';
import { ProgressDashboard } from './components/dashboard/ProgressDashboard';
import { ScreeningReportGenerator } from './components/report/ScreeningReportGenerator';
import { HomeHub } from './components/shared/HomeHub';
import { HelpModal } from './components/shared/HelpModal';
import { ConsistentCheckHeader } from './components/shared/ConsistentCheckHeader';
import { VoiceAssistantBar } from './components/shared/VoiceAssistantBar';
import { PreLoginOnboarding } from './components/auth/PreLoginOnboarding';
import { AboutPage, ABOUT_UI_COPY, TEAM_CONTRIBUTORS } from './components/about/AboutPage';

import { HandTremorAnalyzer } from './modules/tremor/HandTremorAnalyzer';
import { FingerTappingAnalyzer } from './modules/tapping/FingerTappingAnalyzer';
import { SpiralDrawingAnalyzer } from './modules/spiral/SpiralDrawingAnalyzer';
import { GaitAnalyzer } from './modules/gait/GaitAnalyzer';
import { VoiceAnalyzer } from './modules/voice/VoiceAnalyzer';

import type { FusedSessionAssessment, LongitudinalSessionSummary, TestId, TestResult } from './types';
import type {
  AssessmentSession,
  ConsentPurpose,
  ConsentRecord,
  DataProvenance,
  Modality,
} from './core/types';
import { fuseAssessments } from './engine/fusionEngine';
import { getLongitudinalSummaries, loadAllSessionAssessments, saveSessionAssessment } from './engine/storage';
import { createIntelligencePlatform } from './adapters/futureUI/hooks';
import { buildScoreGuidanceFromAssessment } from './core/guidance/scoreGuidanceEngine';
import { BRAIN_EXPLORER_UI } from './core/brain/brainRegions';
import { applyThemeMode, getInitialThemeMode, ThemeMode } from './core/theme/theme';
import { useDeviceLayout } from './core/responsive/useDeviceLayout';
import { LanguageProvider } from './core/i18n/LanguageContext';
import { useTranslation } from './core/i18n/useTranslation';
import { formatTemplate, LanguageCode, TRANSLATIONS } from './core/i18n/translations';
import { VoiceAssistantProvider } from './core/speech/VoiceAssistantContext';
import { useVoiceAssistant, useVoiceCommandHandler } from './core/speech/useVoiceAssistant';
import type { VoiceCommandIntent } from './core/speech/commands';
import {
  applyTextSizeScale,
  getCurrentAuthUser,
  getInitialGuidedMode,
  getInitialTextSize,
  saveGuidedMode,
  setCurrentAuthUser,
} from './core/auth/profileEngine';
import type { TextSizeOption, UserProfileRecord } from './core/auth/profileEngine';

const DEFAULT_PARTICIPANT_ID = 'PT-LOCAL-001';
const TEST_ORDER: TestId[] = ['tremor', 'tapping', 'spiral', 'gait', 'voice'];

const InteractiveBrainExplorer = React.lazy(() =>
  import('./components/assessment/InteractiveBrainExplorer').then((mod) => ({
    default: mod.InteractiveBrainExplorer,
  }))
);

function AppShell() {
  const platform = useMemo(() => createIntelligencePlatform(), []);
  const { language, setLanguage, t } = useTranslation();
  const { preferences: voicePrefs, effectiveVoiceLanguage, speak } = useVoiceAssistant();
  const device = useDeviceLayout();
  const needsBottomNavClearance = device.viewportClass === 'mobile' || device.isCompactHeight;

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getInitialThemeMode());
  const [authUser, setAuthUser] = useState<UserProfileRecord | null>(() => getCurrentAuthUser());
  const [isGuestMode, setIsGuestMode] = useState<boolean>(false);
  const participantId = authUser?.id ?? DEFAULT_PARTICIPANT_ID;
  const [textSize, setTextSize] = useState<TextSizeOption>(() => getInitialTextSize());
  const [guidedMode, setGuidedMode] = useState<boolean>(() => getInitialGuidedMode());

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [dashboardLayer, setDashboardLayer] = useState<'summary' | 'suggestion' | 'longitudinal'>('summary');
  const [tabHistory, setTabHistory] = useState<AppTab[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('user');
  const [helpOpen, setHelpOpen] = useState<boolean>(false);

  const [activeConsent, setActiveConsent] = useState<ConsentRecord | null>(() =>
    platform.governance.getActiveConsent(getCurrentAuthUser()?.id ?? DEFAULT_PARTICIPANT_ID)
  );
  const [consentModalOpen, setConsentModalOpen] = useState<boolean>(() => {
    const initialUser = getCurrentAuthUser();
    return initialUser !== null && platform.governance.getActiveConsent(initialUser.id) === null;
  });
  const [activeTest, setActiveTest] = useState<TestId>('tremor');
  const [brainExplorerOpen, setBrainExplorerOpen] = useState<boolean>(false);
  const [checkLayer, setCheckLayer] = useState<'guide' | 'workspace'>(() =>
    getInitialGuidedMode() ? 'guide' : 'workspace'
  );
  const [pythonServiceStatus, setPythonServiceStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  // Legacy + V2 session state
  const [modalityResults, setModalityResults] = useState<Partial<Record<TestId, TestResult>>>({});
  const [currentAssessment, setCurrentAssessment] = useState<FusedSessionAssessment | null>(null);
  const [historySummaries, setHistorySummaries] = useState<LongitudinalSessionSummary[]>([]);
  const [activeV2Session, setActiveV2Session] = useState<AssessmentSession | null>(null);
  const [v2Sessions, setV2Sessions] = useState<AssessmentSession[]>([]);
  const [skipReasonInput, setSkipReasonInput] = useState<string>('');
  const [showSkipPrompt, setShowSkipPrompt] = useState<boolean>(false);

  const navigateToTab = useCallback(
    (nextTab: AppTab) => {
      setShowSkipPrompt(false);
      if (nextTab === activeTab) return;
      setTabHistory((prev) => [...prev.slice(-8), activeTab]);
      setActiveTab(nextTab);
    },
    [activeTab]
  );

  const handleGoBack = useCallback(() => {
    if (activeTab === 'test_battery' && brainExplorerOpen) {
      setBrainExplorerOpen(false);
      return;
    }
    if (activeTab === 'test_battery' && checkLayer === 'workspace') {
      setCheckLayer('guide');
      return;
    }
    if (tabHistory.length === 0) {
      setActiveTab('home');
      return;
    }
    const previous = tabHistory[tabHistory.length - 1];
    setTabHistory((prev) => prev.slice(0, -1));
    setActiveTab(previous);
  }, [activeTab, brainExplorerOpen, checkLayer, tabHistory]);

  const handleSelectTest = useCallback(
    (testId: TestId) => {
      setActiveTest(testId);
      setBrainExplorerOpen(false);
      setCheckLayer(guidedMode ? 'guide' : 'workspace');
      setShowSkipPrompt(false);
    },
    [guidedMode]
  );

  const handleOpenBrainExplorer = useCallback(
    (requestedTest?: TestId) => {
      if (requestedTest) {
        setActiveTest(requestedTest);
      }
      setBrainExplorerOpen(true);
      setShowSkipPrompt(false);
      navigateToTab('test_battery');
    },
    [navigateToTab]
  );

  const handleStartChecksFromHome = useCallback(
    (requestedTest?: TestId) => {
      const target =
        requestedTest ??
        TEST_ORDER.find((id) => modalityResults[id] === undefined) ??
        'tremor';
      setActiveTest(target);
      setBrainExplorerOpen(false);
      setCheckLayer(guidedMode ? 'guide' : 'workspace');
      setShowSkipPrompt(false);
      navigateToTab('test_battery');
    },
    [guidedMode, modalityResults, navigateToTab]
  );

  const refreshStoredSessions = useCallback(() => {
    setHistorySummaries(getLongitudinalSummaries());
    setV2Sessions(
      platform.sessionManager.listSessions({
        participantId,
        includeSimulated: true,
      })
    );
  }, [participantId, platform]);

  useEffect(() => {
    applyThemeMode(themeMode);
  }, [themeMode]);

  useEffect(() => {
    applyTextSizeScale(textSize);
  }, [textSize]);

  const handleToggleTheme = () => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleChangeTextSize = useCallback((size: TextSizeOption) => {
    setTextSize(size);
  }, []);

  const handleAuthenticated = useCallback(
    (profile: UserProfileRecord) => {
      setCurrentAuthUser(profile.id);
      setAuthUser(profile);
      setIsGuestMode(false);
      setTextSize(profile.accessibility.textSize);
      setGuidedMode(profile.accessibility.guidedMode);
      saveGuidedMode(profile.accessibility.guidedMode);
      setCheckLayer(profile.accessibility.guidedMode ? 'guide' : 'workspace');

      const existingConsent = platform.governance.getActiveConsent(profile.id);
      const consent =
        existingConsent ??
        platform.governance.grantConsent({
          participantId: profile.id,
          purposes: ['local_screening_assessment', 'longitudinal_feature_storage'],
          scope: 'local_only',
        });
      setActiveConsent(consent);
      setConsentModalOpen(false);
      setActiveTab('home');
      setTabHistory([]);

      const storedV2 = platform.sessionManager.listSessions({
        participantId: profile.id,
        includeSimulated: true,
      });
      setV2Sessions(storedV2);
      if (storedV2.length > 0) {
        const latest = storedV2[0];
        setActiveV2Session(latest);
        const legacyResults: Partial<Record<TestId, TestResult>> = {};
        for (const mod of Object.keys(latest.modalityResults) as Modality[]) {
          const cap = latest.modalityResults[mod];
          if (cap) legacyResults[mod] = cap.result;
        }
        setModalityResults(legacyResults);
        setCurrentAssessment(
          Object.keys(legacyResults).length > 0
            ? fuseAssessments(legacyResults, 'squared_confidence')
            : null
        );
      } else {
        setActiveV2Session(null);
        setModalityResults({});
        setCurrentAssessment(null);
      }
    },
    [platform]
  );

  const handleGuestContinue = useCallback(() => {
    setIsGuestMode(true);
    const guestConsent = platform.governance.getActiveConsent(DEFAULT_PARTICIPANT_ID);
    setActiveConsent(guestConsent);
    if (!guestConsent) {
      setConsentModalOpen(true);
    }
  }, [platform]);

  const handleSignOut = useCallback(() => {
    setCurrentAuthUser(null);
    setAuthUser(null);
    setIsGuestMode(false);
    setActiveTab('home');
    setTabHistory([]);
  }, []);

  // Bootstrap historical sessions + check optional Python FastAPI research service
  useEffect(() => {
    const historical = loadAllSessionAssessments();
    const storedV2 = platform.sessionManager.listSessions({
      participantId,
      includeSimulated: true,
    });

    if (storedV2.length > 0) {
      const latest = storedV2[0];
      setActiveV2Session(latest);
      const legacyResults: Partial<Record<TestId, TestResult>> = {};
      for (const mod of Object.keys(latest.modalityResults) as Modality[]) {
        const cap = latest.modalityResults[mod];
        if (cap) legacyResults[mod] = cap.result;
      }
      setModalityResults(legacyResults);
      if (Object.keys(legacyResults).length > 0) {
        setCurrentAssessment(fuseAssessments(legacyResults, 'squared_confidence'));
      }
    } else if (historical.length > 0) {
      setCurrentAssessment(historical[0]);
      setModalityResults(historical[0].modalityResults);
    }

    refreshStoredSessions();

    let mounted = true;
    platform.research.checkPythonServiceHealth().then((res) => {
      if (mounted) {
        setPythonServiceStatus(res.ok ? 'online' : 'offline');
      }
    });
    return () => {
      mounted = false;
    };
  }, [participantId, platform, refreshStoredSessions]);

  const ensureActiveSession = useCallback(
    (provenance: DataProvenance = 'measured'): AssessmentSession => {
      if (
        activeV2Session &&
        activeV2Session.status !== 'CANCELLED' &&
        activeV2Session.status !== 'FAILED' &&
        activeV2Session.provenance === provenance &&
        activeV2Session.participantId === participantId
      ) {
        return activeV2Session;
      }

      const consent =
        activeConsent ??
        platform.governance.getActiveConsent(participantId) ??
        platform.governance.grantConsent({
          participantId,
          purposes: ['local_screening_assessment', 'longitudinal_feature_storage'],
          scope: 'local_only',
        });

      const created = platform.sessions.startSession({
        participantId,
        consentId: consent.id,
        provenance,
        contextMetadata: {
          deviceType: 'desktop',
          isDemoOrSimulated: provenance === 'simulated',
          environmentNote:
            provenance === 'simulated'
              ? 'Synthetic benchmark demonstration session'
              : 'Live browser assessment session',
        },
      });
      setActiveV2Session(created);
      return created;
    },
    [activeConsent, activeV2Session, participantId, platform]
  );

  // Grant or update consent via GovernanceEngine
  const handleConsentConfirm = (purposes: ConsentPurpose[], scope: ConsentRecord['scope']) => {
    const granted = platform.governance.grantConsent({
      participantId,
      purposes,
      scope,
    });
    setActiveConsent(granted);
    setConsentModalOpen(false);
  };

  const handleRevokeConsent = () => {
    if (!activeConsent) return;
    platform.governance.revokeConsent(participantId, activeConsent.id);
    setActiveConsent(null);
  };

  const handleDeleteParticipantData = () => {
    platform.governance.deleteParticipantRecords({
      participantId,
      actorId: participantId,
      actorRole: 'patient',
    });
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.removeItem('parkinsons_intelligence_sessions_v2');
      globalThis.localStorage.removeItem('neuroscreen_sessions_v1');
    }
    setActiveConsent(null);
    setActiveV2Session(null);
    setModalityResults({});
    setCurrentAssessment(null);
    refreshStoredSessions();
  };

  // Update both V2 SessionManager and legacy fused assessment when any test completes
  const handleTestComplete = (result: TestResult) => {
    const isSimulated =
      (result.summaryNote || '').toLowerCase().includes('simulated') ||
      (result.quality_flags || []).some((f) => f.toLowerCase().includes('simulated'));

    const session = ensureActiveSession(isSimulated ? 'simulated' : 'measured');
    const isRetake = Boolean(session.modalityResults[result.testId]);

    platform.sessions.submitModality(session.id, result, {
      provenance: isSimulated ? 'simulated' : 'measured',
      isRetake,
    });
    const finalized = platform.sessions.finalizeSession(session.id, {
      primaryStrategy: 'squared_confidence',
      minimumEligibleModalities: 1,
    });
    setActiveV2Session(finalized);

    const updated = { ...modalityResults, [result.testId]: result };
    setModalityResults(updated);

    const fused = fuseAssessments(updated, 'squared_confidence');
    const stampedFused: FusedSessionAssessment = {
      ...fused,
      sessionId: finalized.id,
      subjectId: participantId,
      researchNotes: isSimulated
        ? '[SYNTHETIC BENCHMARK] Contains simulated module input; excluded from personal baseline.'
        : fused.researchNotes,
    };
    setCurrentAssessment(stampedFused);
    saveSessionAssessment(stampedFused);
    refreshStoredSessions();

    if (Object.keys(updated).length === 5) {
      confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.6 },
        disableForReducedMotion: true,
      });
    }
  };

  const handleSkipActiveModality = () => {
    const reason = skipReasonInput.trim() || 'Skipped by participant during guided session';
    const session = ensureActiveSession('measured');
    platform.sessions.skipModality(session.id, activeTest, reason);
    const finalized = platform.sessions.finalizeSession(session.id, {
      primaryStrategy: 'squared_confidence',
      minimumEligibleModalities: 1,
    });
    setActiveV2Session(finalized);

    const updated = { ...modalityResults };
    delete updated[activeTest];
    setModalityResults(updated);
    if (Object.keys(updated).length > 0) {
      const fused = fuseAssessments(updated, 'squared_confidence');
      setCurrentAssessment({ ...fused, sessionId: finalized.id });
    }
    setSkipReasonInput('');
    setShowSkipPrompt(false);
    refreshStoredSessions();
  };

  const handleRunSyntheticBenchmark = () => {
    const seeded = loadAllSessionAssessments()[0];
    if (!seeded) return;

    const synthSession = ensureActiveSession('simulated');
    let latestSession = synthSession;
    for (const mod of Object.keys(seeded.modalityResults) as TestId[]) {
      const res = seeded.modalityResults[mod];
      if (res) {
        latestSession = platform.sessions.submitModality(
          synthSession.id,
          { ...res, summaryNote: `${res.summaryNote ?? ''} [SYNTHETIC DEMO]` },
          { provenance: 'simulated', isRetake: true }
        );
      }
    }
    latestSession = platform.sessions.finalizeSession(latestSession.id, {
      primaryStrategy: 'squared_confidence',
      minimumEligibleModalities: 2,
    });
    setActiveV2Session(latestSession);

    setModalityResults(seeded.modalityResults);
    setCurrentAssessment({
      ...seeded,
      sessionId: latestSession.id,
      subjectId: participantId,
      researchNotes: '[SYNTHETIC / DEMO BENCHMARK] Pre-seeded multi-modality profile for exploration only.',
    });
    refreshStoredSessions();
    confetti({ particleCount: 45, spread: 55, disableForReducedMotion: true });
  };

  const handleStartNewSession = () => {
    setModalityResults({});
    setActiveV2Session(null);
    setActiveTest('tremor');
    setCheckLayer(guidedMode ? 'guide' : 'workspace');
    navigateToTab('test_battery');
  };

  const handleNextCheck = useCallback(() => {
    const idx = TEST_ORDER.indexOf(activeTest);
    const nextIdx = (idx + 1) % TEST_ORDER.length;
    handleSelectTest(TEST_ORDER[nextIdx]);
  }, [activeTest, handleSelectTest]);

  // Spoken script generator for the active screen using active voice language
  const buildSpokenScript = useCallback((): string => {
    const spokenT = TRANSLATIONS[effectiveVoiceLanguage];
    if (activeTab === 'home') {
      return `${spokenT.home.welcomeTitle}. ${spokenT.home.welcomeSubtitle}. ${spokenT.home.howItWorksSteps.join('. ')}`;
    }
    if (activeTab === 'test_battery') {
      if (brainExplorerOpen) {
        const ui = BRAIN_EXPLORER_UI[effectiveVoiceLanguage];
        return `${ui.explorerTitle}. ${ui.explorerSubtitle}`;
      }
      const modCopy = spokenT.modalities[activeTest];
      if (checkLayer === 'guide') {
        return [modCopy.simpleTitle, modCopy.everydayDesc, ...modCopy.steps, modCopy.avoidTip]
          .filter(Boolean)
          .join('. ');
      }
      return `${modCopy.simpleTitle}. ${modCopy.everydayDesc}. ${modCopy.startButton}`;
    }
    if (activeTab === 'dashboard') {
      if (!currentAssessment) {
        return `${spokenT.dashboard.noDataTitle}. ${spokenT.dashboard.noDataDesc}`;
      }
      const guidance = buildScoreGuidanceFromAssessment({
        assessment: currentAssessment,
        fusionBundle: activeV2Session?.fusionResult ?? null,
        activeV2Session,
        language: effectiveVoiceLanguage,
      });
      return `${spokenT.nav.progress}. ${guidance.spokenSummary}`;
    }
    if (activeTab === 'about') {
      const aboutUi = ABOUT_UI_COPY[effectiveVoiceLanguage];
      const names = TEAM_CONTRIBUTORS.map((m) => m.name).join(', ');
      return `${aboutUi.heroTitle}. ${aboutUi.heroSubtitle}. ${aboutUi.teamSectionTitle}: ${names}`;
    }
    if (currentAssessment) {
      const guidance = buildScoreGuidanceFromAssessment({
        assessment: currentAssessment,
        fusionBundle: activeV2Session?.fusionResult ?? null,
        activeV2Session,
        language: effectiveVoiceLanguage,
      });
      return `${spokenT.nav.report}. ${guidance.spokenSummary}`;
    }
    return `${spokenT.nav.report}`;
  }, [
    activeTab,
    activeTest,
    activeV2Session,
    brainExplorerOpen,
    checkLayer,
    currentAssessment,
    effectiveVoiceLanguage,
  ]);

  const speakCurrentScreen = useCallback(() => {
    speak(buildSpokenScript(), { force: true });
  }, [buildSpokenScript, speak]);

  // Auto-speak guidance gently when screen, test step, or language changes (if Voice Assist + Auto-Read ON)
  useEffect(() => {
    if (!authUser && !isGuestMode) return;
    if (!voicePrefs.enabled || !voicePrefs.autoSpeak) return;
    const timer = setTimeout(() => {
      speak(buildSpokenScript());
    }, 180);
    return () => clearTimeout(timer);
  }, [
    authUser,
    isGuestMode,
    activeTab,
    activeTest,
    checkLayer,
    language,
    voicePrefs.enabled,
    voicePrefs.autoSpeak,
    buildSpokenScript,
    speak,
  ]);

  // Global hands-free voice command router across Home, Checks, Guide -> Capture, Help, Back, Exit & Language
  const handleGlobalVoiceCommand = useCallback(
    (intent: VoiceCommandIntent) => {
      if (intent === 'language_en' || intent === 'language_hi' || intent === 'language_mr') {
        const nextLang: LanguageCode =
          intent === 'language_hi' ? 'hi' : intent === 'language_mr' ? 'mr' : 'en';
        setLanguage(nextLang);
      } else if (intent === 'speak') {
        speakCurrentScreen();
      } else if (intent === 'home') {
        setHelpOpen(false);
        navigateToTab('home');
      } else if (intent === 'back') {
        setHelpOpen(false);
        handleGoBack();
      } else if (intent === 'help') {
        setHelpOpen(true);
      } else if (intent === 'exit') {
        setHelpOpen(false);
        navigateToTab('home');
      } else if (intent === 'continue') {
        if (activeTab === 'home') {
          handleStartChecksFromHome();
        } else if (activeTab === 'test_battery' && checkLayer === 'guide') {
          setCheckLayer('workspace');
        }
      } else if (intent === 'next' && activeTab === 'test_battery') {
        handleNextCheck();
      }
    },
    [
      activeTab,
      checkLayer,
      handleGoBack,
      handleNextCheck,
      handleStartChecksFromHome,
      navigateToTab,
      setLanguage,
      speakCurrentScreen,
    ]
  );

  useVoiceCommandHandler(handleGlobalVoiceCommand);

  // Compute live V2 intelligence derivatives for Dashboard & Report
  const activeV2FusionBundle = activeV2Session?.fusionResult ?? null;
  const activeExplainability = useMemo(
    () => (activeV2Session ? platform.fusion.explainSession(activeV2Session) : null),
    [activeV2Session, platform]
  );
  const activeBaselineComparisons = useMemo(
    () =>
      activeV2Session
        ? platform.baseline.compareCurrentSession(activeV2Session, v2Sessions)
        : [],
    [activeV2Session, v2Sessions, platform]
  );

  const completedCount = Object.keys(modalityResults).length;
  const skippedCount = activeV2Session ? Object.keys(activeV2Session.skippedModalities).length : 0;
  const remainingChecksCount = Math.max(0, 5 - completedCount - skippedCount);
  const currentCheckNumber = TEST_ORDER.indexOf(activeTest) + 1;

  const testTabs: { id: TestId; name: string; icon: React.ReactNode; desc: string }[] = [
    {
      id: 'tremor',
      name: t.modalities.tremor.shortName,
      icon: <Activity className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />,
      desc: t.modalities.tremor.durationBadge,
    },
    {
      id: 'tapping',
      name: t.modalities.tapping.shortName,
      icon: <Hand className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />,
      desc: t.modalities.tapping.durationBadge,
    },
    {
      id: 'spiral',
      name: t.modalities.spiral.shortName,
      icon: <PenTool className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
      desc: t.modalities.spiral.durationBadge,
    },
    {
      id: 'gait',
      name: t.modalities.gait.shortName,
      icon: <Footprints className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
      desc: t.modalities.gait.durationBadge,
    },
    {
      id: 'voice',
      name: t.modalities.voice.shortName,
      icon: <Mic className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
      desc: t.modalities.voice.durationBadge,
    },
  ];

  const isResearchView = viewMode === 'reviewer';

  if (!authUser && !isGuestMode) {
    return (
      <PreLoginOnboarding
        themeMode={themeMode}
        onThemeToggle={handleToggleTheme}
        onAuthenticated={handleAuthenticated}
        onGuestContinue={handleGuestContinue}
      />
    );
  }

  return (
    <div className="min-h-dvh-screen bg-[#F4F7FA] dark:bg-[#09121e] text-[#102438] dark:text-slate-100 flex flex-col font-sans transition-colors duration-200 overflow-x-clip">
      {/* Informed Consent & Privacy Modal */}
      <ConsentModal
        isOpen={consentModalOpen}
        participantId={participantId}
        activeConsent={activeConsent}
        onConsent={handleConsentConfirm}
        onRevokeConsent={handleRevokeConsent}
        onDeleteParticipantData={handleDeleteParticipantData}
        onClose={() => setConsentModalOpen(false)}
      />

      {/* Plain-Language Help Dialog */}
      <HelpModal
        isOpen={helpOpen}
        onClose={() => setHelpOpen(false)}
        activeModality={activeTab === 'test_battery' ? activeTest : null}
      />

      {/* Main Navbar */}
      <Navbar
        activeTab={activeTab}
        onTabChange={navigateToTab}
        viewMode={viewMode}
        onViewModeToggle={() => setViewMode((m) => (m === 'user' ? 'reviewer' : 'user'))}
        completedTestsCount={completedCount}
        activeConsent={activeConsent}
        onOpenConsent={() => setConsentModalOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        pythonServiceStatus={pythonServiceStatus}
        themeMode={themeMode}
        onThemeToggle={handleToggleTheme}
        userName={authUser?.personal.fullName ?? null}
        onSignOut={handleSignOut}
      />

      {/* Persistent Hands-Free & Multilingual Voice Assistance Controls */}
      <VoiceAssistantBar onSpeakCurrentScreen={speakCurrentScreen} />

      {/* Researcher Session Telemetry Bar (shown cleanly in Research View only, keeping Simple Mode uncluttered) */}
      {isResearchView && (
        <div className="bg-white/95 dark:bg-[#0d1929]/90 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-1.5">
          <div className="w-full max-w-[1680px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-[#102438] dark:text-slate-200 tabular-nums">
                {formatTemplate(t.progress.completedOfTotal, { done: completedCount, total: 5 })}
                {skippedCount > 0 ? ` • ${skippedCount} ${t.progress.skipped}` : ''}
              </span>
              {activeV2Session && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-teal-50 dark:bg-teal-500/10 text-[#1B7890] dark:text-teal-300 border-teal-300 dark:border-teal-500/30">
                  {activeV2Session.id} • {activeV2Session.provenance.toUpperCase()}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleStartNewSession}
              className="py-1 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-200 border border-slate-300 dark:border-slate-700 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>{t.home.newSessionBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* Body Content */}
      <main
        className={`flex-1 w-full max-w-[1680px] mx-auto px-2.5 sm:px-5 lg:px-6 py-1.5 sm:py-2 flex flex-col ${
          needsBottomNavClearance ? 'pb-18' : 'md:pb-2 pb-18'
        }`}
      >
        {/* Consent Gate Guard if user revoked consent */}
        {!activeConsent && (
          <div className="mb-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-600/40 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
              <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{t.status.consentNeeded}</span>
            </div>
            <button
              type="button"
              onClick={() => setConsentModalOpen(true)}
              className="py-1.5 px-4 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs font-semibold cursor-pointer"
            >
              {t.status.reviewConsent}
            </button>
          </div>
        )}

        {/* TAB 0: FRIENDLY HOME HUB */}
        {activeTab === 'home' && (
          <HomeHub
            completedResults={modalityResults}
            skippedModalities={activeV2Session?.skippedModalities ?? {}}
            userName={authUser?.personal.fullName ?? null}
            textSize={textSize}
            onChangeTextSize={handleChangeTextSize}
            onStartChecks={handleStartChecksFromHome}
            onExploreBrain3D={() => handleOpenBrainExplorer()}
            onOpenProgress={() => navigateToTab('dashboard')}
            onOpenReport={() => navigateToTab('report')}
            onRunSampleDemo={handleRunSyntheticBenchmark}
            onNewSession={handleStartNewSession}
            onOpenHelp={() => setHelpOpen(true)}
          />
        )}

        {/* TAB 1: HEALTH CHECKS (CONSISTENT HEADER + STEP 1 GUIDE -> STEP 2 CHECK) */}
        {activeTab === 'test_battery' && (
          <div className="flex-1 flex flex-col gap-1.5 sm:gap-2">
            {/* Fixed-Position Consistent Header Bar (Home, Back, Progress, Help, Exit Check) */}
            <ConsistentCheckHeader
              currentIndex={currentCheckNumber}
              totalChecks={5}
              remainingChecks={remainingChecksCount}
              currentStepLabel={
                checkLayer === 'guide' ? t.progress.step1Of2 : t.progress.step2Of2
              }
              onHome={() => navigateToTab('home')}
              onBack={handleGoBack}
              onHelp={() => setHelpOpen(true)}
              onExitCheck={() => navigateToTab('home')}
            />

            {/* Single-Row 5-Check Switcher + Inline Skip / Next */}
            <div className="bg-white dark:bg-[#0e1a2b] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-1.5">
              <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 flex-1 w-full">
                  {testTabs.map((tab, idx) => {
                    const modRes = modalityResults[tab.id];
                    const isCompleted = modRes !== undefined;
                    const isSkipped = activeV2Session?.skippedModalities[tab.id] !== undefined;
                    const isActive = !brainExplorerOpen && activeTest === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleSelectTest(tab.id)}
                        className={`min-h-[34px] shrink-0 sm:shrink px-2.5 py-1 rounded-lg text-left transition-all border cursor-pointer flex items-center justify-between gap-1.5 ${
                          isActive
                            ? 'bg-teal-50/90 dark:bg-[#102438] border-[#1B7890] dark:border-[#20A6A0]/60 shadow-xs'
                            : 'bg-[#F4F7FA] dark:bg-[#09121e]/70 border-slate-200/80 dark:border-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {tab.icon}
                          <span className="text-[11px] sm:text-xs font-bold text-[#102438] dark:text-slate-100 truncate">
                            {idx + 1}. {tab.name}
                          </span>
                        </div>
                        {isCompleted ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : isSkipped ? (
                          <SkipForward className="w-3.5 h-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {!showSkipPrompt && (
                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    <button
                      type="button"
                      onClick={() => setBrainExplorerOpen((open) => !open)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        brainExplorerOpen
                          ? 'bg-[#1B7890] text-white border-[#1B7890] shadow-xs'
                          : 'bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 dark:hover:bg-teal-500/25 text-[#1B7890] dark:text-teal-300 border-teal-200 dark:border-teal-500/30'
                      }`}
                    >
                      <Brain className="w-3.5 h-3.5" />
                      <span>{BRAIN_EXPLORER_UI[language].assessmentTabLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSkipPrompt(true)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <SkipForward className="w-3 h-3" />
                      <span>{t.home.skipThisCheck}</span>
                    </button>
                    {modalityResults[activeTest] && (
                      <button
                        type="button"
                        onClick={handleNextCheck}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1B7890] hover:bg-[#20A6A0] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>{t.home.nextCheck}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {showSkipPrompt && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/70">
                  <input
                    type="text"
                    value={skipReasonInput}
                    onChange={(e) => setSkipReasonInput(e.target.value)}
                    placeholder={t.actions.skipReasonPlaceholder}
                    className="px-3 py-1.5 rounded-lg bg-[#F4F7FA] dark:bg-[#09121e] border border-slate-300 dark:border-slate-700 text-xs text-[#102438] dark:text-slate-200 w-full sm:w-64 min-h-[34px]"
                  />
                  <button
                    type="button"
                    onClick={handleSkipActiveModality}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.actions.confirmSkip}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSkipPrompt(false)}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    {t.actions.cancel}
                  </button>
                </div>
              )}
            </div>

            {/* Active Check Layer (Interactive 3D Brain Explorer OR Step 1 Guide -> Step 2 Check Screen) */}
            <div className="flex-1 flex flex-col">
              {brainExplorerOpen ? (
                <Suspense
                  fallback={
                    <div className="flex-1 min-h-[280px] rounded-2xl bg-[#071322] border border-slate-800 flex items-center justify-center text-cyan-200 text-xs font-semibold">
                      <Brain className="w-5 h-5 mr-2 animate-pulse text-cyan-400" />
                      <span>{BRAIN_EXPLORER_UI[language].explorerTitle}...</span>
                    </div>
                  }
                >
                  <InteractiveBrainExplorer
                    activeModality={activeTest}
                    onOpenModality={(mod) => handleSelectTest(mod)}
                    onCloseExplorer={() => setBrainExplorerOpen(false)}
                  />
                </Suspense>
              ) : (
                <>
                  {activeTest === 'tremor' && (
                    <HandTremorAnalyzer
                      onComplete={handleTestComplete}
                      onCancel={() => navigateToTab('home')}
                      screenLayer={checkLayer}
                      onScreenLayerChange={setCheckLayer}
                      showTechnicalDetails={isResearchView}
                    />
                  )}
                  {activeTest === 'tapping' && (
                    <FingerTappingAnalyzer
                      onComplete={handleTestComplete}
                      onCancel={() => navigateToTab('home')}
                      screenLayer={checkLayer}
                      onScreenLayerChange={setCheckLayer}
                      showTechnicalDetails={isResearchView}
                    />
                  )}
                  {activeTest === 'spiral' && (
                    <SpiralDrawingAnalyzer
                      onComplete={handleTestComplete}
                      onCancel={() => navigateToTab('home')}
                      themeMode={themeMode}
                      screenLayer={checkLayer}
                      onScreenLayerChange={setCheckLayer}
                      showTechnicalDetails={isResearchView}
                    />
                  )}
                  {activeTest === 'gait' && (
                    <GaitAnalyzer
                      onComplete={handleTestComplete}
                      onCancel={() => navigateToTab('home')}
                      screenLayer={checkLayer}
                      onScreenLayerChange={setCheckLayer}
                      showTechnicalDetails={isResearchView}
                    />
                  )}
                  {activeTest === 'voice' && (
                    <VoiceAnalyzer
                      onComplete={handleTestComplete}
                      onCancel={() => navigateToTab('home')}
                      screenLayer={checkLayer}
                      onScreenLayerChange={setCheckLayer}
                      showTechnicalDetails={isResearchView}
                    />
                  )}
                </>
              )}
            </div>

            {/* Compact Single-Line Summary & Next-Steps Trigger when >= 1 check finished */}
            {completedCount > 0 && (
              <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl flex flex-wrap items-center justify-between gap-2 shadow-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 flex items-center justify-center text-[#1B7890] dark:text-teal-300 shrink-0">
                    {activeV2FusionBundle?.abstained ? (
                      <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                    ) : (
                      <Activity className="w-4 h-4" />
                    )}
                  </div>
                  <div className="text-xs font-semibold text-[#102438] dark:text-slate-100 truncate">
                    {formatTemplate(t.progress.completedOfTotal, { done: completedCount, total: 5 })} •{' '}
                    <span className="text-[#1B7890] dark:text-teal-300">
                      {t.status.scoreLabel}: {currentAssessment?.patternScore ?? '—'} / 100
                    </span>
                    {currentAssessment && (
                      <span className="hidden lg:inline text-slate-500 dark:text-slate-400 font-normal ml-2">
                        —{' '}
                        {
                          buildScoreGuidanceFromAssessment({
                            assessment: currentAssessment,
                            fusionBundle: activeV2FusionBundle,
                            activeV2Session,
                            language,
                          }).badgeLabel
                        }
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDashboardLayer('suggestion');
                      navigateToTab('dashboard');
                    }}
                    className="min-h-[34px] py-1 px-3 bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <span>
                      {currentAssessment
                        ? buildScoreGuidanceFromAssessment({
                            assessment: currentAssessment,
                            fusionBundle: activeV2FusionBundle,
                            activeV2Session,
                            language,
                          }).uiLabels.nextStepsHeading
                        : t.home.viewProgressBtn}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToTab('report')}
                    className="min-h-[34px] py-1 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-200 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    {t.home.viewReportBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PROGRESS DASHBOARD (COMPACT HEADER STRIP + LAYERED DASHBOARD) */}
        {activeTab === 'dashboard' && (
          <div className="space-y-2 flex-1 flex flex-col">
            <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => navigateToTab('home')}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
                  <span>{t.nav.home}</span>
                </button>
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
                  <span>{t.nav.back}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{t.nav.help}</span>
              </button>
            </div>

            <ProgressDashboard
              currentAssessment={currentAssessment}
              historySummaries={historySummaries}
              viewMode={viewMode}
              onGoToTest={() => handleStartChecksFromHome()}
              onOpenReport={() => navigateToTab('report')}
              userLayer={dashboardLayer}
              onUserLayerChange={setDashboardLayer}
              platform={platform}
              participantId={participantId}
              activeConsent={activeConsent}
              activeV2Session={activeV2Session}
              v2Sessions={v2Sessions}
              fusionBundle={activeV2FusionBundle}
              baselineComparisons={activeBaselineComparisons}
              explainabilityBundle={activeExplainability}
              pythonServiceStatus={pythonServiceStatus}
              themeMode={themeMode}
            />
          </div>
        )}

        {/* TAB 3: SUMMARY REPORT (CONSISTENT HOME / BACK / HELP STRIP + REPORT) */}
        {activeTab === 'report' && (
          <div className="space-y-3 flex-1 flex flex-col">
            <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateToTab('home')}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
                  <span>{t.nav.home}</span>
                </button>
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
                  <span>{t.nav.back}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
                <span>{t.nav.help}</span>
              </button>
            </div>

            {currentAssessment ? (
              <ScreeningReportGenerator
                assessment={currentAssessment}
                platform={platform}
                participantId={participantId}
                activeV2Session={activeV2Session}
                v2Sessions={v2Sessions}
              />
            ) : (
              <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center max-w-lg mx-auto my-auto space-y-4 shadow-sm">
                <AlertCircle className="w-12 h-12 text-[#1B7890] dark:text-teal-400 mx-auto" />
                <h3 className="text-lg font-bold text-[#102438] dark:text-slate-100">
                  {t.dashboard.needMoreForReportTitle}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  {t.dashboard.needMoreForReportDesc}
                </p>
                <button
                  type="button"
                  onClick={() => handleStartChecksFromHome()}
                  className="min-h-[44px] py-2.5 px-6 bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  {t.dashboard.goToChecksBtn}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ABOUT & TEAM CONTRIBUTORS */}
        {activeTab === 'about' && (
          <AboutPage
            onGoHome={() => navigateToTab('home')}
            onGoBack={handleGoBack}
            onStartChecks={() => handleStartChecksFromHome()}
            onExploreBrain3D={() => handleOpenBrainExplorer()}
            onOpenHelp={() => setHelpOpen(true)}
          />
        )}
      </main>

      {/* Compact Footer */}
      <footer className="bg-white dark:bg-[#08101b] border-t border-slate-200 dark:border-slate-800 py-1.5 pb-20 md:pb-1.5 text-center text-[11px] text-slate-600 dark:text-slate-400">
        <div className="w-full max-w-[1680px] mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-1">
          <div className="flex items-center gap-2">
            <p className="font-medium text-[#102438] dark:text-slate-300">
              {t.appName}
            </p>
            <span>•</span>
            <button
              type="button"
              onClick={() => navigateToTab('about')}
              className="font-semibold text-[#1B7890] dark:text-teal-300 hover:underline cursor-pointer"
            >
              {t.nav.about}
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            {t.disclaimer}
          </p>
        </div>
      </footer>
    </div>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <VoiceAssistantProvider>
        <AppShell />
      </VoiceAssistantProvider>
    </LanguageProvider>
  );
}

export default App;
