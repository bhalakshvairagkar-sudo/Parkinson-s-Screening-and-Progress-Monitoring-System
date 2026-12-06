/**
 * Multilingual Score-Based Next-Step Guidance Engine
 *
 * Maps Multimodal Pattern Score (0–100), Pattern Band, capture reliability,
 * completed check count, and simulated provenance to supportive, non-diagnostic
 * everyday next-step recommendations in English, Hindi, and Marathi.
 */
import type { FusedSessionAssessment, PatternBand, TestId } from '../../types/index.ts';
import type { AssessmentSession, Modality, MultimodalFusionBundle } from '../types/index.ts';
import type { LanguageCode } from '../i18n/translations.ts';

export type ScoreGuidanceLevel = 'insufficient' | 'low' | 'moderate' | 'high';
export type ScoreGuidanceTone = 'slate' | 'emerald' | 'amber' | 'rose';

export interface ScoreGuidanceInput {
  score: number | null;
  patternBand: PatternBand | null;
  abstained: boolean;
  completedCount: number;
  lowQualityModalities: Modality[];
  elevatedModalities: { modality: Modality; score: number }[];
  measurementQuality: number | null;
  isSimulated: boolean;
  language: LanguageCode;
}

export interface ScoreGuidanceUiLabels {
  sectionTitle: string;
  nextStepsHeading: string;
  focusChecksLabel: string;
  readAloudBtn: string;
  bandRangeLabel: string;
  actionFinishChecks: string;
  actionRetakeUnclear: string;
  actionOpenReport: string;
  actionViewHistory: string;
}

export interface ScoreGuidanceResult {
  level: ScoreGuidanceLevel;
  tone: ScoreGuidanceTone;
  badgeLabel: string;
  headline: string;
  summary: string;
  whatToDoSteps: string[];
  recheckTip?: string;
  simulatedNotice?: string;
  focusModalities: Modality[];
  disclaimer: string;
  spokenSummary: string;
  uiLabels: ScoreGuidanceUiLabels;
}

const MODALITY_NAMES: Record<LanguageCode, Record<Modality, string>> = {
  en: {
    tremor: 'Hand Steadiness',
    tapping: 'Finger Tapping',
    spiral: 'Spiral Drawing',
    gait: 'Walking Balance',
    voice: 'Voice Check',
  },
  hi: {
    tremor: 'हाथ की स्थिरता',
    tapping: 'उंगली टैपिंग',
    spiral: 'चक्र बनाना (Spiral)',
    gait: 'चलने का संतुलन',
    voice: 'आवाज़ की जांच',
  },
  mr: {
    tremor: 'हाताची स्थिरता',
    tapping: 'बोट टॅपिंग',
    spiral: 'वळणदार रेषा (Spiral)',
    gait: 'चालण्याचा तोल',
    voice: 'आवाजाची तपासणी',
  },
};

const UI_LABELS: Record<LanguageCode, ScoreGuidanceUiLabels> = {
  en: {
    sectionTitle: 'Suggested Next Steps Based on Your Score',
    nextStepsHeading: 'What You Should Do Next',
    focusChecksLabel: 'Checks showing stronger variation:',
    readAloudBtn: 'Read Suggestion Aloud',
    bandRangeLabel: 'Score Band',
    actionFinishChecks: 'Finish Remaining Checks',
    actionRetakeUnclear: 'Repeat Unclear Checks',
    actionOpenReport: 'Download / View Report',
    actionViewHistory: 'Track Over Time',
  },
  hi: {
    sectionTitle: 'आपके स्कोर के आधार पर अंतिम सुझाव',
    nextStepsHeading: 'अब आपको क्या करना चाहिए',
    focusChecksLabel: 'जिन जांचों में अधिक बदलाव दिखा:',
    readAloudBtn: 'सुझाव सुनें',
    bandRangeLabel: 'स्कोर श्रेणी',
    actionFinishChecks: 'बाकी जांच पूरी करें',
    actionRetakeUnclear: 'अस्पष्ट जांच दोबारा करें',
    actionOpenReport: 'रिपोर्ट देखें / डाउनलोड करें',
    actionViewHistory: 'समय के साथ बदलाव देखें',
  },
  mr: {
    sectionTitle: 'तुमच्या स्कोअरवर आधारित अंतिम सल्ला',
    nextStepsHeading: 'पुढे काय करावे',
    focusChecksLabel: 'ज्या तपासण्यांमध्ये अधिक बदल दिसला:',
    readAloudBtn: 'सल्ला मोठ्याने ऐका',
    bandRangeLabel: 'स्कोअर श्रेणी',
    actionFinishChecks: 'उरलेल्या तपासण्या पूर्ण करा',
    actionRetakeUnclear: 'अस्पष्ट तपासणी पुन्हा करा',
    actionOpenReport: 'रिपोर्ट पहा / डाउनलोड करा',
    actionViewHistory: 'वेळेनुसार प्रगती पहा',
  },
};

function formatModalityList(modalities: Modality[], language: LanguageCode): string {
  const dict = MODALITY_NAMES[language];
  const sep = language === 'en' ? ', ' : ' • ';
  return modalities.map((m) => dict[m]).join(sep);
}

export function resolveGuidanceLevel(
  score: number | null,
  patternBand: PatternBand | null,
  abstained: boolean
): ScoreGuidanceLevel {
  if (abstained || score === null || !Number.isFinite(score)) {
    return 'insufficient';
  }
  const effectiveBand =
    patternBand ?? (score < 36 ? 'LOWER' : score < 66 ? 'INTERMEDIATE' : 'HIGHER');
  if (effectiveBand === 'LOWER') return 'low';
  if (effectiveBand === 'INTERMEDIATE') return 'moderate';
  return 'high';
}

export function buildScoreGuidance(input: ScoreGuidanceInput): ScoreGuidanceResult {
  const lang = input.language;
  const level = resolveGuidanceLevel(input.score, input.patternBand, input.abstained);
  const uiLabels = UI_LABELS[lang];
  const focusModalities = input.elevatedModalities
    .filter((item) => item.score >= 40)
    .slice(0, 3)
    .map((item) => item.modality);
  const focusNames = focusModalities.length > 0 ? formatModalityList(focusModalities, lang) : '';
  const lowQualityNames =
    input.lowQualityModalities.length > 0
      ? formatModalityList(input.lowQualityModalities, lang)
      : '';
  const remainingChecks = Math.max(0, 5 - input.completedCount);
  const scoreDisplay = input.score !== null ? `${Math.round(input.score)} / 100` : '—';

  const simulatedNotice = input.isSimulated
    ? lang === 'hi'
      ? 'यह अभ्यास (Demo) डेटा पर आधारित परिणाम है। वास्तविक सुझाव के लिए कैमरा व माइक के साथ अपनी असली जांच करें।'
      : lang === 'mr'
      ? 'हा सराव (Demo) डेटावर आधारित निकाल आहे. खऱ्या सल्ल्यासाठी कॅमेरा आणि माइक वापरून स्वतःची तपासणी करा.'
      : 'This suggestion is from Practice / Demo sample data. Please run your own live checks with your camera and microphone for personal results.'
    : undefined;

  const hasClarityWarning =
    input.lowQualityModalities.length > 0 ||
    (input.measurementQuality !== null && input.measurementQuality < 0.6);

  const recheckTip = hasClarityWarning
    ? lang === 'hi'
      ? `बेहतर सटीकता के लिए अच्छी रोशनी और शांत कमरे में ${lowQualityNames || 'कम स्पष्टता वाली जांच'} को आराम से बैठकर दोबारा करें।`
      : lang === 'mr'
      ? `अधिक अचूकतेसाठी चांगला प्रकाश व शांत खोलीत ${lowQualityNames || 'कमी स्पष्टतेची तपासणी'} शांत बसून पुन्हा करा.`
      : `Recording clarity was low${lowQualityNames ? ` on: ${lowQualityNames}` : ''}. Repeating in bright front lighting and a quiet room improves reliability.`
    : undefined;

  const disclaimer =
    lang === 'hi'
      ? 'महत्वपूर्ण: यह केवल सामान्य स्वास्थ्य जांच है, डॉक्टरी निदान (diagnosis) नहीं। किसी भी स्वास्थ्य चिंता पर योग्य डॉक्टर से सलाह लें।'
      : lang === 'mr'
      ? 'महत्त्वाचे: ही केवळ सामान्य आरोग्य तपासणी आहे, वैद्यकीय निदान (diagnosis) नाही. आरोग्याविषयी शंका असल्यास डॉक्टरांचा सल्ला घ्या.'
      : 'Important: This is a wellness screening guide, NOT a medical diagnosis. Always consult a qualified doctor regarding any symptoms or health decisions.';

  let tone: ScoreGuidanceTone = 'emerald';
  let badgeLabel = '';
  let headline = '';
  let summary = '';
  let whatToDoSteps: string[] = [];

  if (level === 'insufficient') {
    tone = 'amber';
    if (lang === 'hi') {
      badgeLabel = 'अधिक स्पष्ट डेटा आवश्यक';
      headline = 'अंतिम सुझाव देने के लिए अभी स्पष्ट जांच पूरी नहीं हुई है';
      summary =
        'कम से कम 2 से 3 जांच अच्छी रोशनी और शांत वातावरण में पूरी होने पर ही सटीक स्कोर व सुझाव बन सकता है।';
      whatToDoSteps = [
        'कैमरे के सामने अच्छी रोशनी रखें और आवाज़ जांच के समय कमरा शांत रखें।',
        'शुरू करने से पहले हर जांच की गाइड तस्वीर ध्यान से देखें।',
        'बची हुई या कम स्पष्टता वाली जांच आराम से दोबारा करें।',
      ];
    } else if (lang === 'mr') {
      badgeLabel = 'अधिक स्पष्ट डेटा आवश्यक';
      headline = 'अंतिम सल्ल्यासाठी पुरेशी स्पष्ट तपासणी झालेली नाही';
      summary =
        'किमान २ ते ३ तपासण्या चांगल्या प्रकाशात व शांत खोलीत पूर्ण झाल्यावरच विश्वसनीय स्कोअर आणि सल्ला देता येतो.';
      whatToDoSteps = [
        'कॅमेऱ्यासमोर पुरेसा प्रकाश ठेवा आणि आवाज तपासणीवेळी खोली शांत ठेवा.',
        'सुरू करण्यापूर्वी प्रत्येक तपासणीचे मार्गदर्शक चित्र पहा.',
        'उरलेल्या किंवा कमी स्पष्टतेच्या तपासण्या शांतपणे पुन्हा करा.',
      ];
    } else {
      badgeLabel = 'Insufficient Valid Checks';
      headline = 'More Clear Checks Needed Before Suggesting Next Steps';
      summary =
        'At least 2 to 3 clear recordings are needed to generate a reliable combined score. Some checks may have been skipped or had low camera/audio clarity.';
      whatToDoSteps = [
        'Complete at least 2 or 3 checks in bright front lighting and a quiet room.',
        'Review the picture guide before tapping Start so your hand or body stays inside the frame.',
        'Repeat any check marked with low clarity before downloading your final report.',
      ];
    }
  } else if (level === 'low') {
    tone = 'emerald';
    if (lang === 'hi') {
      badgeLabel = 'कम बदलाव • 0–35 / 100';
      headline = `स्थिर और सामान्य पैटर्न (${scoreDisplay})`;
      summary =
        'आपकी हाथ की स्थिरता, ताल, लिखावट, चाल और आवाज़ की जांचें अभी शांत व स्थिर दिखाई दे रही हैं।';
      whatToDoSteps = [
        ...(remainingChecks > 0
          ? [`पूरा रिकॉर्ड बनाने के लिए बची हुई ${remainingChecks} जांच भी पूरी करें।`]
          : []),
        'इसे अपने सामान्य आधार (personal baseline) के रूप में सहेजें और हर 2–4 सप्ताह में एक बार जांच दोहराएं।',
        'नियमित हल्का व्यायाम, टहलना, पर्याप्त पानी और अच्छी नींद की दिनचर्या बनाए रखें।',
        'अगर रोज़मर्रा में हाथ कांपना, धीमापन या संतुलन की कोई नई समस्या लगे, तो नियमित जांच में डॉक्टर को बताएं।',
      ];
    } else if (lang === 'mr') {
      badgeLabel = 'कमी बदल • ०–३५ / १००';
      headline = `स्थिर आणि सामान्य हालचाल (${scoreDisplay})`;
      summary =
        'तुमच्या हाताची स्थिरता, टॅपिंग, चित्र, चाल आणि आवाजाची तपासणी सध्या शांत आणि स्थिर दिसत आहे.';
      whatToDoSteps = [
        ...(remainingChecks > 0
          ? [`संपूर्ण नोंदीसाठी उरलेल्या ${remainingChecks} तपासण्या देखील पूर्ण करा.`]
          : []),
        'हा निकाल तुमचा सामान्य संदर्भ (personal baseline) म्हणून जतन करा आणि दर २–४ आठवड्यांनी तपासणी पुन्हा करा.',
        'नियमित चालणे, हलका व्यायाम, पुरेसे पाणी आणि शांत झोप ही दिनचर्या कायम ठेवा.',
        'दैनंदिन कामात थरथर, मंदावलेपणा किंवा तोल जाणे जाणवल्यास डॉक्टरांशी बोला.',
      ];
    } else {
      badgeLabel = 'Lower Pattern Band • 0–35';
      headline = `Steady & Calm Movement Pattern (${scoreDisplay})`;
      summary =
        'Your recorded hand, drawing, walking, and voice patterns are well within the calm/steady range right now.';
      whatToDoSteps = [
        ...(remainingChecks > 0
          ? [`Finish the remaining ${remainingChecks} check(s) so all 5 activities are saved together.`]
          : []),
        'Keep this session as your healthy personal baseline and repeat checks every 2–4 weeks to monitor consistency.',
        'Continue everyday healthy habits such as daily walking, gentle stretching, hydration, and good sleep.',
        'If you ever notice new stiffness, shaking, or balance trouble in daily life, mention it at a routine doctor visit.',
      ];
    }
  } else if (level === 'moderate') {
    tone = 'amber';
    if (lang === 'hi') {
      badgeLabel = 'मध्यम बदलाव • 36–65 / 100';
      headline = `हल्के से मध्यम बदलाव देखे गए (${scoreDisplay})`;
      summary = focusNames
        ? `${focusNames} में हल्का बदलाव दिखा है। थकान, कम रोशनी या जल्दबाज़ी से भी स्कोर बढ़ सकता है।`
        : 'एक या अधिक जांचों में हल्का से मध्यम बदलाव दिखा है। थकान या कमरे की रोशनी का असर भी पड़ सकता है।';
      whatToDoSteps = [
        ...(remainingChecks > 0
          ? [`पूरा मूल्यांकन देखने के लिए बची हुई ${remainingChecks} जांच पूरी करें।`]
          : []),
        'सुनिश्चित होने के लिए 1–2 दिन बाद आराम से बैठकर और अच्छी रोशनी में जांच दोबारा दोहराएं।',
        'नीचे या रिपोर्ट टैब से PDF सारांश सहेजें ताकि आप पिछले दिनों से तुलना कर सकें।',
        'यदि बदलाव लगातार दिखता है या रोज़मर्रा के कामों में कठिनाई महसूस होती है, तो यह रिपोर्ट अपने डॉक्टर को दिखाएं।',
      ];
    } else if (lang === 'mr') {
      badgeLabel = 'मध्यम बदल • ३६–६५ / १००';
      headline = `सौम्य ते मध्यम बदल आढळले (${scoreDisplay})`;
      summary = focusNames
        ? `${focusNames} या तपासण्यांमध्ये सौम्य बदल दिसला आहे. थकवा, कमी प्रकाश किंवा घाईमुळेही स्कोअर वाढू शकतो.`
        : 'एक किंवा अधिक तपासण्यांमध्ये सौम्य ते मध्यम बदल दिसला आहे. थकवा किंवा प्रकाशाचा परिणामही असू शकतो.';
      whatToDoSteps = [
        ...(remainingChecks > 0
          ? [`पूर्ण माहितीसाठी उरलेल्या ${remainingChecks} तपासण्या पूर्ण करा.`]
          : []),
        'खात्री करण्यासाठी १–२ दिवसांत शांतपणे व चांगल्या प्रकाशात ही तपासणी पुन्हा एकदा करा.',
        'मागील तपासण्यांशी तुलना करण्यासाठी PDF सारांश रिपोर्ट डाउनलोड करून जतन करा.',
        'जर हा बदल कायम राहिला किंवा दैनंदिन हालचालीत अडचण जाणवत असेल, तर हा रिपोर्ट डॉक्टरांना दाखवा.',
      ];
    } else {
      badgeLabel = 'Intermediate Pattern Band • 36–65';
      headline = `Mild-to-Moderate Variations Noticed (${scoreDisplay})`;
      summary = focusNames
        ? `Mild variations appeared most in: ${focusNames}. Fatigue, stress, rushed tapping, or room lighting can also raise this score.`
        : 'Mild-to-moderate variations appeared in one or more checks. Fatigue, tension, or capture conditions can also affect readings.';
      whatToDoSteps = [
        ...(remainingChecks > 0
          ? [`Complete the remaining ${remainingChecks} check(s) for a fuller 5-part overview.`]
          : []),
        'Retake the check(s) on a well-rested day in bright lighting to see whether the pattern stays consistent.',
        'Save or download today’s Summary Report so you can compare changes across sessions.',
        'Share the report with your doctor or primary physician at your next checkup—especially if you notice hand tremor, slower steps, or softer voice.',
      ];
    }
  } else {
    tone = 'rose';
    if (lang === 'hi') {
      badgeLabel = 'अधिक बदलाव • 66–100 / 100';
      headline = `स्पष्ट बदलाव देखे गए — डॉक्टर से सलाह लेने की अनुशंसा (${scoreDisplay})`;
      summary = focusNames
        ? `${focusNames} में अधिक बदलाव रिकॉर्ड हुआ है। यह ऐप निदान नहीं करता, इसलिए सही जांच के लिए डॉक्टर से मिलना सबसे अच्छा रहेगा।`
        : 'अधिकांश जांचों में स्पष्ट बदलाव देखा गया है। यह निदान नहीं है, लेकिन समय पर चिकित्सकीय परामर्श उपयोगी रहेगा।';
      whatToDoSteps = [
        'योग्य डॉक्टर या न्यूरोलॉजिस्ट (Neurologist) से अपॉइंटमेंट लेकर अपने अनुभव साझा करें।',
        'ऊपर/रिपोर्ट से PDF सारांश डाउनलोड या प्रिंट करें और डॉक्टर से मिलते समय साथ ले जाएं।',
        'यदि कोई जांच हड़बड़ी या कम रोशनी में हुई हो, तो तुलना के लिए एक शांत दोबारा जांच भी कर लें।',
        'बिना डॉक्टर की सलाह के कोई भी दवा खुद से शुरू या बंद न करें।',
      ];
    } else if (lang === 'mr') {
      badgeLabel = 'अधिक बदल • ६६–१०० / १००';
      headline = `ठळक बदल आढळले — डॉक्टरांचा सल्ला घ्यावा (${scoreDisplay})`;
      summary = focusNames
        ? `${focusNames} या तपासण्यांमध्ये अधिक बदल नोंदवला गेला आहे. हे अ‍ॅप निदान करत नाही, त्यामुळे तज्ज्ञ डॉक्टरांची भेट घेणे योग्य ठरेल.`
        : 'चाचण्यांमध्ये ठळक हालचाल किंवा आवाजाचा बदल दिसला आहे. हे निदान नाही, परंतु वेळेवर वैद्यकीय सल्ला घेणे हितकारक आहे.';
      whatToDoSteps = [
        'तज्ज्ञ डॉक्टर किंवा न्यूरोलॉजिस्ट (Neurologist) यांची भेट घेऊन तुमची लक्षणे सविस्तर सांगा.',
        'येथून किंवा रिपोर्ट विभागातून PDF सारांश डाउनलोड / प्रिंट करा आणि डॉक्टरांकडे जाताना सोबत ठेवा.',
        'कोणतीही चाचणी घाईत किंवा कमी प्रकाशात झाली असल्यास शांतपणे पुन्हा एकदा करून पहा.',
        'डॉक्टरांच्या सल्ल्याशिवाय कोणतेही औषध स्वतःहून सुरू किंवा बंद करू नका.',
      ];
    } else {
      badgeLabel = 'Higher Pattern Band • 66–100';
      headline = `Noticeable Variations Recorded — Doctor Consultation Recommended (${scoreDisplay})`;
      summary = focusNames
        ? `Stronger movement or vocal variations appeared in: ${focusNames}. Because this screening tool does not diagnose conditions, scheduling a medical checkup is recommended.`
        : 'Stronger variations appeared across your recorded checks today. While this is not a diagnosis, consulting a doctor for a proper evaluation is recommended.';
      whatToDoSteps = [
        'Schedule a visit with a qualified physician or neurologist to discuss these patterns and any symptoms you have noticed.',
        'Download or print the PDF Summary Report from this app and bring it to your appointment.',
        'If you felt hurried or recorded in dim light, calmly repeat unclear checks once so your clinician sees clean measurements.',
        'Do not start, stop, or change any medication on your own before speaking with a doctor.',
      ];
    }
  }

  const spokenSummary = [headline, summary, ...whatToDoSteps.slice(0, 2), recheckTip, disclaimer]
    .filter(Boolean)
    .join(' ');

  return {
    level,
    tone,
    badgeLabel,
    headline,
    summary,
    whatToDoSteps,
    recheckTip,
    simulatedNotice,
    focusModalities,
    disclaimer,
    spokenSummary,
    uiLabels,
  };
}

export function buildScoreGuidanceFromAssessment(params: {
  assessment: FusedSessionAssessment;
  fusionBundle?: MultimodalFusionBundle | null;
  activeV2Session?: AssessmentSession | null;
  language: LanguageCode;
}): ScoreGuidanceResult {
  const { assessment, fusionBundle, activeV2Session, language } = params;
  const abstained = fusionBundle?.abstained ?? false;
  const score = abstained
    ? null
    : fusionBundle?.primary.combinedScore ?? assessment.patternScore;
  const patternBand = abstained
    ? null
    : fusionBundle?.primary.patternBand ?? assessment.patternBand;

  const entries = (Object.entries(assessment.modalityResults) as [TestId, NonNullable<FusedSessionAssessment['modalityResults'][TestId]>][])
    .filter(([, res]) => Boolean(res));

  const lowQualityModalities: Modality[] = entries
    .filter(
      ([, res]) =>
        res.quality_status === 'LOW_CONFIDENCE' ||
        res.quality_status === 'INVALID' ||
        res.confidence < 0.5
    )
    .map(([mod]) => mod);

  const elevatedModalities = entries
    .filter(([, res]) => res.quality_status !== 'INVALID')
    .map(([mod, res]) => ({ modality: mod, score: res.score }))
    .sort((a, b) => b.score - a.score);

  const isSimulated =
    activeV2Session?.provenance === 'simulated' ||
    (assessment.researchNotes || '').toLowerCase().includes('synthetic');

  const measurementQuality =
    fusionBundle?.overallMeasurementQuality ??
    (typeof assessment.overallConfidence === 'number' ? assessment.overallConfidence : null);

  return buildScoreGuidance({
    score,
    patternBand,
    abstained,
    completedCount: entries.length,
    lowQualityModalities,
    elevatedModalities,
    measurementQuality,
    isSimulated,
    language,
  });
}
