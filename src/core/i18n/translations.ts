/**
 * Multilingual Everyday-Language Dictionary & Persistence (English, Hindi, Marathi)
 */

export type LanguageCode = 'en' | 'hi' | 'mr';
export type CheckModality = 'tremor' | 'tapping' | 'spiral' | 'gait' | 'voice';

const LANGUAGE_STORAGE_KEY = 'pi_v2_language';

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: LanguageCode;
  nativeLabel: string;
  englishLabel: string;
  shortCode: string;
}> = [
  { code: 'en', nativeLabel: 'English', englishLabel: 'English', shortCode: 'EN' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishLabel: 'Hindi', shortCode: 'हिं' },
  { code: 'mr', nativeLabel: 'मराठी', englishLabel: 'Marathi', shortCode: 'म' },
];

export function getInitialLanguage(): LanguageCode {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const saved = globalThis.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'en' || saved === 'hi' || saved === 'mr') {
        return saved;
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function applyLanguage(lang: LanguageCode): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = lang;
    }
  } catch {
    // ignore DOM/storage errors in headless/Node environments
  }
}

export interface ModalityPlainCopy {
  simpleTitle: string;
  shortName: string;
  everydayDesc: string;
  durationBadge: string;
  setupBadges: Array<{ label: string; value: string }>;
  steps: string[];
  avoidTip: string;
  startButton: string;
  runningButton: string;
  completeTitle: string;
  retestButton: string;
}

export interface AppTranslations {
  appName: string;
  appTagline: string;
  disclaimer: string;
  nav: {
    home: string;
    checks: string;
    progress: string;
    report: string;
    about: string;
    help: string;
    back: string;
    exitCheck: string;
    bright: string;
    dark: string;
    simpleView: string;
    researchView: string;
    privacy: string;
    languageLabel: string;
  };
  progress: {
    checkOfTotal: string; // expects {current}, {total}
    remainingCount: string; // expects {remaining}
    completedOfTotal: string; // expects {done}, {total}
    step1Of2: string;
    step2Of2: string;
    done: string;
    skipped: string;
    pending: string;
  };
  home: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    chooseLanguage: string;
    startAllBtn: string;
    continueBtn: string;
    viewProgressBtn: string;
    viewReportBtn: string;
    sampleDemoBtn: string;
    newSessionBtn: string;
    howItWorksTitle: string;
    howItWorksSteps: [string, string, string];
    checksListTitle: string;
    skipThisCheck: string;
    nextCheck: string;
  };
  actions: {
    proceedToCheck: string;
    viewGuideAgain: string;
    trySample: string;
    confirmSkip: string;
    cancel: string;
    skipReasonPlaceholder: string;
    close: string;
    tapHere: string;
    clearCanvas: string;
    uploadVideo: string;
    useCamera: string;
    startWalkingCheck: string;
    recordVoice: string;
    recordingInProgress: string;
    playReplay: string;
    pauseReplay: string;
  };
  status: {
    cameraReady: string;
    handFound: string;
    showHand: string;
    loadingHelper: string;
    cameraStandby: string;
    cameraStandbyDesc: string;
    scoreLabel: string;
    confidenceLabel: string;
    needsAttention: string;
    consentNeeded: string;
    reviewConsent: string;
  };
  help: {
    modalTitle: string;
    generalIntro: string;
    navigationTipsTitle: string;
    navigationTips: string[];
    safetyNote: string;
    currentCheckHeading: string;
  };
  dashboard: {
    noDataTitle: string;
    noDataDesc: string;
    startFirstCheck: string;
    summaryTab: string;
    historyTab: string;
    overallWellnessScore: string;
    captureQuality: string;
    checksSummaryTitle: string;
    friendlyAdviceTitle: string;
    friendlyAdviceText: string;
    needMoreForReportTitle: string;
    needMoreForReportDesc: string;
    goToChecksBtn: string;
  };
  voiceAssist: {
    barTitle: string;
    toggleButton: string;
    speakPage: string;
    repeat: string;
    pause: string;
    resume: string;
    stop: string;
    micCommandsOn: string;
    micCommandsOff: string;
    listeningLabel: string;
    heardPrefix: string;
    autoReadOn: string;
    autoReadOff: string;
    voiceLabel: string;
    female: string;
    male: string;
    speedLabel: string;
    slow: string;
    normal: string;
    fast: string;
    offlineReady: string;
    browserLimited: string;
    hintsLabel: string;
  };
  modalities: Record<CheckModality, ModalityPlainCopy>;
}

const EN_TRANSLATIONS: AppTranslations = {
  appName: 'Movement & Health Check',
  appTagline: 'Simple guided checks for hands, drawing, walking, and voice',
  disclaimer: 'For general wellness tracking only — NOT a medical diagnosis. Always speak with a doctor for medical advice.',
  nav: {
    home: 'Home',
    checks: 'Health Checks',
    progress: 'My Progress',
    report: 'Summary Report',
    about: 'About',
    help: 'Help',
    back: 'Back',
    exitCheck: 'Exit Check',
    bright: 'Bright',
    dark: 'Dark',
    simpleView: 'Simple View',
    researchView: 'Research View',
    privacy: 'Consent & Privacy',
    languageLabel: 'Language',
  },
  progress: {
    checkOfTotal: 'Check {current} of {total}',
    remainingCount: '{remaining} remaining',
    completedOfTotal: '{done} of {total} Done',
    step1Of2: 'Step 1 of 2 • How to Do This Check',
    step2Of2: 'Step 2 of 2 • Perform Check',
    done: 'Done',
    skipped: 'Skipped',
    pending: 'Not Started',
  },
  home: {
    welcomeTitle: 'Welcome! Let’s Check Your Movement & Voice',
    welcomeSubtitle: 'Follow 5 short, guided everyday activities with picture instructions. Take your time — you can pause, skip, or exit anytime.',
    chooseLanguage: 'Choose Your Language',
    startAllBtn: 'Start Health Checks',
    continueBtn: 'Continue Checks',
    viewProgressBtn: 'View My Progress',
    viewReportBtn: 'Get Summary Report',
    sampleDemoBtn: 'Try Practice Demo',
    newSessionBtn: 'Start Fresh Session',
    howItWorksTitle: 'Easy 3-Step Guide',
    howItWorksSteps: [
      'Look at the picture guide before each check so you know what to do.',
      'Press the big green/blue Start button and perform the short activity.',
      'See your clear summary and shareable report when finished.',
    ],
    checksListTitle: 'The 5 Everyday Checks',
    skipThisCheck: 'Skip this check',
    nextCheck: 'Next Check',
  },
  actions: {
    proceedToCheck: 'I Understand — Start Check Screen',
    viewGuideAgain: 'Picture Guide',
    trySample: 'Try Practice Example',
    confirmSkip: 'Skip Now',
    cancel: 'Cancel',
    skipReasonPlaceholder: 'Optional reason (e.g., no walking space)',
    close: 'Close',
    tapHere: 'Tap Here Quickly',
    clearCanvas: 'Clear & Try Again',
    uploadVideo: 'Upload Walking Video',
    useCamera: 'Use Live Camera',
    startWalkingCheck: 'Start Walking Check',
    recordVoice: 'Start 5s Voice Check',
    recordingInProgress: 'Listening — Keep Saying "Ahhh"',
    playReplay: 'Play Motion',
    pauseReplay: 'Pause',
  },
  status: {
    cameraReady: 'Camera Ready',
    handFound: 'Hand Visible',
    showHand: 'Hold hand in front of camera',
    loadingHelper: 'Getting camera ready...',
    cameraStandby: 'Camera Not Connected Yet',
    cameraStandbyDesc: 'Allow camera permission in your browser, or press "Try Practice Example" to preview how this check works.',
    scoreLabel: 'Pattern Score',
    confidenceLabel: 'Clarity',
    needsAttention: 'Quick Tips',
    consentNeeded: 'Please confirm privacy consent before saving new checks.',
    reviewConsent: 'Review Consent',
  },
  help: {
    modalTitle: 'Simple Help & Guide',
    generalIntro: 'This app guides you step by step through 5 easy checks: Hand Steadiness, Finger Tapping, Spiral Drawing, Walking, and Voice.',
    navigationTipsTitle: 'How to Move Around',
    navigationTips: [
      'Home: Returns to the main welcome screen anytime.',
      'Back: Goes back one step (for example, back to the picture guide).',
      'Exit Check: Safely stops the current check and takes you back.',
      'Language: Switch between English, हिन्दी, and मराठी anytime at the top.',
    ],
    safetyNote: 'Your privacy comes first. Everything stays saved locally on your device unless you choose to export a report.',
    currentCheckHeading: 'Tips for Current Check',
  },
  dashboard: {
    noDataTitle: 'No Checks Completed Yet',
    noDataDesc: 'Start with any of the 5 simple checks (or try a practice demo) to see your movement summary here.',
    startFirstCheck: 'Go to Health Checks',
    summaryTab: 'Today’s 5 Checks',
    historyTab: 'Progress Over Time',
    overallWellnessScore: 'Overall Pattern Score',
    captureQuality: 'Recording Clarity',
    checksSummaryTitle: 'Your Check Results',
    friendlyAdviceTitle: 'Simple Tips for Better Recordings',
    friendlyAdviceText: 'Good room light, a steady camera, and a quiet room help record clear movement and sound. Please share any questions with a healthcare professional.',
    needMoreForReportTitle: 'Complete at Least One Check First',
    needMoreForReportDesc: 'Finish one or more checks (or run the practice demo) to create your printable summary report.',
    goToChecksBtn: 'Go to Health Checks',
  },
  modalities: {
    tremor: {
      simpleTitle: 'Hand Steadiness Check',
      shortName: 'Hand Steadiness',
      everydayDesc: 'Hold one hand steady in front of the camera for 10 seconds.',
      durationBadge: '10 sec',
      setupBadges: [
        { label: 'Distance', value: 'Arm’s length (40–60 cm)' },
        { label: 'Time', value: '10 seconds' },
        { label: 'Light', value: 'Clear front lighting' },
      ],
      steps: [
        'Sit upright comfortably without resting your arm on the table.',
        'Hold one open hand at chest height with your palm facing the camera.',
        'Keep your hand still for 10 seconds until the timer finishes.',
      ],
      avoidTip: 'Do not rest your wrist on the desk or move your hand out of the frame.',
      startButton: 'Start 10s Hand Check',
      runningButton: 'Keep Hand Still',
      completeTitle: 'Hand Steadiness Check Done!',
      retestButton: 'Do Again',
    },
    tapping: {
      simpleTitle: 'Finger Tap Speed Check',
      shortName: 'Finger Tapping',
      everydayDesc: 'Tap your thumb and index finger together wide and fast for 10 seconds.',
      durationBadge: '10 sec',
      setupBadges: [
        { label: 'Distance', value: 'Close to camera (35–55 cm)' },
        { label: 'Time', value: '10 seconds' },
        { label: 'Goal', value: 'Big, fast taps' },
      ],
      steps: [
        'Hold your hand sideways in view of the camera so your thumb and index finger are easy to see.',
        'Open your thumb and index finger wide apart, then tap their tips together.',
        'Keep tapping wide and fast for the full 10 seconds.',
      ],
      avoidTip: 'Avoid tiny quick movements — open your fingers wide on every tap.',
      startButton: 'Start 10s Finger Tap Check',
      runningButton: 'Keep Tapping Wide & Fast',
      completeTitle: 'Finger Tap Check Done!',
      retestButton: 'Do Again',
    },
    spiral: {
      simpleTitle: 'Spiral Tracing Check',
      shortName: 'Spiral Drawing',
      everydayDesc: 'Trace along the dotted spiral line from the middle dot outward.',
      durationBadge: '1 trace',
      setupBadges: [
        { label: 'Use', value: 'Finger, Pen, or Mouse' },
        { label: 'Start', value: 'Center green dot' },
        { label: 'Style', value: 'One smooth line' },
      ],
      steps: [
        'Put your pointer or finger right on the center dot of the spiral.',
        'Trace smoothly along the dotted spiral outward without lifting.',
        'Lift when you reach the outer end, or press Clear to try again.',
      ],
      avoidTip: 'Try not to lift mid-way or rush too fast off the dotted line.',
      startButton: 'Ready to Trace Spiral',
      runningButton: 'Keep Tracing Outward',
      completeTitle: 'Spiral Drawing Done!',
      retestButton: 'Clear & Redraw',
    },
    gait: {
      simpleTitle: 'Walking & Balance Check',
      shortName: 'Walking Check',
      everydayDesc: 'Walk naturally in view of the camera so full body motion can be checked.',
      durationBadge: '10–20 sec',
      setupBadges: [
        { label: 'Distance', value: '2–4 meters back' },
        { label: 'View', value: 'Head to shoes visible' },
        { label: 'Time', value: '10–20 seconds' },
      ],
      steps: [
        'Set the camera 2–4 meters away so your whole body from head to feet fits inside the picture.',
        'Walk at your normal comfortable speed along a clear straight path.',
        'Upload your walking video clip, or switch to Live Camera mode.',
      ],
      avoidTip: 'Make sure your feet and arms are not cut off by the camera edge.',
      startButton: 'Start Walking Check',
      runningButton: 'Checking Walking Steps',
      completeTitle: 'Walking Check Done!',
      retestButton: 'Do Again',
    },
    voice: {
      simpleTitle: 'Voice Sound Check',
      shortName: 'Voice Check',
      everydayDesc: 'Say a steady "Ahhh" sound for 5 seconds in a quiet room.',
      durationBadge: '5 sec',
      setupBadges: [
        { label: 'Distance', value: '20–30 cm from mic' },
        { label: 'Time', value: '5 seconds' },
        { label: 'Room', value: 'Quiet place' },
      ],
      steps: [
        'Sit upright in a quiet room facing your microphone (about a hand-span away).',
        'Take one calm breath before pressing the Start button.',
        'Say a steady, clear "Ahhh..." in your normal voice for 5 seconds.',
      ],
      avoidTip: 'Try not to shout or whisper, and keep fans or TV noise low.',
      startButton: 'Start 5s Voice Check',
      runningButton: 'Keep Saying "Ahhh"',
      completeTitle: 'Voice Check Done!',
      retestButton: 'Record Again',
    },
  },
  voiceAssist: {
    barTitle: 'Voice Guide & Hands-Free',
    toggleButton: 'Voice Guide',
    speakPage: 'Read Aloud',
    repeat: 'Repeat',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop',
    micCommandsOn: 'Mic Commands On',
    micCommandsOff: 'Mic Commands Off',
    listeningLabel: 'Listening...',
    heardPrefix: 'Heard',
    autoReadOn: 'Auto-Read On',
    autoReadOff: 'Auto-Read Off',
    voiceLabel: 'Voice',
    female: 'Female',
    male: 'Male',
    speedLabel: 'Speed',
    slow: 'Slow',
    normal: 'Normal',
    fast: 'Fast',
    offlineReady: 'Offline Speech Ready',
    browserLimited: 'Audio Cue Fallback',
    hintsLabel: 'Say: "Repeat", "Pause", "Continue", "Start", "Back", "Home", "Help", or "Exit"',
  },
};

const HI_TRANSLATIONS: AppTranslations = {
  appName: 'स्वास्थ्य और गति जांच',
  appTagline: 'हाथ, आरेखण, चलने और आवाज़ की सरल निर्देशित जांच',
  disclaimer: 'केवल सामान्य स्वास्थ्य निगरानी के लिए — यह चिकित्सकीय निदान (diagnosis) नहीं है। किसी भी समस्या के लिए डॉक्टर से सलाह लें।',
  nav: {
    home: 'होम',
    checks: 'स्वास्थ्य जांच',
    progress: 'मेरी प्रगति',
    report: 'रिपोर्ट',
    about: 'हमारे बारे में',
    help: 'मदद',
    back: 'पीछे',
    exitCheck: 'जांच से बाहर जाएं',
    bright: 'उजला',
    dark: 'गहरा',
    simpleView: 'सरल दृश्य',
    researchView: 'रिसर्च दृश्य',
    privacy: 'सहमति व गोपनीयता',
    languageLabel: 'भाषा',
  },
  progress: {
    checkOfTotal: 'जांच {current} / {total}',
    remainingCount: '{remaining} जांच बाकी',
    completedOfTotal: '{done} / {total} पूर्ण',
    step1Of2: 'चरण 1 / 2 • जांच करने का तरीका',
    step2Of2: 'चरण 2 / 2 • जांच शुरू करें',
    done: 'पूर्ण',
    skipped: 'छोड़ा गया',
    pending: 'बाकी है',
  },
  home: {
    welcomeTitle: 'नमस्ते! आइए आपकी गति और आवाज़ की जांच करें',
    welcomeSubtitle: 'तस्वीरों की मदद से 5 आसान जांच पूरी करें। आराम से समय लें — आप कभी भी रुक सकते हैं या बाहर जा सकते हैं।',
    chooseLanguage: 'अपनी भाषा चुनें',
    startAllBtn: 'जांच शुरू करें',
    continueBtn: 'बाकी जांच जारी रखें',
    viewProgressBtn: 'मेरी प्रगति देखें',
    viewReportBtn: 'सारांश रिपोर्ट देखें',
    sampleDemoBtn: 'उदाहरण (डेमो) चलाएं',
    newSessionBtn: 'नया सत्र शुरू करें',
    howItWorksTitle: '3 आसान चरण',
    howItWorksSteps: [
      'हर जांच से पहले तस्वीर देखकर समझें कि क्या करना है।',
      'बड़ा बटन दबाएं और आसान गतिविधि पूरी करें।',
      'अंत में अपनी सरल प्रगति और रिपोर्ट देखें।',
    ],
    checksListTitle: '5 आसान जांच',
    skipThisCheck: 'यह जांच छोड़ें',
    nextCheck: 'अगली जांच',
  },
  actions: {
    proceedToCheck: 'मैं समझ गया — जांच स्क्रीन खोलें',
    viewGuideAgain: 'तस्वीर गाइड देखें',
    trySample: 'अभ्यास उदाहरण देखें',
    confirmSkip: 'छोड़ें',
    cancel: 'रद्द करें',
    skipReasonPlaceholder: 'कारण लिखें (जैसे: चलने की जगह नहीं)',
    close: 'बंद करें',
    tapHere: 'जल्दी टैप करें',
    clearCanvas: 'साफ़ करें और फिर बनाएं',
    uploadVideo: 'चलने का वीडियो अपलोड करें',
    useCamera: 'लाइव कैमरा इस्तेमाल करें',
    startWalkingCheck: 'चलने की जांच शुरू करें',
    recordVoice: '5 सेकंड आवाज़ जांच शुरू करें',
    recordingInProgress: 'सुन रहा है — "आआआ" बोलते रहें',
    playReplay: 'चलाएं',
    pauseReplay: 'रोकें',
  },
  status: {
    cameraReady: 'कैमरा तैयार है',
    handFound: 'हाथ दिखाई दे रहा है',
    showHand: 'कैमरे के सामने हाथ दिखाएं',
    loadingHelper: 'कैमरा तैयार हो रहा है...',
    cameraStandby: 'कैमरा अभी चालू नहीं है',
    cameraStandbyDesc: 'ब्राउज़र में कैमरा अनुमति दें, या नीचे "अभ्यास उदाहरण देखें" बटन दबाएं।',
    scoreLabel: 'पैटर्न स्कोर',
    confidenceLabel: 'स्पष्टता',
    needsAttention: 'छोटे सुझाव',
    consentNeeded: 'नई जांच सहेजने से पहले कृपया गोपनीयता सहमति की पुष्टि करें।',
    reviewConsent: 'सहमति देखें',
  },
  help: {
    modalTitle: 'सरल सहायता गाइड',
    generalIntro: 'यह ऐप आपको 5 आसान जांचों में कदम-दर-कदम मदद करता है: हाथ की स्थिरता, उंगली थपथपाना, स्पाइरल बनाना, चलना और आवाज़।',
    navigationTipsTitle: 'ऐप कैसे चलाएं',
    navigationTips: [
      'होम: किसी भी समय मुख्य स्क्रीन पर वापस जाएं।',
      'पीछे: एक कदम पीछे जाएं (जैसे तस्वीर गाइड पर वापस)।',
      'जांच से बाहर जाएं: चल रही जांच को सुरक्षित रूप से बंद करें।',
      'भाषा: ऊपर दिए बटन से कभी भी English, हिन्दी या मराठी चुनें।',
    ],
    safetyNote: 'आपकी जानकारी आपके डिवाइस पर सुरक्षित रहती है। यह केवल सामान्य जानकारी के लिए है।',
    currentCheckHeading: 'मौजूदा जांच के सुझाव',
  },
  dashboard: {
    noDataTitle: 'अभी कोई जांच पूरी नहीं हुई है',
    noDataDesc: 'अपनी रिपोर्ट देखने के लिए 5 में से कोई जांच पूरी करें या अभ्यास डेमो चलाएं।',
    startFirstCheck: 'जांच स्क्रीन पर जाएं',
    summaryTab: 'आज की 5 जांचें',
    historyTab: 'समय के साथ प्रगति',
    overallWellnessScore: 'कुल पैटर्न स्कोर',
    captureQuality: 'रिकॉर्डिंग स्पष्टता',
    checksSummaryTitle: 'आपकी जांच के परिणाम',
    friendlyAdviceTitle: 'बेहतर जांच के आसान सुझाव',
    friendlyAdviceText: 'अच्छी रोशनी, स्थिर कैमरा और शांत कमरा स्पष्ट परिणाम देने में मदद करते हैं। स्वास्थ्य संबंधी सवाल हमेशा डॉक्टर से पूछें।',
    needMoreForReportTitle: 'पहले कम से कम एक जांच पूरी करें',
    needMoreForReportDesc: 'प्रिंट करने योग्य रिपोर्ट बनाने के लिए कृपया कोई एक जांच या अभ्यास डेमो पूरा करें।',
    goToChecksBtn: 'स्वास्थ्य जांच पर जाएं',
  },
  modalities: {
    tremor: {
      simpleTitle: 'हाथ की स्थिरता जांच',
      shortName: 'हाथ की स्थिरता',
      everydayDesc: 'कैमरे के सामने 10 सेकंड तक एक हाथ को स्थिर रखें।',
      durationBadge: '10 सेकंड',
      setupBadges: [
        { label: 'दूरी', value: 'हाथ भर (40–60 सेमी)' },
        { label: 'समय', value: '10 सेकंड' },
        { label: 'रोशनी', value: 'सामने से साफ़ रोशनी' },
      ],
      steps: [
        'मेज़ पर हाथ टिकाए बिना आराम से सीधे बैठें।',
        'अपनी हथेली और पाँचों उंगलियाँ कैमरे की तरफ करके सीने की ऊँचाई पर रखें।',
        '10 सेकंड की गिनती पूरी होने तक हाथ को बिल्कुल स्थिर रखें।',
      ],
      avoidTip: 'कलाई को मेज़ पर न रखें और हाथ को बॉक्स से बाहर न हिलाएं।',
      startButton: '10 सेकंड हाथ जांच शुरू करें',
      runningButton: 'हाथ स्थिर रखें',
      completeTitle: 'हाथ की जांच पूरी हुई!',
      retestButton: 'दोबारा करें',
    },
    tapping: {
      simpleTitle: 'उंगली थपथपाने की गति जांच',
      shortName: 'उंगली टैपिंग',
      everydayDesc: '10 सेकंड तक अंगूठे और तर्जनी उंगली को पूरा खोलकर जल्दी-जल्दी मिलाएं।',
      durationBadge: '10 सेकंड',
      setupBadges: [
        { label: 'दूरी', value: 'कैमरे के पास (35–55 सेमी)' },
        { label: 'समय', value: '10 सेकंड' },
        { label: 'लक्ष्य', value: 'बड़ा और तेज़ टैप' },
      ],
      steps: [
        'हाथ को कैमरे के सामने इस तरह रखें कि अंगूठा और पास वाली उंगली साफ़ दिखें।',
        'अंगूठे और उंगली को पूरा खोलें और फिर दोनों के सिरे आपस में मिलाएं।',
        '10 सेकंड तक लगातार पूरा खोलकर तेज़ी से टैप करते रहें।',
      ],
      avoidTip: 'बहुत छोटे टैप न करें — हर बार उंगलियां पूरी तरह खोलें।',
      startButton: '10 सेकंड उंगली जांच शुरू करें',
      runningButton: 'पूरा खोलकर टैप करते रहें',
      completeTitle: 'उंगली टैप जांच पूरी हुई!',
      retestButton: 'दोबारा करें',
    },
    spiral: {
      simpleTitle: 'स्पाइरल आरेखण जांच',
      shortName: 'स्पाइरल बनाना',
      everydayDesc: 'बीच के बिंदु से शुरू करके बिंदुओं वाली लाइन पर बाहर की ओर घुमाव बनाएं।',
      durationBadge: '1 बार',
      setupBadges: [
        { label: 'तरीका', value: 'उंगली, पेन या माउस' },
        { label: 'शुरुआत', value: 'बीच का हरा बिंदु' },
        { label: 'प्रवाह', value: 'एक लगातार रेखा' },
      ],
      steps: [
        'अपनी उंगली या पॉइंटर को स्पाइरल के ठीक बीच वाले बिंदु पर रखें।',
        'बिना उठाए, धीरे-धीरे बिंदुओं वाली लाइन के ऊपर से बाहर तक रेखा खींचें।',
        'बाहरी सिरे तक पहुँचने पर छोड़ दें; दोबारा करने के लिए "साफ़ करें" दबाएं।',
      ],
      avoidTip: 'बीच में न रुकें और न ही बहुत तेज़ी से लाइन से बाहर जाएं।',
      startButton: 'स्पाइरल बनाने के लिए तैयार',
      runningButton: 'बाहर की तरफ लाइन खींचते रहें',
      completeTitle: 'स्पाइरल आरेखण पूरा हुआ!',
      retestButton: 'साफ़ करें व दोबारा बनाएं',
    },
    gait: {
      simpleTitle: 'चलने और संतुलन की जांच',
      shortName: 'चलने की जांच',
      everydayDesc: 'कैमरे के सामने सामान्य रूप से चलें ताकि पूरे शरीर की गति देखी जा सके।',
      durationBadge: '10–20 सेकंड',
      setupBadges: [
        { label: 'दूरी', value: '2–4 मीटर दूर' },
        { label: 'फ्रेम', value: 'सिर से पैर तक पूरा शरीर' },
        { label: 'समय', value: '10–20 सेकंड' },
      ],
      steps: [
        'कैमरे को 2 से 4 मीटर दूर स्थिर जगह पर रखें ताकि सिर से जूते तक पूरा शरीर दिखे।',
        'सीधे और खाली रास्ते पर अपनी सामान्य चाल से चलें, हाथ ढीले रखें।',
        'रिकॉर्ड किया गया वीडियो अपलोड करें, या "लाइव कैमरा" चुनें।',
      ],
      avoidTip: 'ध्यान रखें कि आपके पैर या हाथ कैमरे के फ्रेम से बाहर न कटें।',
      startButton: 'चलने की जांच शुरू करें',
      runningButton: 'चलने की जांच हो रही है',
      completeTitle: 'चलने की जांच पूरी हुई!',
      retestButton: 'दोबारा करें',
    },
    voice: {
      simpleTitle: 'आवाज़ की जांच',
      shortName: 'आवाज़ जांच',
      everydayDesc: 'शांत कमरे में 5 सेकंड तक एक जैसी "आआआ..." ध्वनि बोलें।',
      durationBadge: '5 सेकंड',
      setupBadges: [
        { label: 'दूरी', value: 'माइक से 20–30 सेमी' },
        { label: 'समय', value: '5 सेकंड' },
        { label: 'माहौल', value: 'शांत कमरा' },
      ],
      steps: [
        'माइक से लगभग एक बालिश्त दूरी पर शांत कमरे में सीधे बैठें।',
        'रिकॉर्ड बटन दबाने से पहले एक गहरी शांत सांस लें।',
        '5 सेकंड तक अपनी सामान्य आवाज़ में लगातार "आआआ..." बोलें।',
      ],
      avoidTip: 'चिल्लाएं नहीं और फुसफुसाएं नहीं; पंखे या टीवी की आवाज़ कम रखें।',
      startButton: '5 सेकंड आवाज़ जांच शुरू करें',
      runningButton: '"आआआ..." बोलते रहें',
      completeTitle: 'आवाज़ की जांच पूरी हुई!',
      retestButton: 'दोबारा रिकॉर्ड करें',
    },
  },
  voiceAssist: {
    barTitle: 'आवाज़ सहायता और हैंड्स-फ्री',
    toggleButton: 'आवाज़ गाइड',
    speakPage: 'सुनें',
    repeat: 'दोहराएं',
    pause: 'रुकें',
    resume: 'जारी रखें',
    stop: 'बंद करें',
    micCommandsOn: 'बोलकर कंट्रोल चालू',
    micCommandsOff: 'बोलकर कंट्रोल बंद',
    listeningLabel: 'सुन रहा है...',
    heardPrefix: 'सुना गया',
    autoReadOn: 'अपने आप पढ़ें: चालू',
    autoReadOff: 'अपने आप पढ़ें: बंद',
    voiceLabel: 'आवाज़',
    female: 'महिला',
    male: 'पुरुष',
    speedLabel: 'गति',
    slow: 'धीमी',
    normal: 'सामान्य',
    fast: 'तेज़',
    offlineReady: 'ऑफ़लाइन आवाज़ तैयार',
    browserLimited: 'ऑडियो संकेत मोड',
    hintsLabel: 'बोलें: "दोहराएं", "रुकें", "आगे", "शुरू", "पीछे", "होम", "मदद", या "बाहर"',
  },
};

const MR_TRANSLATIONS: AppTranslations = {
  appName: 'आरोग्य आणि हालचाल तपासणी',
  appTagline: 'हात, चित्र रेखाटन, चालणे आणि आवाजाची सोपी मार्गदर्शित तपासणी',
  disclaimer: 'फक्त सामान्य आरोग्य निरीक्षणासाठी — हे वैद्यकीय निदान (diagnosis) नाही. वैद्यकीय सल्ल्यासाठी डॉक्टरांना भेटा.',
  nav: {
    home: 'मुख्यपृष्ठ',
    checks: 'आरोग्य तपासण्या',
    progress: 'माझी प्रगती',
    report: 'अहवाल',
    about: 'आमच्याविषयी',
    help: 'मदत',
    back: 'मागे',
    exitCheck: 'चाचणीतून बाहेर पडा',
    bright: 'उजेड',
    dark: 'गडद',
    simpleView: 'सोपे दृश्य',
    researchView: 'संशोधन दृश्य',
    privacy: 'संमती व गोपनीयता',
    languageLabel: 'भाषा',
  },
  progress: {
    checkOfTotal: 'तपासणी {current} पैकी {total}',
    remainingCount: '{remaining} तपासण्या शिल्लक',
    completedOfTotal: '{done} / {total} पूर्ण',
    step1Of2: 'पायरी १ / २ • चाचणी कशी करावी',
    step2Of2: 'पायरी २ / २ • चाचणी सुरू करा',
    done: 'पूर्ण',
    skipped: 'वगळले',
    pending: 'बाकी आहे',
  },
  home: {
    welcomeTitle: 'नमस्कार! चला तुमची हालचाल आणि आवाज तपासूया',
    welcomeSubtitle: 'चित्रांच्या मदतीने ५ सोप्या तपासण्या पूर्ण करा. शांतपणे वेळ घ्या — तुम्ही कधीही थांबू किंवा बाहेर पडू शकता.',
    chooseLanguage: 'तुमची भाषा निवडा',
    startAllBtn: 'तपासणी सुरू करा',
    continueBtn: 'उर्वरित तपासण्या पुढे करा',
    viewProgressBtn: 'माझी प्रगती पहा',
    viewReportBtn: 'सारांश अहवाल पहा',
    sampleDemoBtn: 'सराव नमुना पहा',
    newSessionBtn: 'नवीन सत्र सुरू करा',
    howItWorksTitle: '३ सोप्या पायऱ्या',
    howItWorksSteps: [
      'प्रत्येक चाचणीपूर्वी चित्रातील सूचना पाहून काय करायचे ते समजून घ्या.',
      'मोठे बटण दाबा आणि छोटी कृती पूर्ण करा.',
      'शेवटी तुमचा सोपा सारांश आणि अहवाल पहा.',
    ],
    checksListTitle: '५ दैनंदिन तपासण्या',
    skipThisCheck: 'ही तपासणी वगळा',
    nextCheck: 'पुढील तपासणी',
  },
  actions: {
    proceedToCheck: 'समजले — चाचणी स्क्रीन उघडा',
    viewGuideAgain: 'चित्र मार्गदर्शक पहा',
    trySample: 'सराव उदाहरण पहा',
    confirmSkip: 'वगळा',
    cancel: 'रद्द करा',
    skipReasonPlaceholder: 'कारण लिहा (उदा. चालण्यासाठी जागा नाही)',
    close: 'बंद करा',
    tapHere: 'लवकर टॅप करा',
    clearCanvas: 'पुसून पुन्हा काढा',
    uploadVideo: 'चालण्याचा व्हिडिओ अपलोड करा',
    useCamera: 'लाइव्ह कॅमेरा वापरा',
    startWalkingCheck: 'चालण्याची चाचणी सुरू करा',
    recordVoice: '५ सेकंद आवाज चाचणी सुरू करा',
    recordingInProgress: 'ऐकत आहे — "आआआ" बोलत रहा',
    playReplay: 'चालवा',
    pauseReplay: 'थांबवा',
  },
  status: {
    cameraReady: 'कॅमेरा तयार आहे',
    handFound: 'हात दिसत आहे',
    showHand: 'कॅमेऱ्यासमोर हात धरा',
    loadingHelper: 'कॅमेरा तयार होत आहे...',
    cameraStandby: 'कॅमेरा अद्याप सुरू नाही',
    cameraStandbyDesc: 'ब्राउझरमध्ये कॅमेरा परवानगी द्या, किंवा खालील "सराव उदाहरण पहा" बटण दाबा.',
    scoreLabel: 'पॅटर्न गुण',
    confidenceLabel: 'स्पष्टता',
    needsAttention: 'छोट्या सूचना',
    consentNeeded: 'नवीन चाचण्या जतन करण्यापूर्वी कृपया गोपनीयता संमती निश्चित करा.',
    reviewConsent: 'संमती पहा',
  },
  help: {
    modalTitle: 'सोपी मदत व मार्गदर्शक',
    generalIntro: 'हे अ‍ॅप तुम्हाला ५ सोप्या तपासण्यांमध्ये टप्प्याटप्प्याने मदत करते: हाताची स्थिरता, बोट टॅपिंग, स्पायरल रेखाटन, चालणे आणि आवाज.',
    navigationTipsTitle: 'वापर कसा करावा',
    navigationTips: [
      'मुख्यपृष्ठ (Home): कधीही मुख्य स्वागत स्क्रीनवर परत जा.',
      'मागे (Back): एक पायरी मागे जा (उदा. चित्र मार्गदर्शकाकडे परत).',
      'चाचणीतून बाहेर पडा: सुरू असलेली चाचणी सुरक्षितपणे बंद करा.',
      'भाषा: वरच्या बटनावरून कधीही English, हिन्दी किंवा मराठी निवडा.',
    ],
    safetyNote: 'तुमची माहिती तुमच्या डिव्हाइसवरच सुरक्षित राहते. हे केवळ सामान्य माहितीसाठी आहे.',
    currentCheckHeading: 'सध्याच्या चाचणीसाठी सूचना',
  },
  dashboard: {
    noDataTitle: 'अद्याप कोणतीही चाचणी पूर्ण झालेली नाही',
    noDataDesc: 'येथे तुमचा सारांश पाहण्यासाठी ५ पैकी कोणतीही चाचणी पूर्ण करा किंवा सराव नमुना चालवा.',
    startFirstCheck: 'तपासण्यांवर जा',
    summaryTab: 'आजच्या ५ तपासण्या',
    historyTab: 'वेळेनुसार प्रगती',
    overallWellnessScore: 'एकूण पॅटर्न गुण',
    captureQuality: 'रेकॉर्डिंग स्पष्टता',
    checksSummaryTitle: 'तुमच्या चाचण्यांचे निकाल',
    friendlyAdviceTitle: 'चांगल्या नोंदीसाठी सोप्या टिप्स',
    friendlyAdviceText: 'चांगला प्रकाश, स्थिर कॅमेरा आणि शांत खोली स्पष्ट नोंदीसाठी मदत करतात. कोणताही वैद्यकीय प्रश्न असल्यास डॉक्टरांचा सल्ला घ्या.',
    needMoreForReportTitle: 'प्रथम किमान एक चाचणी पूर्ण करा',
    needMoreForReportDesc: 'प्रिंट करता येणारा अहवाल तयार करण्यासाठी किमान एक चाचणी किंवा सराव नमुना पूर्ण करा.',
    goToChecksBtn: 'तपासण्यांवर जा',
  },
  modalities: {
    tremor: {
      simpleTitle: 'हाताची स्थिरता तपासणी',
      shortName: 'हाताची स्थिरता',
      everydayDesc: 'कॅमेऱ्यासमोर १० सेकंद एक हात स्थिर धरून ठेवा.',
      durationBadge: '१० सेकंद',
      setupBadges: [
        { label: 'अंतर', value: 'हाताभर (४०–६० सेंमी)' },
        { label: 'वेळ', value: '१० सेकंद' },
        { label: 'प्रकाश', value: 'समोरून स्पष्ट उजेड' },
      ],
      steps: [
        'टेबलावर हात न टेकवता आरामशीर ताठ बसा.',
        'तुमचा तळहात आणि पाचही बोटे कॅमेऱ्याकडे करून छातीच्या उंचीवर स्थिर धरा.',
        '१० सेकंदाची वेळ संपेपर्यंत हात न हलवता स्थिर ठेवा.',
      ],
      avoidTip: 'मनगट टेबलावर टेकवू नका किंवा हात चौकटीबाहेर हलवू नका.',
      startButton: '१० सेकंद हात तपासणी सुरू करा',
      runningButton: 'हात स्थिर ठेवा',
      completeTitle: 'हाताची तपासणी पूर्ण झाली!',
      retestButton: 'पुन्हा करा',
    },
    tapping: {
      simpleTitle: 'बोट टॅपिंग गती तपासणी',
      shortName: 'बोट टॅपिंग',
      everydayDesc: '१० सेकंद अंगठा आणि शेजारचे बोट पूर्ण उघडून जलद एकत्र टॅप करा.',
      durationBadge: '१० सेकंद',
      setupBadges: [
        { label: 'अंतर', value: 'कॅमेऱ्याजवळ (३५–५५ सेंमी)' },
        { label: 'वेळ', value: '१० सेकंद' },
        { label: 'ध्येय', value: 'मोठे व जलद टॅप' },
      ],
      steps: [
        'कॅमेऱ्यासमोर हात बाजूने धरा जेणेकरून अंगठा आणि तर्जनी बोट स्पष्ट दिसतील.',
        'अंगठा आणि बोट शक्य तितके रुंद उघडा आणि नंतर टोके एकत्र जुळवा.',
        'पूर्ण १० सेकंद सतत उघडून वेगाने टॅप करत रहा.',
      ],
      avoidTip: 'लहान हालचाली टाळा — प्रत्येक टॅपला बोटे पूर्ण उघडा.',
      startButton: '१० सेकंद बोट तपासणी सुरू करा',
      runningButton: 'पूर्ण उघडून टॅप करत रहा',
      completeTitle: 'बोट टॅप तपासणी पूर्ण झाली!',
      retestButton: 'पुन्हा करा',
    },
    spiral: {
      simpleTitle: 'स्पायरल रेखाटन तपासणी',
      shortName: 'स्पायरल काढणे',
      everydayDesc: 'मधल्या ठिपक्यापासून सुरू करून ठिपक्यांच्या रेषेवरून बाहेरपर्यंत वळण काढा.',
      durationBadge: '१ रेखाटन',
      setupBadges: [
        { label: 'साधन', value: 'बोट, पेन किंवा माउस' },
        { label: 'सुरुवात', value: 'मधला हिरवा ठिपका' },
        { label: 'पद्धत', value: 'एक अखंड रेषा' },
      ],
      steps: [
        'तुमचे बोट किंवा पॉइंटर स्पायरलच्या मधल्या ठिपक्यावर ठेवा.',
        'हात न उचलता ठिपक्यांच्या रेषेवरून हळूवारपणे बाहेरच्या टोकापर्यंत रेषा ओढा.',
        'बाहेरचे टोक गाठल्यावर सोडा; पुन्हा करण्यासाठी "पुसून पुन्हा काढा" दाबा.',
      ],
      avoidTip: 'मध्येच हात उचलू नका किंवा रेषेबाहेर खूप वेगाने जाऊ नका.',
      startButton: 'स्पायरल काढण्यासाठी सज्ज',
      runningButton: 'बाहेरच्या बाजूने रेषा काढत रहा',
      completeTitle: 'स्पायरल रेखाटन पूर्ण झाले!',
      retestButton: 'पुसून पुन्हा काढा',
    },
    gait: {
      simpleTitle: 'चालणे आणि समतोल तपासणी',
      shortName: 'चालणे तपासणी',
      everydayDesc: 'कॅमेऱ्यासमोर नैसर्गिकपणे चाला जेणेकरून संपूर्ण शरीराची हालचाल मोजता येईल.',
      durationBadge: '१०–२० सेकंद',
      setupBadges: [
        { label: 'अंतर', value: '२–४ मीटर लांब' },
        { label: 'चौकट', value: 'डोक्यापासून पायांपर्यंत पूर्ण शरीर' },
        { label: 'वेळ', value: '१०–२० सेकंद' },
      ],
      steps: [
        'कॅमेरा २ ते ४ मीटर अंतरावर स्थिर ठेवा जेणेकरून डोक्यापासून बुटांपर्यंत पूर्ण शरीर दिसेल.',
        'सरळ मोकळ्या जागेत नेहमीच्या सहज गतीने चाला, हात मोकळे सोडा.',
        'रेकॉर्ड केलेला व्हिडिओ अपलोड करा, किंवा "लाइव्ह कॅमेरा" निवडा.',
      ],
      avoidTip: 'पाय किंवा हात कॅमेऱ्याच्या चौकटीबाहेर कापले जाणार नाहीत याची काळजी घ्या.',
      startButton: 'चालण्याची चाचणी सुरू करा',
      runningButton: 'चालण्याची तपासणी सुरू आहे',
      completeTitle: 'चालण्याची तपासणी पूर्ण झाली!',
      retestButton: 'पुन्हा करा',
    },
    voice: {
      simpleTitle: 'आवाजाची तपासणी',
      shortName: 'आवाज तपासणी',
      everydayDesc: 'शांत खोलीत ५ सेकंद एकसारखा "आआआ..." आवाज काढा.',
      durationBadge: '५ सेकंद',
      setupBadges: [
        { label: 'अंतर', value: 'माइकपासून २०–३० सेंमी' },
        { label: 'वेळ', value: '५ सेकंद' },
        { label: 'खोली', value: 'शांत जागा' },
      ],
      steps: [
        'माइकपासून साधारण एक वीत अंतरावर शांत खोलीत ताठ बसा.',
        'सुरू करण्यापूर्वी एक शांत दीर्घ श्वास घ्या.',
        '५ सेकंद तुमच्या नेहमीच्या आवाजात सलग "आआआ..." बोला.',
      ],
      avoidTip: 'ओरडू नका किंवा कुजबुजू नका; पंखा किंवा टीव्हीचा आवाज कमी ठेवा.',
      startButton: '५ सेकंद आवाज चाचणी सुरू करा',
      runningButton: '"आआआ..." बोलत रहा',
      completeTitle: 'आवाजाची तपासणी पूर्ण झाली!',
      retestButton: 'पुन्हा रेकॉर्ड करा',
    },
  },
  voiceAssist: {
    barTitle: 'आवाज मदत आणि हँड्स-फ्री',
    toggleButton: 'आवाज मदत',
    speakPage: 'ऐका',
    repeat: 'पुन्हा सांगा',
    pause: 'थांबा',
    resume: 'पुढे चालू',
    stop: 'बंद करा',
    micCommandsOn: 'बोलून नियंत्रण चालू',
    micCommandsOff: 'बोलून नियंत्रण बंद',
    listeningLabel: 'ऐकत आहे...',
    heardPrefix: 'ऐकले',
    autoReadOn: 'स्वयं वाचन: चालू',
    autoReadOff: 'स्वयं वाचन: बंद',
    voiceLabel: 'आवाज',
    female: 'स्त्री',
    male: 'पुरुष',
    speedLabel: 'वेग',
    slow: 'हळू',
    normal: 'सामान्य',
    fast: 'जलद',
    offlineReady: 'ऑफलाइन आवाज तयार',
    browserLimited: 'ऑडिओ इशारा मोड',
    hintsLabel: 'बोला: "पुन्हा सांगा", "थांबा", "पुढे", "सुरू", "मागे", "मुख्यपृष्ठ", "मदत", किंवा "बाहेर"',
  },
};

export const TRANSLATIONS: Record<LanguageCode, AppTranslations> = {
  en: EN_TRANSLATIONS,
  hi: HI_TRANSLATIONS,
  mr: MR_TRANSLATIONS,
};

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}
