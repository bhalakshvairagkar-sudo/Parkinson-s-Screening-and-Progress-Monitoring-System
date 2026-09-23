import React, { useState } from 'react';
import {
  TrendingUp,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  User,
  ShieldAlert,
  Calendar,
  Layers,
  BarChart3,
  HelpCircle,
  Activity,
  ArrowRight,
  Info,
} from 'lucide-react';
import { FusedSessionAssessment, FusionMethod, LongitudinalSessionSummary, PatternBand, TestId } from '../../types';
import { computeFusionWeights } from '../../engine/confidenceGating';
import { formatPatternBandLabel } from '../../engine/fusionEngine';

interface ProgressDashboardProps {
  currentAssessment: FusedSessionAssessment | null;
  historySummaries: LongitudinalSessionSummary[];
  viewMode: 'user' | 'reviewer';
  onSelectSession?: (sessionId: string) => void;
  onGoToTest?: () => void;
}

export const ProgressDashboard: React.FC<ProgressDashboardProps> = ({
  currentAssessment,
  historySummaries,
  viewMode,
  onGoToTest,
}) => {
  // Simulator state for Research/Reviewer view
  const [simVoiceSnr, setSimVoiceSnr] = useState<number>(24);
  const [simHandVisibility, setSimHandVisibility] = useState<number>(95);
  const [simGaitLandmarks, setSimGaitLandmarks] = useState<number>(90);
  const [selectedMethod, setSelectedMethod] = useState<FusionMethod>('squared_confidence');

  if (!currentAssessment) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center max-w-xl mx-auto my-12 space-y-4">
        <div className="w-16 h-16 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center mx-auto text-indigo-400">
          <Activity className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-100">No Assessment Session Completed Yet</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Complete the 5 screening tests (Tremor, Tapping, Spiral, Gait, and Voice) to generate your first Multimodal Pattern Score and longitudinal record.
        </p>
        <button
          onClick={onGoToTest}
          className="py-2.5 px-6 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-indigo-600/30 transition-all inline-flex items-center gap-2"
        >
          Begin Test Battery
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const score = currentAssessment.patternScore;
  const band = currentAssessment.patternBand;

  // Simulator dynamic recalculation for Research View
  const simConfidenceVoice = Math.max(0.05, Math.min(1.0, (simVoiceSnr - 5) / 20));
  const simConfidenceTremor = Math.max(0.05, Math.min(1.0, simHandVisibility / 100));
  const simConfidenceGait = Math.max(0.05, Math.min(1.0, simGaitLandmarks / 100));

  const simConfidences: Record<TestId, number> = {
    tremor: simConfidenceTremor,
    tapping: currentAssessment.modalityResults.tapping?.confidence ?? 0.9,
    spiral: currentAssessment.modalityResults.spiral?.confidence ?? 0.88,
    gait: simConfidenceGait,
    voice: simConfidenceVoice,
  };

  const simScores: Record<TestId, number> = {
    tremor: currentAssessment.modalityResults.tremor?.score ?? 40,
    tapping: currentAssessment.modalityResults.tapping?.score ?? 50,
    spiral: currentAssessment.modalityResults.spiral?.score ?? 45,
    gait: currentAssessment.modalityResults.gait?.score ?? 50,
    voice: currentAssessment.modalityResults.voice?.score ?? 40,
  };

  const activeKeys: TestId[] = ['tremor', 'tapping', 'spiral', 'gait', 'voice'];
  const simWeightsEqual = computeFusionWeights(simConfidences, activeKeys, 'equal');
  const simWeightsLinear = computeFusionWeights(simConfidences, activeKeys, 'linear_confidence');
  const simWeightsSquared = computeFusionWeights(simConfidences, activeKeys, 'squared_confidence');

  const calcScore = (w: Record<TestId, number>) =>
    Math.round(activeKeys.reduce((acc, k) => acc + (w[k] || 0) * (simScores[k] || 0), 0));

  const simScoreEqual = calcScore(simWeightsEqual);
  const simScoreLinear = calcScore(simWeightsLinear);
  const simScoreSquared = calcScore(simWeightsSquared);

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 py-6">
      {/* View Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-3xl">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              {viewMode === 'user' ? 'Participant Dashboard' : 'Research & Reviewer Analytics'}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
              Session: {currentAssessment.sessionId}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">
            {viewMode === 'user' ? 'Longitudinal Progress & Pattern Summary' : 'Multimodal Fusion & Reliability Engine'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {viewMode === 'user'
              ? 'Tracking motor and vocal pattern indicators across time without diagnostic claims.'
              : 'Empirical validation of confidence-gated fusion baselines and feature attributions.'}
          </p>
        </div>

        {/* Primary Multimodal Pattern Score Badge */}
        <div className="bg-slate-950 border border-slate-800 p-4 rounded-2xl flex items-center gap-5 shrink-0">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Multimodal Pattern Score</div>
            <div className="text-3xl font-extrabold text-indigo-400">{score} <span className="text-sm font-normal text-slate-500">/ 100</span></div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Band: <span className="font-semibold text-slate-200">{formatPatternBandLabel(band)}</span>
            </div>
          </div>
          <div className="h-10 w-[1px] bg-slate-800" />
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Reliability Index</div>
            <div className="text-2xl font-bold text-emerald-400">{currentAssessment.systemReliabilityScore}%</div>
            <div className="text-[10px] text-slate-500">Confidence: {currentAssessment.overallConfidence}</div>
          </div>
        </div>
      </div>

      {/* VIEW MODE 1: USER VIEW */}
      {viewMode === 'user' && (
        <div className="space-y-6">
          {/* Longitudinal Trend Chart Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-indigo-400" />
                <h3 className="text-sm font-semibold text-slate-200">Longitudinal Pattern Trend Over Time</h3>
              </div>
              <span className="text-xs text-slate-400">
                {historySummaries.length} Recorded Sessions
              </span>
            </div>

            {/* Sparkline / Bar Chart */}
            <div className="h-44 flex items-end gap-6 bg-slate-950/60 p-4 rounded-2xl border border-slate-800/80">
              {historySummaries.map((item, idx) => {
                const heightPercent = Math.max(15, Math.min(100, item.patternScore));
                const isCurrent = item.sessionId === currentAssessment.sessionId;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <div className="text-xs font-mono font-semibold text-slate-300">{item.patternScore}</div>
                    <div
                      className={`w-full max-w-[48px] rounded-t-lg transition-all ${
                        isCurrent
                          ? 'bg-gradient-to-t from-indigo-600 to-purple-500 shadow-lg shadow-indigo-500/20'
                          : 'bg-slate-800 hover:bg-slate-700'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                    <div className="text-[11px] text-slate-400 font-mono">{item.date}</div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 text-center">
              Scores represent relative computational pattern intensity across sessions. Stability over time indicates consistent motor performance.
            </p>
          </div>

          {/* Test Completion Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {(['tremor', 'tapping', 'spiral', 'gait', 'voice'] as TestId[]).map((tid) => {
              const res = currentAssessment.modalityResults[tid];
              return (
                <div key={tid} className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="capitalize font-semibold text-slate-300">{tid} Test</span>
                    {res ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    )}
                  </div>
                  <div className="text-2xl font-bold text-slate-100">
                    {res ? res.score : '—'} <span className="text-xs font-normal text-slate-500">/ 100</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Confidence: <span className="font-medium text-slate-300">{res ? res.confidence : 'N/A'}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Non-Diagnostic Physical Activity Encouragement */}
          <div className="bg-gradient-to-r from-indigo-950/40 via-slate-900 to-purple-950/40 border border-slate-800 p-6 rounded-3xl space-y-3">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Info className="w-4 h-4 text-indigo-400" />
              General Motor Wellness & Activity Recommendations
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Regular physical exercise, hand coordination routines (such as typing, puzzle-solving, or drawing), and vocal resonance exercises are beneficial for maintaining neuromuscular dexterity. Consult your healthcare professional for personalized medical advice.
            </p>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: RESEARCH / REVIEWER VIEW */}
      {viewMode === 'reviewer' && (
        <div className="space-y-6">
          {/* SECTION 1: 3-Way Fusion Ablation Baselines Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-purple-400" />
                  3-Way Multimodal Fusion Ablation Baselines
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Direct evaluation of the central research question: Equal vs Linear vs Squared Confidence.
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-300 border border-purple-500/30 font-mono">
                Fusion v{currentAssessment.fusion_version}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4">Fusion Strategy</th>
                    <th className="py-3 px-4">Mathematical Formulation</th>
                    <th className="py-3 px-4">Pattern Score</th>
                    <th className="py-3 px-4">Assigned Band</th>
                    <th className="py-3 px-4">Key Characteristic</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {currentAssessment.baselineComparisons.map((b, idx) => (
                    <tr
                      key={idx}
                      className={b.method === 'squared_confidence' ? 'bg-indigo-500/5 font-medium' : ''}
                    >
                      <td className="py-3 px-4 text-slate-200">
                        {b.displayName}
                        {b.method === 'squared_confidence' && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-sans">
                            Proposed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-indigo-300/90">{b.formula}</td>
                      <td className="py-3 px-4 text-base font-bold text-slate-100">{b.score}</td>
                      <td className="py-3 px-4 font-sans text-slate-300">{b.patternBand}</td>
                      <td className="py-3 px-4 font-sans text-slate-400 text-[11px]">{b.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 2: Interactive Sensor Noise Sensitivity Simulator */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-400" />
                  Interactive Sensor Noise Sensitivity Simulator
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Simulate degraded environmental sensors to empirically test why Squared Confidence fusion protects score stability.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              {/* Slider 1: Voice SNR */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Voice SNR (Acoustic Noise)</span>
                  <span className="text-indigo-400 font-mono">{simVoiceSnr} dB</span>
                </div>
                <input
                  type="range"
                  min="6"
                  max="30"
                  value={simVoiceSnr}
                  onChange={(e) => setSimVoiceSnr(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
                <div className="text-[11px] text-slate-500 flex justify-between">
                  <span>6 dB (Severe Noise)</span>
                  <span>30 dB (Studio Clean)</span>
                </div>
              </div>

              {/* Slider 2: Hand Tracking Visibility */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Hand Tracking Lighting</span>
                  <span className="text-purple-400 font-mono">{simHandVisibility}%</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="100"
                  value={simHandVisibility}
                  onChange={(e) => setSimHandVisibility(Number(e.target.value))}
                  className="w-full accent-purple-500"
                />
                <div className="text-[11px] text-slate-500 flex justify-between">
                  <span>30% (Dark / Occluded)</span>
                  <span>100% (Ideal)</span>
                </div>
              </div>

              {/* Slider 3: Gait Landmark Tracking */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Gait Full-Body Visibility</span>
                  <span className="text-blue-400 font-mono">{simGaitLandmarks}%</span>
                </div>
                <input
                  type="range"
                  min="40"
                  max="100"
                  value={simGaitLandmarks}
                  onChange={(e) => setSimGaitLandmarks(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
                <div className="text-[11px] text-slate-500 flex justify-between">
                  <span>40% (Truncated Frame)</span>
                  <span>100% (Full Body)</span>
                </div>
              </div>
            </div>

            {/* Live Comparison Output from Simulation */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
                <div className="text-[11px] text-slate-400">Baseline 1 (Equal Weighting)</div>
                <div className="text-2xl font-bold text-slate-200 mt-1">{simScoreEqual}</div>
                <div className="text-[10px] text-rose-400 mt-0.5">Vulnerable to noisy inputs</div>
              </div>
              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
                <div className="text-[11px] text-slate-400">Baseline 2 (Linear Confidence)</div>
                <div className="text-2xl font-bold text-slate-200 mt-1">{simScoreLinear}</div>
                <div className="text-[10px] text-amber-400 mt-0.5">Partial noise suppression</div>
              </div>
              <div className="p-3 bg-indigo-500/10 rounded-xl border border-indigo-500/30">
                <div className="text-[11px] text-indigo-300 font-medium">Proposed (Squared Confidence)</div>
                <div className="text-2xl font-bold text-indigo-400 mt-1">{simScoreSquared}</div>
                <div className="text-[10px] text-emerald-400 mt-0.5">Accelerated down-weighting</div>
              </div>
            </div>
          </div>

          {/* SECTION 3: Raw 21 Motor & Vocal Features + Quality Telemetry Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  21 Motor/Vocal Features & Signal Quality Indicators
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Extracted computational features with algorithm versioning, healthy reference bounds, and quality metrics.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400">
                Feature v{currentAssessment.fusion_version}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Modality</th>
                    <th className="py-2.5 px-3">Feature Name</th>
                    <th className="py-2.5 px-3">Measured Value</th>
                    <th className="py-2.5 px-3">Reference Norm</th>
                    <th className="py-2.5 px-3">Attribution Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {currentAssessment.featureAttributions.map((attr, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 px-3 uppercase text-[10px] font-semibold tracking-wider text-slate-400">
                        {attr.modality}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200 font-medium">{attr.displayName}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-100">
                        {attr.value} {attr.unit}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-400">{attr.referenceHealthy}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-xs font-semibold ${
                              attr.contribution > 0 ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {attr.contribution > 0 ? `+${attr.contribution}` : attr.contribution} pts
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            ({attr.importancePercent}%)
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
