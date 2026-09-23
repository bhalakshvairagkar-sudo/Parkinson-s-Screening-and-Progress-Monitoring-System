import React from 'react';
import { Activity, LayoutDashboard, FileText, Sliders, ShieldAlert, User, FlaskConical } from 'lucide-react';

export type AppTab = 'test_battery' | 'dashboard' | 'report';
export type ViewMode = 'user' | 'reviewer';

interface NavbarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  viewMode: ViewMode;
  onViewModeToggle: () => void;
  completedTestsCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeToggle,
  completedTestsCount,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/20">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-100 tracking-tight">NeuroScreen</span>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Research v1.1
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Multimodal Parkinsonian Pattern Screening & Monitoring
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <nav className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => onTabChange('test_battery')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-all ${
              activeTab === 'test_battery'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Test Battery</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
              {completedTestsCount}/5
            </span>
          </button>

          <button
            onClick={() => onTabChange('dashboard')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-all ${
              activeTab === 'dashboard'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Longitudinal Dashboard</span>
          </button>

          <button
            onClick={() => onTabChange('report')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-all ${
              activeTab === 'report'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Screening Report</span>
          </button>
        </nav>

        {/* Dual-View Toggle (User View vs Research / Reviewer View) */}
        <div className="flex items-center gap-3">
          <button
            onClick={onViewModeToggle}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
            title="Toggle between User View and Research / Reviewer View"
          >
            {viewMode === 'user' ? (
              <>
                <User className="w-3.5 h-3.5 text-indigo-400" />
                <span className="text-slate-300">User View</span>
                <span className="text-[10px] text-slate-500 font-mono">(Switch to Research)</span>
              </>
            ) : (
              <>
                <FlaskConical className="w-3.5 h-3.5 text-purple-400" />
                <span className="text-purple-300 font-semibold">Research / Reviewer View</span>
                <span className="text-[10px] text-slate-500 font-mono">(Switch to User)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Prominent Non-Diagnostic Ethical Disclaimer Strip */}
      <div className="bg-amber-950/40 border-t border-b border-amber-900/40 px-4 py-1 text-center">
        <p className="text-[11px] text-amber-300/90 flex items-center justify-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            <strong>Non-Diagnostic Research Notice:</strong> For investigational screening and longitudinal pattern tracking only. Not a medical diagnostic device.
          </span>
        </p>
      </div>
    </header>
  );
};
