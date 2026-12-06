/**
 * Multilingual Pre-Login & Accessibility Onboarding Copy (English, Hindi, Marathi)
 */
import type { LanguageCode } from './translations';

export interface AuthTranslations {
  pageTitle: string;
  pageSubtitle: string;
  tabCreate: string;
  tabSignIn: string;
  quickGuestBtn: string;
  stepOf4: string;
  step1Title: string;
  step2Title: string;
  step3Title: string;
  step4Title: string;
  optionalTag: string;
  nextStepBtn: string;
  backStepBtn: string;
  finishBtn: string;
  signInBtn: string;
  signOutBtn: string;
  personal: {
    fullNameLabel: string;
    fullNamePlaceholder: string;
    ageOrDobLabel: string;
    useAge: string;
    useDob: string;
    agePlaceholder: string;
    genderLabel: string;
    female: string;
    male: string;
    other: string;
    preferNotToSay: string;
    preferredLangLabel: string;
    contactLabel: string;
    contactPlaceholder: string;
  };
  account: {
    loginMethodLabel: string;
    passwordOption: string;
    otpOption: string;
    googleOption: string;
    continueWithGoogleBtn: string;
    orDivider: string;
    googleLinkedLabel: string;
    googleChangeBtn: string;
    googleModalTitle: string;
    googleModalSubtitle: string;
    googleSavedAccounts: string;
    googleNamePlaceholder: string;
    googleEmailPlaceholder: string;
    googleLocalNote: string;
    googleCancelBtn: string;
    passwordLabel: string;
    confirmPasswordLabel: string;
    sendOtpBtn: string;
    verifyOtpBtn: string;
    otpPlaceholder: string;
    otpSentBanner: string;
    otpVerifiedLabel: string;
    privacyCheckLabel: string;
    consentCheckLabel: string;
  };
  health: {
    diagnosedLabel: string;
    yes: string;
    no: string;
    preferNotToSay: string;
    notSure: string;
    movementLabel: string;
    movementOptions: {
      none: string;
      tremor: string;
      slowness: string;
      stiffness: string;
      balance: string;
      prefer_not_to_say: string;
    };
    priorAssessmentLabel: string;
    hearingLabel: string;
    hearingOptions: {
      no: string;
      mild: string;
      significant: string;
      prefer_not_to_say: string;
    };
  };
  accessibility: {
    textSizeLabel: string;
    textNormal: string;
    textLarge: string;
    textExtraLarge: string;
    voiceAssistLabel: string;
    on: string;
    off: string;
    voiceLangLabel: string;
    guidedModeLabel: string;
    guidedModeDesc: string;
  };
  errors: {
    fullName: string;
    age: string;
    dateOfBirth: string;
    contact: string;
    passwordLength: string;
    passwordMismatch: string;
    otpNotVerified: string;
    googleNotLinked: string;
    googleInvalidEmail: string;
    privacyRequired: string;
    consentRequired: string;
    invalidLogin: string;
    accountNotFound: string;
    invalidOtp: string;
  };
}

export const AUTH_TRANSLATIONS: Record<LanguageCode, AuthTranslations> = {
  en: {
    pageTitle: 'Welcome — Tell Us About Yourself Before You Begin',
    pageSubtitle: 'We use these 4 short steps to make text, language, and voice guidance comfortable for you.',
    tabCreate: 'New User Setup',
    tabSignIn: 'Already Registered? Sign In',
    quickGuestBtn: 'Skip Setup & Try Practice Mode',
    stepOf4: 'Step {step} of 4',
    step1Title: '1. Basic Personal Information',
    step2Title: '2. Account & Consent',
    step3Title: '3. Basic Health Background',
    step4Title: '4. Accessibility Preferences',
    optionalTag: 'Optional',
    nextStepBtn: 'Save & Continue',
    backStepBtn: 'Back',
    finishBtn: 'Finish Setup & Enter App',
    signInBtn: 'Sign In',
    signOutBtn: 'Switch User',
    personal: {
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'e.g., Asha Kulkarni',
      ageOrDobLabel: 'Age or Date of Birth',
      useAge: 'Enter Age',
      useDob: 'Date of Birth',
      agePlaceholder: 'Years (e.g., 62)',
      genderLabel: 'Gender',
      female: 'Female',
      male: 'Male',
      other: 'Other',
      preferNotToSay: 'Prefer not to say',
      preferredLangLabel: 'Preferred App Language',
      contactLabel: 'Mobile Number or Email Address',
      contactPlaceholder: 'e.g., 9876543210 or name@example.com',
    },
    account: {
      loginMethodLabel: 'Choose Login Method',
      passwordOption: 'Create Password',
      otpOption: 'Secure 6-Digit OTP',
      googleOption: 'Google Account',
      continueWithGoogleBtn: 'Continue with Google',
      orDivider: 'or continue with mobile / email',
      googleLinkedLabel: 'Google Account Linked',
      googleChangeBtn: 'Change Account',
      googleModalTitle: 'Sign in with Google',
      googleModalSubtitle: 'Choose your Google account or enter your Gmail address to continue.',
      googleSavedAccounts: 'Saved Google accounts on this device',
      googleNamePlaceholder: 'Google Display Name (e.g., Asha Kulkarni)',
      googleEmailPlaceholder: 'Google Email (e.g., asha@gmail.com)',
      googleLocalNote: 'Local device Google sign-in is active. To enable live Google OAuth popup, configure VITE_GOOGLE_CLIENT_ID.',
      googleCancelBtn: 'Cancel',
      passwordLabel: 'Password (at least 6 characters)',
      confirmPasswordLabel: 'Re-enter Password',
      sendOtpBtn: 'Send OTP Code',
      verifyOtpBtn: 'Verify Code',
      otpPlaceholder: 'Enter 6-digit OTP',
      otpSentBanner: 'Demo Verification Code (local offline OTP):',
      otpVerifiedLabel: 'OTP Verified',
      privacyCheckLabel: 'I confirm that I have read and agree to the Privacy Policy and Terms.',
      consentCheckLabel: 'I consent to creating my account and storing my assessment information on this device.',
    },
    health: {
      diagnosedLabel: 'Have you ever been diagnosed with Parkinson’s disease?',
      yes: 'Yes',
      no: 'No',
      preferNotToSay: 'Prefer not to say',
      notSure: 'Not sure',
      movementLabel: 'Are you currently experiencing any movement-related difficulties?',
      movementOptions: {
        none: 'None right now',
        tremor: 'Hand or arm shaking',
        slowness: 'Slower everyday movement',
        stiffness: 'Muscle stiffness',
        balance: 'Walking or balance difficulty',
        prefer_not_to_say: 'Prefer not to say',
      },
      priorAssessmentLabel: 'Have you previously undergone a Parkinson’s assessment?',
      hearingLabel: 'Do you have any difficulty hearing or understanding spoken instructions?',
      hearingOptions: {
        no: 'No difficulty',
        mild: 'Slight difficulty (prefer slower/clearer voice)',
        significant: 'Yes, prefer large visual text + slower speech',
        prefer_not_to_say: 'Prefer not to say',
      },
    },
    accessibility: {
      textSizeLabel: 'Preferred Text Size',
      textNormal: 'Normal',
      textLarge: 'Large',
      textExtraLarge: 'Extra Large',
      voiceAssistLabel: 'Spoken Voice Assistance',
      on: 'On',
      off: 'Off',
      voiceLangLabel: 'Preferred Voice Language',
      guidedModeLabel: 'Step-by-Step Guided Mode (Picture + Voice Help)',
      guidedModeDesc: 'When On, every check opens with its visual instruction screen before starting.',
    },
    errors: {
      fullName: 'Please enter your full name.',
      age: 'Please enter a valid age (10–120).',
      dateOfBirth: 'Please choose your date of birth.',
      contact: 'Please enter a valid mobile number (8–15 digits) or email address.',
      passwordLength: 'Password should be at least 6 characters long.',
      passwordMismatch: 'Passwords do not match.',
      otpNotVerified: 'Please generate and verify the 6-digit OTP code.',
      googleNotLinked: 'Please link your Google account to continue.',
      googleInvalidEmail: 'Please enter a valid Google email address.',
      privacyRequired: 'Please confirm the Privacy Policy and Terms to continue.',
      consentRequired: 'Please give consent to create your account and store necessary information.',
      invalidLogin: 'Mobile/email or password did not match.',
      accountNotFound: 'No local account found for this mobile number or email.',
      invalidOtp: 'Incorrect 6-digit OTP code.',
    },
  },
  hi: {
    pageTitle: 'स्वागत है — शुरू करने से पहले अपनी जानकारी भरें',
    pageSubtitle: 'इन 4 आसान चरणों से हम ऐप की भाषा, अक्षर का आकार और आवाज़ आपके अनुसार सेट करते हैं।',
    tabCreate: 'नया खाता बनाएं',
    tabSignIn: 'पहले से खाता है? लॉगिन करें',
    quickGuestBtn: 'सेटअप छोड़कर अभ्यास मोड देखें',
    stepOf4: 'चरण {step} / 4',
    step1Title: '1. सामान्य व्यक्तिगत जानकारी',
    step2Title: '2. खाता और सहमति',
    step3Title: '3. सामान्य स्वास्थ्य पृष्ठभूमि',
    step4Title: '4. सुविधा और आवाज़ सेटिंग्स',
    optionalTag: 'वैकल्पिक',
    nextStepBtn: 'सहेजें और आगे बढ़ें',
    backStepBtn: 'पीछे',
    finishBtn: 'सेटअप पूरा करें और ऐप खोलें',
    signInBtn: 'लॉगिन करें',
    signOutBtn: 'खाता बदलें',
    personal: {
      fullNameLabel: 'पूरा नाम',
      fullNamePlaceholder: 'जैसे: आशा कुलकर्णी',
      ageOrDobLabel: 'उम्र या जन्म तिथि',
      useAge: 'उम्र लिखें',
      useDob: 'जन्म तिथि चुनें',
      agePlaceholder: 'उम्र (जैसे: 62)',
      genderLabel: 'लिंग',
      female: 'महिला',
      male: 'पुरुष',
      other: 'अन्य',
      preferNotToSay: 'नहीं बताना चाहते',
      preferredLangLabel: 'पसंदीदा भाषा चुनें',
      contactLabel: 'मोबाइल नंबर या ईमेल पता',
      contactPlaceholder: 'जैसे: 9876543210 या name@example.com',
    },
    account: {
      loginMethodLabel: 'लॉगिन का तरीका चुनें',
      passwordOption: 'पासवर्ड बनाएं',
      otpOption: 'सुरक्षित 6-अंकीय OTP',
      googleOption: 'Google खाता',
      continueWithGoogleBtn: 'Google से जारी रखें',
      orDivider: 'या मोबाइल / ईमेल से जारी रखें',
      googleLinkedLabel: 'Google खाता जुड़ गया है',
      googleChangeBtn: 'खाता बदलें',
      googleModalTitle: 'Google से साइन इन करें',
      googleModalSubtitle: 'आगे बढ़ने के लिए अपना Google खाता चुनें या Gmail पता लिखें।',
      googleSavedAccounts: 'इस डिवाइस पर सहेजे गए Google खाते',
      googleNamePlaceholder: 'Google नाम (जैसे: आशा कुलकर्णी)',
      googleEmailPlaceholder: 'Google ईमेल (जैसे: asha@gmail.com)',
      googleLocalNote: 'ऑफ़लाइन/लोकल Google साइन-इन सक्रिय है। लाइव Google OAuth पॉपअप के लिए VITE_GOOGLE_CLIENT_ID जोड़ें।',
      googleCancelBtn: 'रद्द करें',
      passwordLabel: 'पासवर्ड (कम से कम 6 अक्षर)',
      confirmPasswordLabel: 'पासवर्ड दोबारा लिखें',
      sendOtpBtn: 'OTP कोड भेजें',
      verifyOtpBtn: 'कोड सत्यापित करें',
      otpPlaceholder: '6-अंकीय OTP लिखें',
      otpSentBanner: 'डेमो सत्यापन कोड (ऑफ़लाइन OTP):',
      otpVerifiedLabel: 'OTP सत्यापित हो गया',
      privacyCheckLabel: 'मैं गोपनीयता नीति और नियम व शर्तों की पुष्टि करता/करती हूँ।',
      consentCheckLabel: 'मैं खाता बनाने और आवश्यक जानकारी सहेजने की सहमति देता/देती हूँ।',
    },
    health: {
      diagnosedLabel: 'क्या आपको कभी पार्किंसंस रोग (Parkinson’s disease) का निदान हुआ है?',
      yes: 'हाँ',
      no: 'नहीं',
      preferNotToSay: 'नहीं बताना चाहते',
      notSure: 'पक्का नहीं',
      movementLabel: 'क्या आपको अभी चलने या हाथ-पैर हिलाने में कोई कठिनाई हो रही है?',
      movementOptions: {
        none: 'अभी कोई कठिनाई नहीं',
        tremor: 'हाथ या बांह कांपना',
        slowness: 'रोज़मर्रा के काम में धीमापन',
        stiffness: 'मांसपेशियों में अकड़न',
        balance: 'चलने या संतुलन में कठिनाई',
        prefer_not_to_say: 'नहीं बताना चाहते',
      },
      priorAssessmentLabel: 'क्या आपकी पहले कभी पार्किंसंस जांच हुई है?',
      hearingLabel: 'क्या आपको बोले गए निर्देश सुनने या समझने में कोई कठिनाई होती है?',
      hearingOptions: {
        no: 'कोई कठिनाई नहीं',
        mild: 'थोड़ी कठिनाई (धीमी और साफ़ आवाज़ पसंद है)',
        significant: 'हाँ, बड़े अक्षर और धीमी आवाज़ पसंद है',
        prefer_not_to_say: 'नहीं बताना चाहते',
      },
    },
    accessibility: {
      textSizeLabel: 'पसंदीदा अक्षर का आकार',
      textNormal: 'सामान्य',
      textLarge: 'बड़ा',
      textExtraLarge: 'बहुत बड़ा',
      voiceAssistLabel: 'बोलकर सहायता (Voice Assistance)',
      on: 'चालू',
      off: 'बंद',
      voiceLangLabel: 'आवाज़ की पसंदीदा भाषा',
      guidedModeLabel: 'कदम-दर-कदम गाइड मोड (तस्वीर व आवाज़ सहित)',
      guidedModeDesc: 'चालू रहने पर हर जांच से पहले तस्वीर के साथ निर्देश स्क्रीन खुलेगी।',
    },
    errors: {
      fullName: 'कृपया अपना पूरा नाम लिखें।',
      age: 'कृपया सही उम्र (10–120) लिखें।',
      dateOfBirth: 'कृपया अपनी जन्म तिथि चुनें।',
      contact: 'कृपया सही मोबाइल नंबर या ईमेल लिखें।',
      passwordLength: 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।',
      passwordMismatch: 'दोनों पासवर्ड एक जैसे नहीं हैं।',
      otpNotVerified: 'कृपया 6-अंकीय OTP कोड भेजकर सत्यापित करें।',
      googleNotLinked: 'कृपया जारी रखने के लिए अपना Google खाता जोड़ें।',
      googleInvalidEmail: 'कृपया सही Google ईमेल पता लिखें।',
      privacyRequired: 'कृपया गोपनीयता नीति और शर्तों की पुष्टि करें।',
      consentRequired: 'कृपया खाता बनाने और डेटा सहेजने की सहमति दें।',
      invalidLogin: 'मोबाइल/ईमेल या पासवर्ड गलत है।',
      accountNotFound: 'इस मोबाइल या ईमेल से कोई खाता नहीं मिला।',
      invalidOtp: 'गलत OTP कोड। कृपया दोबारा जांचें।',
    },
  },
  mr: {
    pageTitle: 'स्वागत आहे — सुरू करण्यापूर्वी तुमची माहिती भरा',
    pageSubtitle: 'या ४ सोप्या पायऱ्यांमुळे आम्ही भाषा, अक्षरांचा आकार आणि आवाज तुमच्या सोयीनुसार सेट करतो.',
    tabCreate: 'नवीन खाते तयार करा',
    tabSignIn: 'आधीच खाते आहे? लॉगिन करा',
    quickGuestBtn: 'सेटअप वगळून सराव मोड पहा',
    stepOf4: 'पायरी {step} / ४',
    step1Title: '१. मूलभूत वैयक्तिक माहिती',
    step2Title: '२. खाते आणि संमती',
    step3Title: '३. सामान्य आरोग्य पार्श्वभूमी',
    step4Title: '४. सोय आणि आवाज सेटिंग्ज',
    optionalTag: 'ऐच्छिक',
    nextStepBtn: 'जतन करा व पुढे जा',
    backStepBtn: 'मागे',
    finishBtn: 'सेटअप पूर्ण करा व अ‍ॅप उघडा',
    signInBtn: 'लॉगिन करा',
    signOutBtn: 'खाते बदला',
    personal: {
      fullNameLabel: 'पूर्ण नाव',
      fullNamePlaceholder: 'उदा. आशा कुलकर्णी',
      ageOrDobLabel: 'वय किंवा जन्मतारीख',
      useAge: 'वय लिहा',
      useDob: 'जन्मतारीख निवडा',
      agePlaceholder: 'वर्षे (उदा. ६२)',
      genderLabel: 'लिंग',
      female: 'स्त्री',
      male: 'पुरुष',
      other: 'इतर',
      preferNotToSay: 'सांगायचे नाही',
      preferredLangLabel: 'आवडती भाषा निवडा',
      contactLabel: 'मोबाइल नंबर किंवा ईमेल पत्ता',
      contactPlaceholder: 'उदा. 9876543210 किंवा name@example.com',
    },
    account: {
      loginMethodLabel: 'लॉगिन पद्धत निवडा',
      passwordOption: 'पासवर्ड तयार करा',
      otpOption: 'सुरक्षित ६-अंकी OTP',
      googleOption: 'Google खाते',
      continueWithGoogleBtn: 'Google सह सुरू ठेवा',
      orDivider: 'किंवा मोबाइल / ईमेल वापरा',
      googleLinkedLabel: 'Google खाते जोडले गेले',
      googleChangeBtn: 'खाते बदला',
      googleModalTitle: 'Google सह साइन इन करा',
      googleModalSubtitle: 'पुढे जाण्यासाठी तुमचे Google खाते निवडा किंवा Gmail पत्ता लिहा.',
      googleSavedAccounts: 'या डिव्हाइसवर जतन केलेली Google खाती',
      googleNamePlaceholder: 'Google नाव (उदा. आशा कुलकर्णी)',
      googleEmailPlaceholder: 'Google ईमेल (उदा. asha@gmail.com)',
      googleLocalNote: 'लोकल डिव्हाइस Google साइन-इन सुरू आहे. थेट Google OAuth साठी VITE_GOOGLE_CLIENT_ID जोडा.',
      googleCancelBtn: 'रद्द करा',
      passwordLabel: 'पासवर्ड (किमान ६ अक्षरे)',
      confirmPasswordLabel: 'पासवर्ड पुन्हा लिहा',
      sendOtpBtn: 'OTP कोड पाठवा',
      verifyOtpBtn: 'कोड तपासा',
      otpPlaceholder: '६-अंकी OTP लिहा',
      otpSentBanner: 'डेमो पडताळणी कोड (ऑफलाइन OTP):',
      otpVerifiedLabel: 'OTP पडताळणी झाली',
      privacyCheckLabel: 'मी गोपनीयता धोरण आणि अटी व शर्ती मान्य करतो/करते.',
      consentCheckLabel: 'माझे खाते तयार करण्यासाठी आणि आवश्यक माहिती जतन करण्यासाठी माझी संमती आहे.',
    },
    health: {
      diagnosedLabel: 'तुम्हाला कधी पार्किन्सन्स आजाराचे (Parkinson’s disease) निदान झाले आहे का?',
      yes: 'होय',
      no: 'नाही',
      preferNotToSay: 'सांगायचे नाही',
      notSure: 'खात्री नाही',
      movementLabel: 'सध्या तुम्हाला हालचालीशी संबंधित कोणतीही अडचण जाणवत आहे का?',
      movementOptions: {
        none: 'सध्या कोणतीही अडचण नाही',
        tremor: 'हात किंवा दंड थरथरणे',
        slowness: 'दैनंदिन हालचालीत मंदपणा',
        stiffness: 'स्नायूंमध्ये ताठरपणा',
        balance: 'चालणे किंवा तोल सावरण्यात अडचण',
        prefer_not_to_say: 'सांगायचे नाही',
      },
      priorAssessmentLabel: 'तुम्ही यापूर्वी कधी पार्किन्सन्सची तपासणी केली आहे का?',
      hearingLabel: 'तुम्हाला बोलून सांगितलेल्या सूचना ऐकण्यात किंवा समजण्यात अडचण येते का?',
      hearingOptions: {
        no: 'कोणतीही अडचण नाही',
        mild: 'थोडी अडचण (हळू व स्पष्ट आवाज पसंत आहे)',
        significant: 'होय, मोठे अक्षर आणि हळू आवाज पसंत आहे',
        prefer_not_to_say: 'सांगायचे नाही',
      },
    },
    accessibility: {
      textSizeLabel: 'आवडता अक्षरांचा आकार',
      textNormal: 'सामान्य',
      textLarge: 'मोठा',
      textExtraLarge: 'अतिशय मोठा',
      voiceAssistLabel: 'बोलून मदत (Voice Assistance)',
      on: 'सुरू',
      off: 'बंद',
      voiceLangLabel: 'आवाजाची आवडती भाषा',
      guidedModeLabel: 'पायरी-पायरीने मार्गदर्शक मोड (चित्र व आवाज)',
      guidedModeDesc: 'सुरू असल्यास प्रत्येक चाचणीपूर्वी चित्रासह सूचना स्क्रीन दिसेल.',
    },
    errors: {
      fullName: 'कृपया तुमचे पूर्ण नाव लिहा.',
      age: 'कृपया योग्य वय (१०–१२०) लिहा.',
      dateOfBirth: 'कृपया जन्मतारीख निवडा.',
      contact: 'कृपया योग्य मोबाइल नंबर किंवा ईमेल पत्ता लिहा.',
      passwordLength: 'पासवर्ड किमान ६ अक्षरांचा असावा.',
      passwordMismatch: 'दोन्ही पासवर्ड जुळत नाहीत.',
      otpNotVerified: 'कृपया ६-अंकी OTP कोड पाठवून पडताळणी करा.',
      googleNotLinked: 'कृपया पुढे जाण्यासाठी तुमचे Google खाते जोडा.',
      googleInvalidEmail: 'कृपया वैध Google ईमेल पत्ता लिहा.',
      privacyRequired: 'कृपया गोपनीयता धोरण आणि अटी मान्य करा.',
      consentRequired: 'कृपया खाते तयार करण्यासाठी आणि माहिती जतन करण्यासाठी संमती द्या.',
      invalidLogin: 'मोबाइल/ईमेल किंवा पासवर्ड चुकीचा आहे.',
      accountNotFound: 'या मोबाइल नंबर किंवा ईमेलचे खाते सापडले नाही.',
      invalidOtp: 'चुकीचा OTP कोड. कृपया पुन्हा तपासा.',
    },
  },
};
