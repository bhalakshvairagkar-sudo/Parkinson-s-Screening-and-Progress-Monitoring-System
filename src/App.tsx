import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Activity,
  Hand,
  PenTool,
  Footprints,
  Mic,
  CheckCircle2,
  Play,
  RotateCcw,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { Navbar, AppTab, ViewMode } from './components/navigation/Navbar';
import { ConsentModal } from './components/consent/ConsentModal';
import { ProgressDashboard } from './components/dashboard/ProgressDashboard';
import { ScreeningReportGenerator } from './components/report/ScreeningReportGenerator';

import { HandTremorAnalyzer } from './modules/tremor/HandTremorAnalyzer';
import { FingerTappingAnalyzer } from './modules/tapping/FingerTappingAnalyzer';
import { SpiralDrawingAnalyzer } from './modules/spiral/SpiralDrawingAnalyzer';
import { GaitAnalyzer } from './modules/gait/GaitAnalyzer';
import { VoiceAnalyzer } from './modules/voice/VoiceAnalyzer';

import { FusedSessionAssessment, LongitudinalSessionSummary, TestId, TestResult } from './types';
import { fuseAssessments } from './engine/fusionEngine';
import { getLongitudinalSummaries, loadAllSessionAssessments, saveSessionAssessment } from './engine/storage';

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('test_battery');
  const [viewMode, setViewMode] = useState<ViewMode>('user');
  const [hasConsented, setHasConsented] = useState<boolean>(false);
  const [activeTest, setActiveTest] = useState<TestId>('tremor');

  // Modality test results
  const [modalityResults, setModalityResults] = useState<Partial<Record<TestId, TestResult>>>({});
  const [currentAssessment, setCurrentAssessment] = useState<FusedSessionAssessment | null>(null);
  const [historySummaries, setHistorySummaries] = useState<LongitudinalSessionSummary[]>([]);

  // Initialize storage
  useEffect(() => {
    const historical = loadAllSessionAssessments();
    if (historical.length > 0) {
      setCurrentAssessment(historical[0]);
      setModalityResults(historical[0].modalityResults);
    }
    setHistorySummaries(getLongitudinalSummaries());
  }, []);

  // Update fused assessment whenever tests change
  const handleTestComplete = (result: TestResult) => {
    const updated = { ...modalityResults, [result.testId]: result };
    setModalityResults(updated);

    const fused = fuseAssessments(updated, 'squared_confidence');
    setCurrentAssessment(fused);
    saveSessionAssessment(fused);
    setHistorySummaries(getLongitudinalSummaries());

    // Check if all 5 completed
    const completedCount = Object.keys(updated).length;
    if (completedCount === 5) {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    }
  };

  const handleRunFullBenchmark = () => {
    // Instantly loads all 5 calibrated benchmark test results
    const seeded = loadAllSessionAssessments()[0];
    if (seeded) {
      setModalityResults(seeded.modalityResults);
      setCurrentAssessment(seeded);
      saveSessionAssessment(seeded);
      setHistorySummaries(getLongitudinalSummaries());
      confetti({ particleCount: 50, spread: 60 });
    }
  };

  const handleResetSession = () => {
    setModalityResults({});
    setActiveTest('tremor');
  };

  const completedCount = Object.keys(modalityResults).length;

  const testTabs: { id: TestId; name: string; icon: React.ReactNode; desc: string }[] = [
    {
      id: 'tremor',
      name: 'Hand Tremor',
      icon: <Activity className="w-4 h-4 text-indigo-400" />,
      desc: '10s Postural Hold',
    },
    {
      id: 'tapping',
      name: 'Finger Tapping',
      icon: <Hand className="w-4 h-4 text-purple-400" />,
      desc: 'Amplitude Decrement',
    },
    {
      id: 'spiral',
      name: 'Spiral Drawing',
      icon: <PenTool className="w-4 h-4 text-pink-400" />,
      desc: 'Radial Deviation & Jerk',
    },
    {
      id: 'gait',
      name: 'Gait Analysis',
      icon: <Footprints className="w-4 h-4 text-blue-400" />,
      desc: 'Video Upload / Arm Swing',
    },
    {
      id: 'voice',
      name: 'Voice Analysis',
      icon: <Mic className="w-4 h-4 text-emerald-400" />,
      desc: 'Jitter, Shimmer & SNR',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Informed Consent Modal */}
      <ConsentModal isOpen={!hasConsented} onConsent={() => setHasConsented(true)} />

      {/* Main Navbar */}
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        viewMode={viewMode}
        onViewModeToggle={() => setViewMode((m) => (m === 'user' ? 'reviewer' : 'user'))}
        completedTestsCount={completedCount}
      />

      {/* Sub-Header / Quick Action Bar */}
      <div className="bg-slate-900/60 border-b border-slate-800/80 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-400">Battery Status:</span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className={`w-2.5 h-2.5 rounded-full transition-all ${
                    idx <= completedCount ? 'bg-indigo-500 shadow-sm shadow-indigo-500/50' : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
            <span className="font-semibold text-slate-200">{completedCount} of 5 Completed</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRunFullBenchmark}
              className="py-1 px-3 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1.5 transition-colors font-medium"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              Load Full 5-Modality Benchmark
            </button>

            {completedCount > 0 && (
              <button
                onClick={handleResetSession}
                className="py-1 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                Reset Current
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Body Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {/* TAB 1: TEST BATTERY */}
        {activeTab === 'test_battery' && (
          <div className="space-y-6">
            {/* Test Selector Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-slate-900/60 p-2 rounded-2xl border border-slate-800">
              {testTabs.map((t) => {
                const isCompleted = modalityResults[t.id] !== undefined;
                const isActive = activeTest === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTest(t.id)}
                    className={`p-3 rounded-xl text-left transition-all relative border ${
                      isActive
                        ? 'bg-slate-800 border-indigo-500/50 shadow-md'
                        : 'bg-slate-950/40 border-transparent hover:bg-slate-850'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        {t.icon}
                        <span className="text-xs font-bold text-slate-200">{t.name}</span>
                      </div>
                      {isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{t.desc}</p>
                    {isCompleted && (
                      <span className="text-[10px] font-mono text-indigo-300 font-semibold block mt-1">
                        Score: {modalityResults[t.id]?.score}/100
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Test Component Container */}
            <div className="mt-4">
              {activeTest === 'tremor' && <HandTremorAnalyzer onComplete={handleTestComplete} />}
              {activeTest === 'tapping' && <FingerTappingAnalyzer onComplete={handleTestComplete} />}
              {activeTest === 'spiral' && <SpiralDrawingAnalyzer onComplete={handleTestComplete} />}
              {activeTest === 'gait' && <GaitAnalyzer onComplete={handleTestComplete} />}
              {activeTest === 'voice' && <VoiceAnalyzer onComplete={handleTestComplete} />}
            </div>

            {/* Quick Completion Footer */}
            {completedCount > 0 && (
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      Active Multimodal Pattern Score: {currentAssessment?.patternScore ?? '—'} / 100
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Band: {currentAssessment ? currentAssessment.patternBand : 'Pending'} • Confidence: {currentAssessment?.overallConfidence ?? '—'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('dashboard')}
                    className="py-2 px-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition-all"
                  >
                    View Longitudinal Dashboard
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setActiveTab('report')}
                    className="py-2 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
                  >
                    Generate Report
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LONGITUDINAL DASHBOARD */}
        {activeTab === 'dashboard' && (
          <ProgressDashboard
            currentAssessment={currentAssessment}
            historySummaries={historySummaries}
            viewMode={viewMode}
            onGoToTest={() => setActiveTab('test_battery')}
          />
        )}

        {/* TAB 3: SCREENING REPORT */}
        {activeTab === 'report' && currentAssessment && (
          <ScreeningReportGenerator assessment={currentAssessment} />
        )}

        {activeTab === 'report' && !currentAssessment && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center max-w-lg mx-auto my-12 space-y-3">
            <AlertCircle className="w-12 h-12 text-indigo-400 mx-auto" />
            <h3 className="text-lg font-bold text-slate-200">Report Requires Completed Tests</h3>
            <p className="text-xs text-slate-400">
              Please execute at least one test from the Test Battery to compile a screening report.
            </p>
            <button
              onClick={() => setActiveTab('test_battery')}
              className="py-2 px-5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-xl mt-2"
            >
              Go to Test Battery
            </button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-800 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 space-y-1">
          <p>
            AI-Based Multimodal Parkinsonian Pattern Screening and Longitudinal Monitoring System • College Semester Research Project
          </p>
          <p className="text-[11px] text-slate-600">
            Research and educational decision-support tool. Not approved as a medical diagnostic device.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
