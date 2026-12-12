import React, { useState } from 'react';
import {
  Activity,
  LayoutDashboard,
  FileText,
  ShieldAlert,
  User,
  FlaskConical,
  ShieldCheck,
  Server,
  Sun,
  Moon,
  Home,
  HelpCircle,
  Globe,
  Volume2,
  VolumeX,
  LogOut,
  Menu,
  X,
  Download,
  Users,
} from 'lucide-react';
import type { ConsentRecord } from '../../core/types';
import type { ThemeMode } from '../../core/theme/theme';
import { LANGUAGE_OPTIONS } from '../../core/i18n/translations';
import { AUTH_TRANSLATIONS } from '../../core/i18n/authTranslations';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant } from '../../core/speech/useVoiceAssistant';
import { useDeviceLayout } from '../../core/responsive/useDeviceLayout';
import { usePwaInstall } from '../../core/pwa/installPrompt';

export type AppTab = 'home' | 'test_battery' | 'dashboard' | 'report' | 'about';
export type ViewMode = 'user' | 'reviewer';

interface NavbarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  viewMode: ViewMode;
  onViewModeToggle: () => void;
  completedTestsCount: number;
  activeConsent?: ConsentRecord | null;
  onOpenConsent?: () => void;
  onOpenHelp: () => void;
  pythonServiceStatus?: 'checking' | 'online' | 'offline';
  themeMode: ThemeMode;
  onThemeToggle: () => void;
  userName?: string | null;
  onSignOut?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeToggle,
  completedTestsCount,
  activeConsent,
  onOpenConsent,
  onOpenHelp,
  pythonServiceStatus = 'offline',
  themeMode,
  onThemeToggle,
  userName = null,
  onSignOut,
}) => {
  const { language, setLanguage, t } = useTranslation();
  const at = AUTH_TRANSLATIONS[language];
  const { preferences: voicePrefs, setEnabled: setVoiceEnabled } = useVoiceAssistant();
  const device = useDeviceLayout();
  const { canInstall, promptInstall } = usePwaInstall();
  const useCompactShell = device.viewportClass === 'mobile' || device.isCompactHeight;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    { id: 'home', label: t.nav.home, icon: <Home className="w-4 h-4" /> },
    {
      id: 'test_battery',
      label: t.nav.checks,
      icon: <Activity className="w-4 h-4" />,
      badge: `${completedTestsCount}/5`,
    },
    { id: 'dashboard', label: t.nav.progress, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'report', label: t.nav.report, icon: <FileText className="w-4 h-4" /> },
    { id: 'about', label: t.nav.about, icon: <Users className="w-4 h-4" /> },
  ];

  const handleMobileTabClick = (tab: AppTab) => {
    setMobileMenuOpen(false);
    onTabChange(tab);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#102438] text-slate-100 backdrop-blur-md border-b border-slate-700/70 shadow-sm safe-pt">
        <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-2">
          {/* Brand clickable to Home */}
          <button
            type="button"
            onClick={() => handleMobileTabClick('home')}
            className="flex items-center gap-2 text-left hover:opacity-90 transition-opacity cursor-pointer shrink-0 min-w-0"
          >
            <img
              src="./logo.png"
              alt="Parkinson's Intelligence"
              className="w-9 h-9 rounded-xl object-contain shadow-md shadow-teal-950/40 shrink-0"
            />
            <div className="min-w-0 hidden sm:block lg:block">
              <div className="text-xs font-bold text-white tracking-tight truncate max-w-[115px] xl:max-w-[165px]">
                {t.appName}
              </div>
            </div>
          </button>

          {/* Desktop/Tablet Navigation Tabs */}
          {!useCompactShell && (
            <nav
              aria-label="Primary sections"
              className="hidden md:flex items-center gap-0.5 xl:gap-1 bg-[#091523] p-1 rounded-xl border border-slate-700/70 shrink-0"
            >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`min-h-[36px] px-2 xl:px-3 py-1.5 rounded-lg text-[11px] xl:text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === item.id
                    ? 'bg-[#1B7890] text-white shadow'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-900/90 text-teal-200 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
          )}

          {/* Right Controls: Always-visible Language & Voice + Desktop extras + Mobile Collapsible Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Persistent Language Switcher */}
            <div
              className="flex items-center gap-0.5 bg-[#091523] p-1 rounded-xl border border-slate-700/70"
              role="group"
              aria-label={t.nav.languageLabel}
            >
              <Globe className="w-3.5 h-3.5 text-teal-300 mx-1 hidden sm:block" />
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    language === opt.code
                      ? 'bg-[#1B7890] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                  title={opt.nativeLabel}
                >
                  {opt.shortCode}
                </button>
              ))}
            </div>

            {/* Voice Assistance Toggle */}
            <button
              type="button"
              onClick={() => setVoiceEnabled(!voicePrefs.enabled)}
              className={`min-h-[40px] flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                voicePrefs.enabled
                  ? 'bg-[#1B7890] border-teal-400/50 text-white'
                  : 'bg-[#091523] border-slate-700/70 text-slate-300 hover:text-white'
              }`}
              title={t.voiceAssist.barTitle}
              aria-label={t.voiceAssist.toggleButton}
            >
              {voicePrefs.enabled ? (
                <Volume2 className="w-4 h-4 text-teal-200" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
              <span className="hidden 2xl:inline">{t.voiceAssist.toggleButton}</span>
            </button>

            {/* Desktop Help, Theme, View Toggle & Account */}
            <div className={`${useCompactShell ? 'hidden' : 'hidden md:flex'} items-center gap-1 xl:gap-1.5`}>
              <button
                type="button"
                onClick={onOpenHelp}
                aria-label={t.nav.help}
                title={t.nav.help}
                className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-teal-600/25 hover:bg-teal-600/40 border border-teal-400/40 text-teal-100 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-teal-300" />
                <span className="hidden 2xl:inline">{t.nav.help}</span>
              </button>

              <button
                type="button"
                onClick={onThemeToggle}
                aria-label={themeMode === 'dark' ? t.nav.bright : t.nav.dark}
                title={themeMode === 'dark' ? t.nav.bright : t.nav.dark}
                className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#091523] border border-slate-700/70 hover:border-teal-400/60 text-slate-100 transition-colors cursor-pointer"
              >
                {themeMode === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-300" />
                    <span className="hidden 2xl:inline">{t.nav.bright}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-teal-300" />
                    <span className="hidden 2xl:inline">{t.nav.dark}</span>
                  </>
                )}
              </button>

              {viewMode === 'reviewer' && (
                <>
                  {onOpenConsent && (
                    <button
                      type="button"
                      onClick={onOpenConsent}
                      className="hidden xl:flex min-h-[40px] items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-medium bg-[#091523] border border-slate-700/70 hover:border-teal-500/50 text-slate-200 transition-colors cursor-pointer"
                    >
                      <ShieldCheck
                        className={`w-3.5 h-3.5 ${activeConsent ? 'text-teal-400' : 'text-amber-400'}`}
                      />
                      <span>{t.nav.privacy}</span>
                    </button>
                  )}

                  <div className="hidden xl:flex min-h-[40px] items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] bg-[#091523] border border-slate-700/70 text-slate-300">
                    <Server className="w-3 h-3" />
                    <span
                      className={`w-2 h-2 rounded-full ${
                        pythonServiceStatus === 'online'
                          ? 'bg-emerald-400'
                          : pythonServiceStatus === 'checking'
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-slate-400'
                      }`}
                    />
                    <span className="font-mono">{pythonServiceStatus === 'online' ? 'API On' : 'Local'}</span>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={onViewModeToggle}
                aria-label={viewMode === 'user' ? t.nav.simpleView : t.nav.researchView}
                className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#091523] border border-slate-700/70 hover:border-teal-400/50 transition-colors cursor-pointer"
                title="Switch between everyday Simple View and detailed Research View"
              >
                {viewMode === 'user' ? (
                  <>
                    <User className="w-4 h-4 text-teal-400" />
                    <span className="hidden 2xl:inline text-slate-100">{t.nav.simpleView}</span>
                  </>
                ) : (
                  <>
                    <FlaskConical className="w-4 h-4 text-teal-300" />
                    <span className="hidden 2xl:inline text-teal-300">{t.nav.researchView}</span>
                  </>
                )}
              </button>

              {canInstall && (
                <button
                  type="button"
                  onClick={() => void promptInstall()}
                  className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/50 text-emerald-100 transition-colors cursor-pointer"
                  title="Install as App on this device"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="hidden 2xl:inline">Install App</span>
                </button>
              )}

              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label={at.signOutBtn}
                  className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#091523] border border-slate-700/70 hover:border-amber-400/60 text-slate-200 transition-colors cursor-pointer"
                  title={userName ? `${userName} — ${at.signOutBtn}` : at.signOutBtn}
                >
                  <LogOut className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden 2xl:inline">{at.signOutBtn}</span>
                </button>
              )}
            </div>

            {/* Collapsible Mobile / Compact-Height Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label="Menu"
              className={`${
                useCompactShell ? 'flex' : 'md:hidden flex'
              } min-h-[38px] min-w-[38px] px-2 py-1.5 rounded-xl bg-[#091523] border border-slate-700/80 text-slate-100 items-center justify-center cursor-pointer`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile / Compact-Height Drawer Menu */}
        {mobileMenuOpen && (
          <div
            className={`${
              useCompactShell ? 'block' : 'md:hidden block'
            } border-t border-slate-700/80 bg-[#0b1929] px-3 py-3 space-y-2.5`}
          >
            {userName && (
              <div className="text-xs font-semibold text-teal-300 px-1 truncate">
                {userName}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenHelp();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-teal-600/25 border border-teal-400/40 text-teal-100 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-teal-300" />
                <span>{t.nav.help}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onThemeToggle();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#091523] border border-slate-700 text-slate-100 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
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

              <button
                type="button"
                onClick={() => {
                  onViewModeToggle();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#091523] border border-slate-700 text-slate-100 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {viewMode === 'user' ? (
                  <>
                    <User className="w-4 h-4 text-teal-400" />
                    <span>{t.nav.simpleView}</span>
                  </>
                ) : (
                  <>
                    <FlaskConical className="w-4 h-4 text-teal-300" />
                    <span>{t.nav.researchView}</span>
                  </>
                )}
              </button>

              {onOpenConsent && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenConsent();
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-[#091523] border border-slate-700 text-slate-100 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck
                    className={`w-4 h-4 ${activeConsent ? 'text-teal-400' : 'text-amber-400'}`}
                  />
                  <span className="truncate">{t.nav.privacy}</span>
                </button>
              )}

              {canInstall && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void promptInstall();
                  }}
                  className="col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600/25 border border-emerald-400/50 text-emerald-100 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-emerald-300" />
                  <span>Install App</span>
                </button>
              )}

              {onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignOut();
                  }}
                  className="col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-[#091523] border border-slate-700 text-amber-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4 text-amber-300" />
                  <span>{at.signOutBtn}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Prominent Everyday Disclaimer Strip (hidden on very short landscape phones) */}
        <div className="landscape-hide bg-amber-50 dark:bg-amber-950/45 border-t border-amber-200 dark:border-amber-900/40 px-3 sm:px-4 py-0.5 text-center">
          <p className="text-[10px] text-amber-900 dark:text-amber-200/90 flex items-center justify-center gap-1.5 font-medium truncate">
            <ShieldAlert className="w-3 h-3 text-amber-700 dark:text-amber-400 shrink-0" />
            <span className="truncate">{t.disclaimer}</span>
          </p>
        </div>
      </header>

      {/* Fixed Thumb-Friendly Mobile & Compact-Height Bottom Navigation Bar */}
      <nav
        aria-label="Mobile sections"
        className={`${
          useCompactShell ? 'block' : 'md:hidden block'
        } fixed bottom-0 inset-x-0 z-50 bg-[#102438]/95 backdrop-blur-md border-t border-slate-700/80 safe-pb shadow-lg`}
      >
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleMobileTabClick(item.id)}
                className={`relative ${
                  device.isCompactHeight ? 'min-h-[42px] py-1 flex-row gap-1.5' : 'min-h-[50px] py-1.5 flex-col gap-0.5'
                } px-1 rounded-xl flex items-center justify-center text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1B7890] text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-full px-1">{item.label}</span>
                {item.badge && !device.isCompactHeight && (
                  <span className="absolute top-1 right-1.5 text-[9px] px-1 rounded-full bg-slate-950/85 text-teal-200 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
