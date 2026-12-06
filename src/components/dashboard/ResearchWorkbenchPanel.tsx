import React, { useState } from 'react';
import {
  Layers,
  Sliders,
  BarChart3,
  Cpu,
  Database,
  Play,
  MessageSquarePlus,
  Shield,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import type { FusedSessionAssessment, TestId } from '../../types';
import type {
  AssessmentSession,
  AuditEvent,
  ConsentRecord,
  DigitalBiomarker,
  ExplainabilityBundle,
  FusionModalityInput,
  Modality,
  MultimodalFusionBundle,
  ReviewerNote,
} from '../../core/types';
import { ALL_MODALITIES, fuseModalitiesV2 } from '../../core/fusion/fusionEngineV2';
import type { IntelligencePlatformContainer } from '../../adapters/futureUI/hooks';
import type { RunStatusResponse } from '../../api/schemas/pythonService';

interface ResearchWorkbenchPanelProps {
  currentAssessment: FusedSessionAssessment;
  platform?: IntelligencePlatformContainer;
  participantId: string;
  activeConsent?: ConsentRecord | null;
  activeV2Session?: AssessmentSession | null;
  fusionBundle?: MultimodalFusionBundle | null;
  explainabilityBundle?: ExplainabilityBundle | null;
  pythonServiceStatus?: 'checking' | 'online' | 'offline';
}

export const ResearchWorkbenchPanel: React.FC<ResearchWorkbenchPanelProps> = ({
  currentAssessment,
  platform,
  participantId,
  activeConsent,
  activeV2Session,
  fusionBundle,
  explainabilityBundle,
  pythonServiceStatus = 'offline',
}) => {
  // Interactive Noise & Missingness Simulator State (wired to fuseModalitiesV2)
  const [simVoiceSnr, setSimVoiceSnr] = useState<number>(24);
  const [simHandVisibility, setSimHandVisibility] = useState<number>(95);
  const [simGaitLandmarks, setSimGaitLandmarks] = useState<number>(90);
  const [simVoiceInvalid, setSimVoiceInvalid] = useState<boolean>(false);
  const [simGaitMissing, setSimGaitMissing] = useState<boolean>(false);

  // Biomarker filter
  const [biomarkerModalityFilter, setBiomarkerModalityFilter] = useState<Modality | 'all'>('all');

  // Optional FastAPI Remote Experiment Runner state
  const [evalRunning, setEvalRunning] = useState(false);
  const [evalResult, setEvalResult] = useState<RunStatusResponse | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);

  // Clinician Reviewer Notes & Audit Log state
  const [noteInput, setNoteInput] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [notes, setNotes] = useState<ReviewerNote[]>(() => {
    if (!platform || !activeConsent?.purposes.includes('clinician_review_sharing')) return [];
    try {
      return platform.governance.getReviewerNotesForParticipant({
        participantId,
        actorId: 'REVIEWER-LOCAL',
        actorRole: 'clinician',
      });
    } catch {
      return [];
    }
  });
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(() => {
    if (!platform) return [];
    try {
      return platform.governance.getAuditLog('admin').slice(0, 8);
    } catch {
      return [];
    }
  });

  // Run live fuseModalitiesV2 simulation from slider & toggle states
  const simConfidenceVoice = simVoiceInvalid
    ? 0.1
    : Math.max(0.05, Math.min(1.0, (simVoiceSnr - 5) / 20));
  const simConfidenceTremor = Math.max(0.05, Math.min(1.0, simHandVisibility / 100));
  const simConfidenceGait = Math.max(0.05, Math.min(1.0, simGaitLandmarks / 100));

  const simInputs: FusionModalityInput[] = [
    {
      modality: 'tremor',
      score: currentAssessment.modalityResults.tremor?.score ?? 40,
      confidence: simConfidenceTremor,
      qualityScore: simConfidenceTremor,
      qualityStatus:
        simConfidenceTremor >= 0.8
          ? 'HIGH_CONFIDENCE'
          : simConfidenceTremor >= 0.5
          ? 'ACCEPTABLE'
          : 'LOW_CONFIDENCE',
    },
    {
      modality: 'tapping',
      score: currentAssessment.modalityResults.tapping?.score ?? 50,
      confidence: currentAssessment.modalityResults.tapping?.confidence ?? 0.9,
      qualityScore: currentAssessment.modalityResults.tapping?.confidence ?? 0.9,
      qualityStatus: currentAssessment.modalityResults.tapping?.quality_status ?? 'HIGH_CONFIDENCE',
    },
    {
      modality: 'spiral',
      score: currentAssessment.modalityResults.spiral?.score ?? 45,
      confidence: currentAssessment.modalityResults.spiral?.confidence ?? 0.88,
      qualityScore: currentAssessment.modalityResults.spiral?.confidence ?? 0.88,
      qualityStatus: currentAssessment.modalityResults.spiral?.quality_status ?? 'HIGH_CONFIDENCE',
    },
    ...(simGaitMissing
      ? []
      : [
          {
            modality: 'gait' as Modality,
            score: currentAssessment.modalityResults.gait?.score ?? 50,
            confidence: simConfidenceGait,
            qualityScore: simConfidenceGait,
            qualityStatus: (simConfidenceGait >= 0.8
              ? 'HIGH_CONFIDENCE'
              : simConfidenceGait >= 0.5
              ? 'ACCEPTABLE'
              : 'LOW_CONFIDENCE') as FusionModalityInput['qualityStatus'],
          },
        ]),
    {
      modality: 'voice',
      // Simulate elevated distortion score when acoustic SNR degrades
      score: simVoiceInvalid || simVoiceSnr < 14
        ? 85
        : currentAssessment.modalityResults.voice?.score ?? 38,
      confidence: simConfidenceVoice,
      qualityScore: simConfidenceVoice,
      qualityStatus: simVoiceInvalid
        ? 'INVALID'
        : simConfidenceVoice >= 0.8
        ? 'HIGH_CONFIDENCE'
        : simConfidenceVoice >= 0.5
        ? 'ACCEPTABLE'
        : 'LOW_CONFIDENCE',
    },
  ];

  const simFusion = fuseModalitiesV2(simInputs, { minimumEligibleModalities: 2 });

  // Standardized V2 Biomarkers from session or empty fallback
  const sessionBiomarkers: DigitalBiomarker[] =
    platform && activeV2Session
      ? platform.biomarkers.getSessionBiomarkers(
          activeV2Session,
          biomarkerModalityFilter === 'all' ? undefined : biomarkerModalityFilter
        )
      : [];

  const datasets = platform ? platform.research.getDatasetRegistry() : [];
  const localModels = platform ? platform.research.getLocalModelRegistry() : [];

  const handleTriggerRemoteEval = async () => {
    if (!platform) return;
    setEvalRunning(true);
    setEvalError(null);
    const res = await platform.research.runRemoteEvaluation({
      dataset_id: 'synthetic_voice_repeated_v1',
      model_type: 'xgboost',
      split_strategy: 'participant_grouped_kfold',
      seed: 42,
      corruption_scenario: 'voice_low_snr',
    });
    setEvalRunning(false);
    if (res.ok && res.data) {
      setEvalResult(res.data);
    } else {
      setEvalError(
        res.error?.message ||
          'Python FastAPI Research Service offline (launch `uvicorn app.main:app` in `python-service/`).'
      );
    }
  };

  const handleSaveReviewerNote = () => {
    if (!platform) return;
    setNoteError(null);
    try {
      const saved = platform.governance.addReviewerNote({
        sessionId: activeV2Session?.id ?? currentAssessment.sessionId,
        participantId,
        authorId: 'REVIEWER-LOCAL',
        authorRole: 'clinician',
        note: noteInput,
        visibility: 'reviewer_only',
      });
      setNotes((prev) => [saved, ...prev]);
      setNoteInput('');
      setAuditEvents(platform.governance.getAuditLog('admin').slice(0, 8));
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Unable to save note.');
    }
  };

  const handleRefreshAudit = () => {
    if (!platform) return;
    try {
      setAuditEvents(platform.governance.getAuditLog('admin').slice(0, 8));
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: V2 3-Way Fusion Comparators + Uncertainty */}
      <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
              V2 Multimodal Fusion Comparators &amp; Reliability Audit
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Equal vs Linear vs Squared Confidence with strict INVALID exclusion, missing-modality renormalization &amp; uncertainty.
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-500/10 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 font-mono">
            Fusion v{fusionBundle?.primary.fusionVersion ?? currentAssessment.fusion_version}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
                <th className="py-2.5 px-3">Strategy</th>
                <th className="py-2.5 px-3">Score</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Uncertainty</th>
                <th className="py-2.5 px-3">Normalized Weights (T / Tp / Sp / G / V)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-mono tabular-nums">
              {fusionBundle
                ? (['equal', 'linear_confidence', 'squared_confidence'] as const).map((m) => {
                    const comp = fusionBundle.comparators[m];
                    return (
                      <tr key={m} className={m === 'squared_confidence' ? 'bg-teal-50/70 dark:bg-teal-500/5' : ''}>
                        <td className="py-2.5 px-3 text-[#102438] dark:text-slate-100 font-sans font-medium">
                          {m === 'equal'
                            ? 'Equal Weighting'
                            : m === 'linear_confidence'
                            ? 'Linear Confidence'
                            : 'Proposed Squared Confidence'}
                        </td>
                        <td className="py-2.5 px-3 text-base font-bold text-[#1B7890] dark:text-teal-300">
                          {comp.combinedScore ?? 'ABSTAINED'}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] uppercase text-slate-700 dark:text-slate-300">{comp.status}</td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{comp.uncertainty ?? '1.00'}</td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                          {ALL_MODALITIES.map((k) => `${((comp.modalityWeights[k] ?? 0) * 100).toFixed(0)}%`).join(' / ')}
                        </td>
                      </tr>
                    );
                  })
                : currentAssessment.baselineComparisons.map((b, idx) => (
                    <tr key={idx} className={b.method === 'squared_confidence' ? 'bg-teal-50/70 dark:bg-teal-500/5' : ''}>
                      <td className="py-2.5 px-3 text-[#102438] dark:text-slate-100 font-sans">{b.displayName}</td>
                      <td className="py-2.5 px-3 text-base font-bold text-[#1B7890] dark:text-teal-300">{b.score}</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{b.patternBand}</td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">—</td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                        {(['tremor', 'tapping', 'spiral', 'gait', 'voice'] as TestId[])
                          .map((k) => `${((b.modalityWeights[k] ?? 0) * 100).toFixed(0)}%`)
                          .join(' / ')}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        {fusionBundle && fusionBundle.primary.excludedModalities.length > 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/40 rounded-xl px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Excluded from active fusion: <strong>{fusionBundle.primary.excludedModalities.join(', ')}</strong> • Reason codes: <code className="text-[11px]">{fusionBundle.reasonCodes.join(', ')}</code>
            </span>
          </div>
        )}
      </div>

      {/* SECTION 2: Interactive Sensor Noise & Missingness Simulator (Powered by V2 Engine) */}
      <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
              Interactive Sensor Corruption &amp; Missingness Simulator (Live V2 Fusion)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Inject acoustic noise, lighting drops, INVALID voice gating, or missing gait to verify Squared Confidence vs Equal Weighting.
            </p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
            SYNTHETIC ABLATION SANDBOX
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#F4F7FA] dark:bg-[#09121e] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#102438] dark:text-slate-300 font-medium">Voice SNR</span>
              <span className="text-[#1B7890] dark:text-teal-300 font-mono tabular-nums">{simVoiceSnr} dB</span>
            </div>
            <input
              type="range"
              min="6"
              max="30"
              value={simVoiceSnr}
              onChange={(e) => setSimVoiceSnr(Number(e.target.value))}
              className="w-full accent-[#1B7890]"
            />
            <label className="flex items-center gap-2 text-[11px] text-amber-700 dark:text-amber-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={simVoiceInvalid}
                onChange={(e) => setSimVoiceInvalid(e.target.checked)}
                className="accent-amber-600 rounded"
              />
              Force Voice INVALID (Exclude)
            </label>
          </div>

          <div className="bg-[#F4F7FA] dark:bg-[#09121e] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#102438] dark:text-slate-300 font-medium">Hand Visibility</span>
              <span className="text-cyan-700 dark:text-cyan-300 font-mono tabular-nums">{simHandVisibility}%</span>
            </div>
            <input
              type="range"
              min="25"
              max="100"
              value={simHandVisibility}
              onChange={(e) => setSimHandVisibility(Number(e.target.value))}
              className="w-full accent-cyan-600"
            />
            <div className="text-[11px] text-slate-500 flex justify-between">
              <span>25% Occluded</span>
              <span>100% Clear</span>
            </div>
          </div>

          <div className="bg-[#F4F7FA] dark:bg-[#09121e] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-[#102438] dark:text-slate-300 font-medium">Gait Landmarks</span>
              <span className="text-sky-700 dark:text-sky-300 font-mono tabular-nums">{simGaitLandmarks}%</span>
            </div>
            <input
              type="range"
              min="25"
              max="100"
              value={simGaitLandmarks}
              onChange={(e) => setSimGaitLandmarks(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
            <label className="flex items-center gap-2 text-[11px] text-amber-700 dark:text-amber-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={simGaitMissing}
                onChange={(e) => setSimGaitMissing(e.target.checked)}
                className="accent-amber-600 rounded"
              />
              Simulate Missing Gait Modality
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center tabular-nums">
          {(['equal', 'linear_confidence', 'squared_confidence'] as const).map((m) => {
            const c = simFusion.comparators[m];
            const isProp = m === 'squared_confidence';
            return (
              <div
                key={m}
                className={`p-3.5 rounded-xl border ${
                  isProp
                    ? 'bg-teal-50 dark:bg-teal-500/10 border-teal-300 dark:border-teal-500/40'
                    : 'bg-[#F4F7FA] dark:bg-[#09121e] border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {m === 'equal'
                    ? 'Baseline 1 (Equal)'
                    : m === 'linear_confidence'
                    ? 'Baseline 2 (Linear)'
                    : 'Proposed (Squared Confidence)'}
                </div>
                <div className={`text-2xl font-bold mt-1 ${isProp ? 'text-[#1B7890] dark:text-teal-300' : 'text-[#102438] dark:text-slate-100'}`}>
                  {c.combinedScore ?? 'ABSTAINED'}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
                  Included: {c.includedModalities.length}/5 • Voice Wt: {((c.modalityWeights.voice ?? 0) * 100).toFixed(0)}%
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: Standardized 21+4 Biomarker Telemetry & Explainability Caveats */}
      <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Standardized Digital Biomarker Telemetry &amp; Explanations
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Attribution Method: <code className="text-[#1B7890] dark:text-teal-300">{explainabilityBundle?.attributionMethod ?? 'heuristic_linear_zscore'}</code> •{' '}
              SHAP Supported Locally: <strong>{explainabilityBundle?.supportsShap ? 'Yes' : 'No (Linear Z-Score Decomposition)'}</strong>
            </p>
          </div>

          <select
            aria-label="Filter biomarkers by modality"
            value={biomarkerModalityFilter}
            onChange={(e) => setBiomarkerModalityFilter(e.target.value as Modality | 'all')}
            className="bg-[#F4F7FA] dark:bg-[#09121e] border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-[#102438] dark:text-slate-200"
          >
            <option value="all">All Modalities</option>
            {ALL_MODALITIES.map((m) => (
              <option key={m} value={m}>
                {m.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-2 px-3">Biomarker ID</th>
                <th className="py-2 px-3">Value</th>
                <th className="py-2 px-3">Quality</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Provenance</th>
                <th className="py-2 px-3">Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 tabular-nums">
              {sessionBiomarkers.length > 0 ? (
                sessionBiomarkers.map((bm) => (
                  <tr key={bm.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2 px-3 font-mono text-[11px] text-[#1B7890] dark:text-teal-300">{bm.id}</td>
                    <td className="py-2 px-3 font-mono text-[#102438] dark:text-slate-100">
                      {bm.value !== null ? `${bm.value} ${bm.unit}` : 'null'}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300">{bm.qualityScore ?? '—'}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          bm.status === 'valid'
                            ? 'bg-emerald-100 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                            : bm.status === 'low_quality'
                            ? 'bg-amber-100 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-400'
                        }`}
                      >
                        {bm.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">{bm.provenance}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">{bm.algorithmVersion}</td>
                  </tr>
                ))
              ) : (
                currentAssessment.featureAttributions.map((attr, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2 px-3 font-mono text-[11px] text-[#1B7890] dark:text-teal-300">
                      {attr.modality}.{attr.featureKey}
                    </td>
                    <td className="py-2 px-3 font-mono text-[#102438] dark:text-slate-100">
                      {attr.value} {attr.unit}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300">Norm: {attr.referenceHealthy}</td>
                    <td className="py-2 px-3 font-mono text-xs text-slate-700 dark:text-slate-200">
                      {attr.contribution > 0 ? `+${attr.contribution}` : attr.contribution} pts ({attr.importancePercent}%)
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">derived</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                      v{currentAssessment.fusion_version}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 4: Dataset Registry, Model Registry & Optional Python FastAPI Runner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100 flex items-center gap-2">
              <Database className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
              Dataset &amp; Local Model Registry
            </h3>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {datasets.length} Datasets • {localModels.length} Local Models
            </span>
          </div>
          <div className="space-y-2.5 text-xs">
            {datasets.map((ds) => (
              <div key={ds.datasetId} className="bg-[#F4F7FA] dark:bg-[#09121e] p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#102438] dark:text-slate-200">{ds.name}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent">
                    {ds.modalitiesCovered.join(', ')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">{ds.notes}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
                Python Research Service Runner
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Status: <strong>{pythonServiceStatus.toUpperCase()}</strong> • Participant-Grouped CV + XGBoost TreeSHAP
              </p>
            </div>
            <button
              type="button"
              onClick={handleTriggerRemoteEval}
              disabled={evalRunning}
              className="py-1.5 px-3 rounded-lg bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
            >
              {evalRunning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Run Grouped CV
            </button>
          </div>

          {evalResult ? (
            <div className="bg-[#F4F7FA] dark:bg-[#09121e] border border-teal-300 dark:border-teal-500/30 rounded-xl p-4 space-y-2 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-[#1B7890] dark:text-teal-300 font-semibold">
                <span>{evalResult.run_id}</span>
                <span>Leakage Check: {evalResult.leakage_check_passed ? 'PASS' : 'FAIL'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] text-[#102438] dark:text-slate-300 pt-1">
                <div>ROC-AUC: {evalResult.metrics.roc_auc}</div>
                <div>F1: {evalResult.metrics.f1_score}</div>
                <div>Brier: {evalResult.metrics.brier_score}</div>
                <div>Sens: {evalResult.metrics.sensitivity}</div>
                <div>Spec: {evalResult.metrics.specificity}</div>
                <div>Sq MAE: {evalResult.metrics.ablation_squared_mae}</div>
              </div>
            </div>
          ) : evalError ? (
            <div className="bg-[#F4F7FA] dark:bg-[#09121e] border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <div className="font-semibold text-amber-700 dark:text-amber-300">Offline Graceful Fallback Active</div>
              <p>{evalError}</p>
            </div>
          ) : (
            <div className="bg-[#F4F7FA] dark:bg-[#09121e] border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs text-slate-600 dark:text-slate-400">
              Click <strong>Run Grouped CV</strong> to evaluate <code>StratifiedGroupKFold</code> and corruption ablation via FastAPI (<code>python-service/</code>). Main browser screening runs offline even if disconnected.
            </div>
          )}
        </div>
      </div>

      {/* SECTION 5: Clinician Reviewer Notes & Governance Audit Trail */}
      {platform && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3 shadow-sm">
            <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100 flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
              Consent-Gated Reviewer Notes ({participantId})
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add contextual review note (requires clinician_review_sharing consent)"
                className="flex-1 px-3 py-2 rounded-xl bg-[#F4F7FA] dark:bg-[#09121e] border border-slate-300 dark:border-slate-700 text-xs text-[#102438] dark:text-slate-200"
              />
              <button
                type="button"
                onClick={handleSaveReviewerNote}
                className="px-3.5 py-2 rounded-xl bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs font-semibold"
              >
                Save Note
              </button>
            </div>
            {noteError && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">{noteError}</p>
            )}
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {notes.length === 0 ? (
                <p className="text-xs text-slate-500">No authorized reviewer notes recorded.</p>
              ) : (
                notes.map((n) => (
                  <div key={n.id} className="bg-[#F4F7FA] dark:bg-[#09121e] p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                    <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                      <span>{n.authorId}</span>
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-[#102438] dark:text-slate-200 mt-1">{n.note}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#102438] dark:text-slate-100 flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
                Governance Audit Trail (Latest Events)
              </h3>
              <button
                type="button"
                onClick={handleRefreshAudit}
                className="text-[11px] text-[#1B7890] dark:text-teal-300 hover:underline"
              >
                Refresh
              </button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto font-mono text-[11px]">
              {auditEvents.length === 0 ? (
                <p className="text-xs text-slate-500 font-sans">No audit events recorded yet.</p>
              ) : (
                auditEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between bg-[#F4F7FA] dark:bg-[#09121e] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800/80"
                  >
                    <span className="text-[#102438] dark:text-slate-300 truncate">{ev.action}</span>
                    <span
                      className={
                        ev.outcome === 'allowed' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-rose-600 dark:text-rose-400 font-semibold'
                      }
                    >
                      {ev.outcome.toUpperCase()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
