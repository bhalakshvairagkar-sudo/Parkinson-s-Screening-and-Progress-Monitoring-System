/**
 * Anatomical 3D Brain Regions, Simple Plain-Language Explanations (EN/HI/MR),
 * Neural Pathway Coordinates, and Assessment Check Mappings.
 */

import type { CheckModality, LanguageCode } from '../i18n/translations';

export type BrainRegionId =
  | 'basal_ganglia'
  | 'motor_cortex'
  | 'cerebellum'
  | 'frontal_lobe'
  | 'speech_cortex'
  | 'brainstem';

export interface BrainRegionCopy {
  name: string;
  shortLabel: string;
  functionTitle: string;
  simpleExplanation: string;
  parkinsonsConnection: string;
  relatedCheckHint: string;
}

export interface BrainRegionSpec {
  id: BrainRegionId;
  color: string;
  emissive: string;
  /** Position in normalized brain model space (Y-up, front = +Z, right = +X) */
  position: [number, number, number];
  /** Offset for floating label pin */
  labelOffset: [number, number, number];
  /** Primary screening check linked to this region */
  primaryModality: CheckModality;
  /** Copy in EN, HI, MR */
  copy: Record<LanguageCode, BrainRegionCopy>;
}

export interface NeuralPathwaySpec {
  id: string;
  from: BrainRegionId;
  to: BrainRegionId;
  color: string;
  controlPoint: [number, number, number];
}

export interface BrainExplorerUiCopy {
  homeBadge: string;
  homeTitle: string;
  homeSubtitle: string;
  homeMobileNote: string;
  homeExploreBtn: string;
  assessmentTabLabel: string;
  explorerTitle: string;
  explorerSubtitle: string;
  controlsHint: string;
  zoomIn: string;
  zoomOut: string;
  resetView: string;
  toggleLabels: string;
  pausePulse: string;
  playPulse: string;
  whatItDoes: string;
  whyWeCheckIt: string;
  tryRelatedCheck: string;
  seeIn3DBtn: string;
  selectRegionPrompt: string;
  webglFallbackNote: string;
}

export const BRAIN_EXPLORER_UI: Record<LanguageCode, BrainExplorerUiCopy> = {
  en: {
    homeBadge: '3D Neural View',
    homeTitle: 'Interactive Brain & Motor Pathways',
    homeSubtitle: 'Silent looping neural visualization showing brain regions involved in movement, balance, and speech.',
    homeMobileNote: 'Optimized mobile preview — tap below to explore regions in 3D.',
    homeExploreBtn: 'Explore 3D Brain',
    assessmentTabLabel: '3D Brain Map',
    explorerTitle: 'Interactive 3D Brain Explorer',
    explorerSubtitle: 'Drag to rotate, pinch or scroll to zoom, and tap any glowing region to see how it guides your movements.',
    controlsHint: 'Drag to rotate • Scroll or pinch to zoom • Tap a region',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    resetView: 'Reset view',
    toggleLabels: 'Labels',
    pausePulse: 'Pause pulses',
    playPulse: 'Resume pulses',
    whatItDoes: 'What this part does',
    whyWeCheckIt: 'How our check relates',
    tryRelatedCheck: 'Open related check',
    seeIn3DBtn: 'View region in 3D',
    selectRegionPrompt: 'Select a brain region',
    webglFallbackNote: 'Showing lightweight anatomical map for this device.',
  },
  hi: {
    homeBadge: '3D मस्तिष्क दृश्य',
    homeTitle: 'मस्तिष्क और तंत्रिका पथ',
    homeSubtitle: 'हाथ की गति, संतुलन और आवाज़ को नियंत्रित करने वाले मस्तिष्क के हिस्सों का शांत 3D एनिमेशन।',
    homeMobileNote: 'मोबाइल-अनुकूल दृश्य — 3D में मस्तिष्क के हिस्से देखने के लिए नीचे टैप करें।',
    homeExploreBtn: '3D मस्तिष्क देखें',
    assessmentTabLabel: '3D मस्तिष्क नक्शा',
    explorerTitle: 'इंटरैक्टिव 3D मस्तिष्क एक्सप्लोरर',
    explorerSubtitle: 'घुमाने के लिए खींचें, ज़ूम करने के लिए पिंच या स्क्रॉल करें, और किसी भी चमकते हिस्से पर टैप करें।',
    controlsHint: 'घुमाने के लिए खींचें • ज़ूम करें • हिस्से पर टैप करें',
    zoomIn: 'ज़ूम इन',
    zoomOut: 'ज़ूम आउट',
    resetView: 'रीसेट दृश्य',
    toggleLabels: 'लेबल',
    pausePulse: 'रोकें',
    playPulse: 'चलाएं',
    whatItDoes: 'यह हिस्सा क्या करता है',
    whyWeCheckIt: 'यह जांच से कैसे जुड़ा है',
    tryRelatedCheck: 'संबंधित जांच खोलें',
    seeIn3DBtn: '3D में हिस्सा देखें',
    selectRegionPrompt: 'मस्तिष्क का हिस्सा चुनें',
    webglFallbackNote: 'इस डिवाइस के लिए हल्का एनाटॉमिकल मानचित्र दिखाया जा रहा है।',
  },
  mr: {
    homeBadge: '3D मेंदू दृश्य',
    homeTitle: 'मेंदू आणि मज्जासंस्था मार्ग',
    homeSubtitle: 'हालचाल, तोल आणि आवाज नियंत्रित करणाऱ्या मेंदूच्या भागांचे शांत 3D अॅनिमेशन.',
    homeMobileNote: 'मोबाइल-अनुकूल दृश्य — 3D मध्ये मेंदूचे भाग पाहण्यासाठी खाली टॅप करा.',
    homeExploreBtn: '3D मेंदू पहा',
    assessmentTabLabel: '3D मेंदू नकाशा',
    explorerTitle: 'इंटरअॅक्टिव्ह 3D मेंदू एक्सप्लोरर',
    explorerSubtitle: 'फिरवण्यासाठी ड्रॅग करा, झूम करण्यासाठी पिंच किंवा स्क्रोल करा आणि कोणत्याही चमकणाऱ्या भागावर टॅप करा.',
    controlsHint: 'फिरवण्यासाठी ड्रॅग करा • झूम करा • भागावर टॅप करा',
    zoomIn: 'मोठे करा',
    zoomOut: 'लहान करा',
    resetView: 'मूळ दृश्य',
    toggleLabels: 'नावे',
    pausePulse: 'थांबवा',
    playPulse: 'सुरू करा',
    whatItDoes: 'हा भाग काय करतो',
    whyWeCheckIt: 'तपासणीशी संबंध',
    tryRelatedCheck: 'संबंधित तपासणी उघडा',
    seeIn3DBtn: '3D मध्ये भाग पहा',
    selectRegionPrompt: 'मेंदूचा भाग निवडा',
    webglFallbackNote: 'या उपकरणासाठी हलका नकाशा दाखवला जात आहे.',
  },
};

export const BRAIN_REGIONS: ReadonlyArray<BrainRegionSpec> = [
  {
    id: 'basal_ganglia',
    color: '#22d3ee',
    emissive: '#06b6d4',
    position: [0.0, 0.08, 0.08],
    labelOffset: [0.58, 0.34, 0.25],
    primaryModality: 'tremor',
    copy: {
      en: {
        name: 'Basal Ganglia & Substantia Nigra',
        shortLabel: 'Basal Ganglia',
        functionTitle: 'Smooth Movement & Tremor Control',
        simpleExplanation:
          'Deep inside the brain, these paired clusters release dopamine to keep hand and finger movements smooth, automatic, and steady.',
        parkinsonsConnection:
          'When dopamine signals weaken here, resting hand tremor or stiffness can appear.',
        relatedCheckHint: 'Checked via Hand Tremor & Finger Tapping',
      },
      hi: {
        name: 'बेसल गैंग्लिया और सब्सटैंशिया नाइग्रा',
        shortLabel: 'बेसल गैंग्लिया',
        functionTitle: 'सहज गति और कंपन नियंत्रण',
        simpleExplanation:
          'मस्तिष्क के भीतर यह हिस्सा डोपामाइन रसायन बनाता है, जिससे हाथ और उंगलियों की गति सहज और स्थिर रहती है।',
        parkinsonsConnection:
          'यहाँ संकेत कमजोर होने पर हाथ में हल्का कंपन या अकड़न दिखाई दे सकती है।',
        relatedCheckHint: 'हाथ कंपन और उंगली टैपिंग से जांचा जाता है',
      },
      mr: {
        name: 'बेसल गँगलिया आणि सबस्टँशिया नायग्रा',
        shortLabel: 'बेसल गँगलिया',
        functionTitle: 'सहज हालचाल आणि थरथर नियंत्रण',
        simpleExplanation:
          'मेंदूच्या आत असलेला हा भाग डोपामाइन तयार करतो, ज्यामुळे हात आणि बोटांच्या हालचाली सुरळीत आणि स्थिर राहतात.',
        parkinsonsConnection:
          'येथील संदेश कमी झाल्यास हाताला थरथर किंवा कडकपणा जाणवू शकतो.',
        relatedCheckHint: 'हात थरथर आणि बोट टॅपिंग तपासणीशी संबंधित',
      },
    },
  },
  {
    id: 'motor_cortex',
    color: '#38bdf8',
    emissive: '#0284c7',
    position: [-0.46, 0.72, 0.14],
    labelOffset: [-0.88, 0.96, 0.22],
    primaryModality: 'tapping',
    copy: {
      en: {
        name: 'Primary Motor Cortex',
        shortLabel: 'Motor Cortex',
        functionTitle: 'Voluntary Finger & Hand Control',
        simpleExplanation:
          'Runs like a headband across the top of the brain, sending precise timing and speed signals down to your fingers, wrist, and arms.',
        parkinsonsConnection:
          'Helps us see whether repetitive finger taps stay wide and rhythmic or slow down over time.',
        relatedCheckHint: 'Checked via Finger Tapping & Spiral Drawing',
      },
      hi: {
        name: 'प्राइमरी मोटर कॉर्टेक्स',
        shortLabel: 'मोटर कॉर्टेक्स',
        functionTitle: 'उंगली और हाथ की सटीक गति',
        simpleExplanation:
          'मस्तिष्क के ऊपरी हिस्से में स्थित यह पट्टी उंगलियों और हाथों की तेज, सटीक गति के लिए संकेत भेजती है।',
        parkinsonsConnection:
          'इससे पता चलता है कि लगातार उंगली टैप करने की गति एक जैसी बनी रहती है या धीमी होती है।',
        relatedCheckHint: 'उंगली टैपिंग और स्पाइरल से जांचा जाता है',
      },
      mr: {
        name: 'प्रायमरी मोटर कॉर्टेक्स',
        shortLabel: 'मोटर कॉर्टेक्स',
        functionTitle: 'बोटे आणि हातांचे अचूक नियंत्रण',
        simpleExplanation:
          'मेंदूच्या वरच्या भागात असलेला हा पट्टा बोटे आणि हातांना वेग व अचूक हालचालींचे संकेत पाठवतो.',
        parkinsonsConnection:
          'सलग बोट टॅप करताना वेग सारखा राहतो की कमी होतो हे समजते.',
        relatedCheckHint: 'बोट टॅपिंग आणि स्पायरल तपासणीशी संबंधित',
      },
    },
  },
  {
    id: 'cerebellum',
    color: '#34d399',
    emissive: '#059669',
    position: [0.0, -0.42, -0.78],
    labelOffset: [0.05, -0.52, -0.96],
    primaryModality: 'gait',
    copy: {
      en: {
        name: 'Cerebellum',
        shortLabel: 'Cerebellum',
        functionTitle: 'Balance, Rhythm & Coordination',
        simpleExplanation:
          'Tucked at the back base of the brain, the cerebellum fine-tunes balance, walking stride rhythm, and smooth curved drawing.',
        parkinsonsConnection:
          'Tracks step symmetry, arm swing timing, and steady spiral control without jagged drift.',
        relatedCheckHint: 'Checked via Walking & Spiral Drawing',
      },
      hi: {
        name: 'सेरिबैलम (अनुमस्तिष्क)',
        shortLabel: 'सेरिबैलम',
        functionTitle: 'संतुलन, लय और तालमेल',
        simpleExplanation:
          'मस्तिष्क के पिछले निचले हिस्से में स्थित यह भाग चलने के संतुलन, कदमों की लय और हाथ के तालमेल को संभालता है।',
        parkinsonsConnection:
          'यह चलने में संतुलन, कदमों की समानता और स्पाइरल बनाने की स्थिरता दिखाता है।',
        relatedCheckHint: 'चलने की जांच और स्पाइरल से जांचा जाता है',
      },
      mr: {
        name: 'सेरेबेलम (लहान मेंदू)',
        shortLabel: 'सेरेबेलम',
        functionTitle: 'तोल, लय आणि समन्वय',
        simpleExplanation:
          'मेंदूच्या मागील खालच्या भागात असलेला हा भाग चालताना तोल सांभाळणे आणि हाताच्या अचूक रेषा काढणे नियंत्रित करतो.',
        parkinsonsConnection:
          'पावलांची लय, शरीराचा तोल आणि स्पायरल रेखांकनाची स्थिरता यावरून दिसते.',
        relatedCheckHint: 'चालण्याची तपासणी आणि स्पायरलशी संबंधित',
      },
    },
  },
  {
    id: 'frontal_lobe',
    color: '#60a5fa',
    emissive: '#2563eb',
    position: [0.38, 0.28, 0.84],
    labelOffset: [0.76, 0.42, 0.96],
    primaryModality: 'spiral',
    copy: {
      en: {
        name: 'Prefrontal & Premotor Cortex',
        shortLabel: 'Frontal Lobe',
        functionTitle: 'Action Planning & Focus',
        simpleExplanation:
          'Located behind the forehead, it plans multi-step hand movements, starts walking cleanly, and keeps attention steady during tasks.',
        parkinsonsConnection:
          'Guides movement initiation and smooth visual-motor planning while tracing spirals.',
        relatedCheckHint: 'Checked via Spiral Drawing & Gait Initiation',
      },
      hi: {
        name: 'फ्रंटल लोब (अग्र मस्तिष्क)',
        shortLabel: 'फ्रंटल लोब',
        functionTitle: 'गति की योजना और ध्यान',
        simpleExplanation:
          'माथे के ठीक पीछे स्थित यह हिस्सा किसी भी गति को शुरू करने, योजना बनाने और ध्यान केंद्रित रखने में मदद करता है।',
        parkinsonsConnection:
          'स्पाइरल बनाते समय हाथ और आँखों के तालमेल तथा चाल शुरू करने में सहायक है।',
        relatedCheckHint: 'स्पाइरल और चलने की शुरुआत से जुड़ा है',
      },
      mr: {
        name: 'फ्रंटल लोब (पुढील मेंदू)',
        shortLabel: 'फ्रंटल लोब',
        functionTitle: 'हालचालीचे नियोजन आणि एकाग्रता',
        simpleExplanation:
          'कपाळाच्या मागे असलेला हा भाग हालचाल सुरू करणे, क्रम ठरवणे आणि कामावर लक्ष केंद्रित ठेवणे हे कार्य करतो.',
        parkinsonsConnection:
          'स्पायरल काढताना डोळे आणि हात यांचा समन्वय साधण्यास मदत करतो.',
        relatedCheckHint: 'स्पायरल आणि चालण्याच्या सुरुवातीशी संबंधित',
      },
    },
  },
  {
    id: 'speech_cortex',
    color: '#2dd4bf',
    emissive: '#0d9488',
    position: [0.68, -0.05, 0.24],
    labelOffset: [0.98, 0.02, 0.34],
    primaryModality: 'voice',
    copy: {
      en: {
        name: 'Speech & Vocal Motor Network',
        shortLabel: 'Speech Cortex',
        functionTitle: 'Voice Clarity, Pitch & Loudness',
        simpleExplanation:
          'Coordinates breathing muscles, vocal cords, and lips so spoken sounds stay clear, steady in volume, and smooth in tone.',
        parkinsonsConnection:
          'Early vocal changes such as softer voice or pitch micro-flutter show up in a sustained vowel sound.',
        relatedCheckHint: 'Checked via 5-Second Sustained Voice Check',
      },
      hi: {
        name: 'वाक् और स्वर तंत्रिका नेटवर्क',
        shortLabel: 'वाक् केंद्र',
        functionTitle: 'आवाज़ की स्पष्टता और स्थिरता',
        simpleExplanation:
          'सांस, गले की नसों और होठों के तालमेल से आवाज़ को साफ, स्थिर और सही ऊँचाई पर बनाए रखता है।',
        parkinsonsConnection:
          'आवाज़ का धीमा पड़ना या हल्की कंपन "आ..." ध्वनि की जांच में पकड़ा जा सकता है।',
        relatedCheckHint: '5-सेकंड आवाज़ जांच से जांचा जाता है',
      },
      mr: {
        name: 'वाणी आणि स्वर मज्जा नेटवर्क',
        shortLabel: 'वाणी केंद्र',
        functionTitle: 'आवाजाची स्पष्टता आणि स्थिरता',
        simpleExplanation:
          'श्वास आणि स्वरयंत्राचे समन्वय साधून आवाज स्पष्ट, ठाम आणि स्थिर ठेवण्याचे काम करते.',
        parkinsonsConnection:
          'आवाज हळू होणे किंवा स्वरातील सूक्ष्म थरथर 5-सेकंदांच्या आवाज तपासणीत दिसून येते.',
        relatedCheckHint: '5-सेकंदांच्या आवाज तपासणीशी संबंधित',
      },
    },
  },
  {
    id: 'brainstem',
    color: '#a78bfa',
    emissive: '#7c3aed',
    position: [0.0, -0.68, -0.18],
    labelOffset: [-0.62, -0.78, -0.18],
    primaryModality: 'voice',
    copy: {
      en: {
        name: 'Brainstem & Pons Relay',
        shortLabel: 'Brainstem',
        functionTitle: 'Signal Bridge for Posture & Voice',
        simpleExplanation:
          'Connects upper brain centers to the spinal cord and facial/throat nerves for automatic posture, breathing, and swallowing rhythm.',
        parkinsonsConnection:
          'Carries motor and vocal commands continuously during standing, walking, and phonation.',
        relatedCheckHint: 'Supports Voice & Walking checks',
      },
      hi: {
        name: 'ब्रेनस्टेम (मस्तिष्क स्तंभ)',
        shortLabel: 'ब्रेनस्टेम',
        functionTitle: 'शरीर की मुद्रा और आवाज़ का पुल',
        simpleExplanation:
          'मस्तिष्क को रीढ़ की हड्डी और गले की नसों से जोड़ता है, जिससे मुद्रा, सांस और बोलने का तालमेल चलता है।',
        parkinsonsConnection:
          'चलने के दौरान संतुलन और बोलते समय गले के संकेतों को आगे बढ़ाता है।',
        relatedCheckHint: 'आवाज़ और चलने की जांच से जुड़ा है',
      },
      mr: {
        name: 'ब्रेनस्टेम (मेंदूचा देठ)',
        shortLabel: 'ब्रेनस्टेम',
        functionTitle: 'शरीर स्थिती आणि आवाजाचा दुवा',
        simpleExplanation:
          'वरच्या मेंदूला पाठीचा कणा आणि घशातील नसांशी जोडतो, ज्यामुळे श्वास, तोल आणि आवाज नियंत्रित राहतात.',
        parkinsonsConnection:
          'चालणे आणि बोलणे या दोन्हींसाठी मज्जासंकेत वाहून नेतो.',
        relatedCheckHint: 'आवाज आणि चालण्याच्या तपासणीस आधार देतो',
      },
    },
  },
];

export const NEURAL_PATHWAYS: ReadonlyArray<NeuralPathwaySpec> = [
  {
    id: 'nigrostriatal',
    from: 'brainstem',
    to: 'basal_ganglia',
    color: '#22d3ee',
    controlPoint: [0.08, -0.25, 0.02],
  },
  {
    id: 'thalamocortical',
    from: 'basal_ganglia',
    to: 'motor_cortex',
    color: '#38bdf8',
    controlPoint: [-0.28, 0.48, 0.16],
  },
  {
    id: 'premotor_loop',
    from: 'frontal_lobe',
    to: 'motor_cortex',
    color: '#60a5fa',
    controlPoint: [0.05, 0.65, 0.56],
  },
  {
    id: 'cerebellar_motor',
    from: 'cerebellum',
    to: 'basal_ganglia',
    color: '#34d399',
    controlPoint: [-0.18, -0.15, -0.45],
  },
  {
    id: 'speech_tract',
    from: 'speech_cortex',
    to: 'brainstem',
    color: '#2dd4bf',
    controlPoint: [0.46, -0.34, 0.04],
  },
  {
    id: 'cortico_frontal',
    from: 'basal_ganglia',
    to: 'frontal_lobe',
    color: '#22d3ee',
    controlPoint: [0.22, 0.25, 0.5],
  },
];

const MODALITY_TO_REGION: Record<CheckModality, BrainRegionId> = {
  tremor: 'basal_ganglia',
  tapping: 'motor_cortex',
  spiral: 'frontal_lobe',
  gait: 'cerebellum',
  voice: 'speech_cortex',
};

export function getBrainRegionById(id: BrainRegionId): BrainRegionSpec {
  return BRAIN_REGIONS.find((region) => region.id === id) ?? BRAIN_REGIONS[0];
}

export function getPrimaryRegionForModality(modality: CheckModality): BrainRegionSpec {
  const id = MODALITY_TO_REGION[modality] ?? 'basal_ganglia';
  return getBrainRegionById(id);
}
