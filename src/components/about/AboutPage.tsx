import React from 'react';
import {
  Activity,
  ArrowLeft,
  Brain,
  Code2,
  Cpu,
  HeartHandshake,
  HelpCircle,
  Home,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react';
import type { LanguageCode } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant } from '../../core/speech/useVoiceAssistant';

interface AboutPageProps {
  onGoHome: () => void;
  onGoBack: () => void;
  onStartChecks: () => void;
  onExploreBrain3D: () => void;
  onOpenHelp: () => void;
}

interface ContributorProfile {
  id: string;
  name: string;
  initials: string;
  role: string;
  institutionOrFocus: string;
  accentBar: string;
  badgeClasses: string;
  avatarClasses: string;
  icon: React.ReactNode;
  highlights: string[];
  paragraphs: string[];
}

export const TEAM_CONTRIBUTORS: ReadonlyArray<ContributorProfile> = [
  {
    id: 'bhalaksha',
    name: 'Bhalaksha Vairagkar',
    initials: 'BV',
    role: 'Computer Science Engineering Student | Project Developer',
    institutionOrFocus: 'NeuroTrack AI Core & Healthcare Innovation',
    accentBar: 'from-[#1B7890] via-[#20A6A0] to-cyan-400',
    badgeClasses:
      'bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300 border-teal-200 dark:border-teal-500/30',
    avatarClasses: 'from-[#1B7890] to-[#20A6A0]',
    icon: <HeartHandshake className="w-4 h-4" />,
    highlights: ['Software Development', 'Artificial Intelligence', 'Healthcare Innovation'],
    paragraphs: [
      "Passionate about leveraging technology to solve real-world challenges, with a strong interest in software development, artificial intelligence, and healthcare innovation. I contributed to the development of NeuroTrack AI, an AI-powered multimodal platform designed to make Parkinson's screening and progress monitoring more accessible through intelligent assessments and technology-driven insights.",
      'I believe in building impactful solutions that bridge the gap between technology and society.',
    ],
  },
  {
    id: 'shubham',
    name: 'Shubham Yadav',
    initials: 'SY',
    role: 'B.Tech Computer Engineering Student | VIT Pune',
    institutionOrFocus: 'Algorithms, Machine Learning & Web Engineering',
    accentBar: 'from-sky-500 via-blue-500 to-indigo-500',
    badgeClasses:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
    avatarClasses: 'from-sky-500 to-blue-600',
    icon: <Code2 className="w-4 h-4" />,
    highlights: ['C++ & DSA', 'AI / Machine Learning', 'Web Development'],
    paragraphs: [
      'My name is Shubham Yadav, and I am a B.Tech Computer Engineering student at VIT Pune. I am passionate about programming, problem-solving, and exploring new technologies.',
      'I have a strong interest in Data Structures and Algorithms using C++. I enjoy building real-world projects involving AI, Machine Learning, and Web Development. My goal is to become a skilled software engineer, secure a good placement, and continuously improve my technical knowledge and skills.',
    ],
  },
  {
    id: 'vedant',
    name: 'Vedant Lende',
    initials: 'VL',
    role: 'Computer Science & Engineering Student',
    institutionOrFocus: 'AI, Computer Vision & Signal Processing',
    accentBar: 'from-emerald-500 via-teal-500 to-cyan-500',
    badgeClasses:
      'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
    avatarClasses: 'from-emerald-500 to-teal-600',
    icon: <Cpu className="w-4 h-4" />,
    highlights: ['Artificial Intelligence', 'Computer Vision', 'Signal Processing'],
    paragraphs: [
      "Hi! Myself Vedant Lende, I'm a Computer Science and Engineering student passionate about Artificial Intelligence, Machine Learning, and building technology-driven solutions to real-world problems.",
      "Through NeuroTrack AI, I've explored how AI, computer vision, and signal processing can be combined to support Parkinson's-related screening and progress monitoring.",
      "I enjoy learning new technologies, solving problems, and creating innovative solutions that can make a meaningful difference in people's lives.",
    ],
  },
];

interface AboutUiCopy {
  kicker: string;
  heroTitle: string;
  heroSubtitle: string;
  teamSectionTitle: string;
  teamSectionSubtitle: string;
  listenBioLabel: string;
  speakPageLabel: string;
  startChecksBtn: string;
  exploreBrainBtn: string;
  architectureTitle: string;
  pillars: Array<{ title: string; desc: string }>;
}

export const ABOUT_UI_COPY: Record<LanguageCode, AboutUiCopy> = {
  en: {
    kicker: 'NeuroTrack AI • Team & Platform',
    heroTitle: 'About NeuroTrack AI — Parkinson’s Screening & Progress Monitoring',
    heroSubtitle:
      'Built to make multimodal movement and vocal screening more accessible through real-time computer vision, digital signal processing, interactive 3D brain visualization, and multilingual voice assistance.',
    teamSectionTitle: 'Meet Our Team Contributors',
    teamSectionSubtitle: 'Students & engineers collaborating on accessible AI healthcare technology',
    listenBioLabel: 'Listen',
    speakPageLabel: 'Speak About Page',
    startChecksBtn: 'Start Health Checks',
    exploreBrainBtn: 'Explore 3D Brain',
    architectureTitle: 'Core Platform Capabilities',
    pillars: [
      {
        title: '5-Modality Screening',
        desc: 'Hand Tremor, Finger Tapping, Spiral Drawing, Gait Analysis & Sustained Voice.',
      },
      {
        title: 'On-Device Vision & DSP',
        desc: 'MediaPipe Hand/Pose landmarks & YIN acoustic analysis inside the browser.',
      },
      {
        title: 'Confidence-Aware Fusion',
        desc: 'Quality-gated scoring (0–100) with longitudinal baseline tracking.',
      },
      {
        title: 'Inclusive Accessibility',
        desc: 'English, Hindi & Marathi UI, Voice Assistant, Back/Front Camera & PWA.',
      },
    ],
  },
  hi: {
    kicker: 'NeuroTrack AI • टीम और प्लेटफ़ॉर्म',
    heroTitle: 'NeuroTrack AI के बारे में — पार्किंसंस स्क्रीनिंग और प्रगति निगरानी',
    heroSubtitle:
      'रियल-टाइम कंप्यूटर विज़न, डिजिटल सिग्नल प्रोसेसिंग, इंटरैक्टिव 3D मस्तिष्क दृश्य और बहुभाषी वॉयस सहायता के माध्यम से आंदोलन व आवाज़ स्क्रीनिंग को अधिक सुलभ बनाने के लिए निर्मित।',
    teamSectionTitle: 'हमारी टीम के योगदानकर्ता',
    teamSectionSubtitle: 'सुलभ AI स्वास्थ्य तकनीक पर मिलकर कार्य कर रहे इंजीनियरिंग छात्र',
    listenBioLabel: 'सुनें',
    speakPageLabel: 'पेज सुनें',
    startChecksBtn: 'स्वास्थ्य जांच शुरू करें',
    exploreBrainBtn: '3D मस्तिष्क देखें',
    architectureTitle: 'मुख्य प्लेटफ़ॉर्म क्षमताएं',
    pillars: [
      {
        title: '5-आयामी जांच',
        desc: 'हाथ कंपन, उंगली टैपिंग, स्पाइरल, चाल और आवाज़ विश्लेषण।',
      },
      {
        title: 'ऑन-डिवाइस विज़न व DSP',
        desc: 'ब्राउज़र के भीतर MediaPipe और ध्वनि विश्लेषण।',
      },
      {
        title: 'कॉन्फिडेंस-आधारित फ्यूज़न',
        desc: 'गुणवत्ता जांच के साथ 0–100 पैटर्न स्कोर और प्रगति चार्ट।',
      },
      {
        title: 'सुलभ डिज़ाइन',
        desc: 'अंग्रेज़ी, हिन्दी व मराठी भाषा, वॉयस गाइड, बैक कैमरा और मोबाइल PWA।',
      },
    ],
  },
  mr: {
    kicker: 'NeuroTrack AI • टीम आणि प्लॅटफॉर्म',
    heroTitle: 'NeuroTrack AI विषयी — पार्किन्सन्स तपासणी व प्रगती निरीक्षण',
    heroSubtitle:
      'रिअल-टाइम कॉम्प्युटर व्हिजन, डिजिटल सिग्नल प्रोसेसिंग, इंटरअॅक्टिव्ह 3D मेंदू नकाशा आणि बहुभाषिक व्हॉइस मदतीद्वारे हालचाल व आवाज तपासणी अधिक सुलभ करण्यासाठी तयार केलेले व्यासपीठ.',
    teamSectionTitle: 'आमचे टीम सदस्य',
    teamSectionSubtitle: 'सुलभ AI आरोग्य तंत्रज्ञानावर कार्य करणारे अभियांत्रिकी विद्यार्थी',
    listenBioLabel: 'ऐका',
    speakPageLabel: 'माहिती ऐका',
    startChecksBtn: 'आरोग्य तपासण्या सुरू करा',
    exploreBrainBtn: '3D मेंदू पहा',
    architectureTitle: 'मुख्य प्लॅटफॉर्म वैशिष्ट्ये',
    pillars: [
      {
        title: '५-आयामी तपासण्या',
        desc: 'हात थरथर, बोट टॅपिंग, स्पायरल, चाल आणि आवाज विश्लेषण.',
      },
      {
        title: 'ऑन-डिव्हाइस व्हिजन व DSP',
        desc: 'ब्राउझरमध्ये MediaPipe व ध्वनी सिग्नल प्रक्रिया.',
      },
      {
        title: 'कॉन्फिडन्स-आधारित फ्यूजन',
        desc: 'गुणवत्ता तपासणीसह ०–१०० पॅटर्न स्कोअर आणि प्रगती आलेख.',
      },
      {
        title: 'सर्वसमावेशक वापरकर्ता अनुभव',
        desc: 'इंग्रजी, हिंदी व मराठी भाषा, व्हॉइस सहाय्य, बॅक कॅमेरा व मोबाइल PWA.',
      },
    ],
  },
};

export const AboutPage: React.FC<AboutPageProps> = ({
  onGoHome,
  onGoBack,
  onStartChecks,
  onExploreBrain3D,
  onOpenHelp,
}) => {
  const { language, t } = useTranslation();
  const { effectiveVoiceLanguage, speak } = useVoiceAssistant();
  const ui = ABOUT_UI_COPY[language];

  const handleSpeakAbout = () => {
    const spokenUi = ABOUT_UI_COPY[effectiveVoiceLanguage];
    const teamList = TEAM_CONTRIBUTORS.map((c) => `${c.name}, ${c.role}`).join('. ');
    speak(`${spokenUi.heroTitle}. ${spokenUi.heroSubtitle}. ${spokenUi.teamSectionTitle}: ${teamList}`, {
      force: true,
    });
  };

  const handleSpeakMember = (member: ContributorProfile) => {
    speak(`${member.name}. ${member.role}. ${member.paragraphs.join(' ')}`, {
      force: true,
      language: 'en',
    });
  };

  return (
    <div className="space-y-3 sm:space-y-4 flex-1 flex flex-col">
      {/* Consistent Top Action Bar (Home / Back / Speak / Help) */}
      <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
            <span>{t.nav.home}</span>
          </button>
          <button
            type="button"
            onClick={onGoBack}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#102438] dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
            <span>{t.nav.back}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSpeakAbout}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{ui.speakPageLabel}</span>
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{t.nav.help}</span>
          </button>
        </div>
      </div>

      {/* Hero Mission Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e1a2b] via-[#102940] to-[#0c3c4f] text-white border border-slate-700/80 p-4 sm:p-6 shadow-md">
        <div
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-cyan-400/10 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 sm:gap-4 max-w-4xl">
            <img
              src="./logo.png"
              alt="NeuroTrack AI Logo"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-contain bg-[#091523]/70 p-1 border border-cyan-400/30 shadow-lg shrink-0"
            />
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-300/30 text-[11px] font-bold text-cyan-200">
                <Sparkles className="w-3 h-3" />
                <span>{ui.kicker}</span>
              </div>
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white leading-snug">
                {ui.heroTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
                {ui.heroSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onStartChecks}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#20A6A0] hover:bg-[#1B7890] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{ui.startChecksBtn}</span>
            </button>
            <button
              type="button"
              onClick={onExploreBrain3D}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-cyan-100 border border-cyan-300/35 text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Brain className="w-4 h-4 text-cyan-300" />
              <span>{ui.exploreBrainBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Team Contributors Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30 text-[#1B7890] dark:text-teal-300">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#102438] dark:text-slate-100 leading-tight">
                {ui.teamSectionTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {ui.teamSectionSubtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 items-stretch">
          {TEAM_CONTRIBUTORS.map((member) => (
            <article
              key={member.id}
              className="relative bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:border-[#1B7890]/60 dark:hover:border-teal-500/50 transition-all flex flex-col justify-between"
            >
              {/* Top Gradient Accent Bar */}
              <div className={`h-1.5 w-full bg-gradient-to-r ${member.accentBar}`} />

              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3.5">
                <div className="space-y-3">
                  {/* Profile Header */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${member.avatarClasses} text-white font-extrabold text-sm tracking-wide flex items-center justify-center shadow-md shrink-0`}
                      >
                        {member.initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-extrabold text-[#102438] dark:text-slate-100 leading-snug">
                          {member.name}
                        </h3>
                        <p className="text-xs font-semibold text-[#1B7890] dark:text-teal-300 leading-snug">
                          {member.role}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSpeakMember(member)}
                      title={`${ui.listenBioLabel}: ${member.name}`}
                      aria-label={`${ui.listenBioLabel}: ${member.name}`}
                      className="min-h-[34px] min-w-[34px] p-2 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-teal-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1B7890] dark:text-teal-300 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Subtle Focus Sub-banner */}
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${member.badgeClasses}`}
                  >
                    {member.icon}
                    <span>{member.institutionOrFocus}</span>
                  </div>

                  {/* Bio Description Paragraphs */}
                  <div className="space-y-2 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    {member.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </div>

                {/* Contributor Skill Tags */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-1.5">
                  {member.highlights.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-full bg-[#F4F7FA] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-[#102438] dark:text-slate-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom Capabilities & Ethical Positioning Strip */}
      <section className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1B7890] dark:text-teal-400">
            <Activity className="w-4 h-4" />
            <span>{ui.architectureTitle}</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
            <span>{t.disclaimer}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {ui.pillars.map((pillar) => (
            <div
              key={pillar.title}
              className="p-2.5 sm:p-3 rounded-xl bg-[#F4F7FA] dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-0.5"
            >
              <div className="text-xs font-bold text-[#102438] dark:text-slate-100">
                {pillar.title}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
