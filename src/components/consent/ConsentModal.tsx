import React, { useState } from 'react';
import { Shield, AlertCircle, Lock, Check, Trash2, X } from 'lucide-react';
import type { ConsentPurpose, ConsentRecord } from '../../core/types';

interface ConsentModalProps {
  isOpen: boolean;
  participantId: string;
  activeConsent: ConsentRecord | null;
  onConsent: (purposes: ConsentPurpose[], scope: ConsentRecord['scope']) => void;
  onRevokeConsent?: () => void;
  onDeleteParticipantData?: () => void;
  onClose?: () => void;
}

const PURPOSE_OPTIONS: {
  id: ConsentPurpose;
  label: string;
  desc: string;
  required?: boolean;
}[] = [
  {
    id: 'local_screening_assessment',
    label: 'Local Browser Screening Assessment (Required)',
    desc: 'Process webcam/canvas/audio streams locally in memory to compute motor and vocal biomarkers.',
    required: true,
  },
  {
    id: 'longitudinal_feature_storage',
    label: 'Longitudinal Derived Feature Storage',
    desc: 'Save derived numerical scores and baseline statistics locally (never stores raw video or audio).',
  },
  {
    id: 'clinician_review_sharing',
    label: 'Clinician / Reviewer View Sharing',
    desc: 'Allow authorized Reviewer View notes and session inspection within this workspace.',
  },
  {
    id: 'pseudonymous_research_export',
    label: 'Pseudonymous Research Telemetry Export',
    desc: 'Include derived anonymized biomarkers in structured report exports and fusion ablation checks.',
  },
];

export const ConsentModal: React.FC<ConsentModalProps> = ({
  isOpen,
  participantId,
  activeConsent,
  onConsent,
  onRevokeConsent,
  onDeleteParticipantData,
  onClose,
}) => {
  const [selectedPurposes, setSelectedPurposes] = useState<ConsentPurpose[]>(
    activeConsent?.purposes ?? [
      'local_screening_assessment',
      'longitudinal_feature_storage',
      'clinician_review_sharing',
      'pseudonymous_research_export',
    ]
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!isOpen) return null;

  const togglePurpose = (id: ConsentPurpose, required?: boolean) => {
    if (required) return;
    setSelectedPurposes((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const derivedScope: ConsentRecord['scope'] = selectedPurposes.includes('clinician_review_sharing')
    ? 'clinician_shared'
    : selectedPurposes.includes('pseudonymous_research_export')
    ? 'research_derived'
    : 'local_only';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-modal-title"
    >
      <div className="bg-white dark:bg-[#0e1928] border border-slate-200 dark:border-slate-700/80 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#102438] p-5 sm:p-6 border-b border-slate-700/80 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-teal-500/15 border border-teal-400/30 rounded-xl text-teal-300">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="consent-modal-title" className="text-lg font-bold text-white">
                  Informed Consent &amp; Data Governance
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-teal-300 border border-slate-700">
                  {participantId}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Parkinson&apos;s Intelligence V2 • Research Screening &amp; Longitudinal Monitoring
              </p>
            </div>
          </div>

          {activeConsent && onClose && (
            <button
              onClick={onClose}
              aria-label="Close privacy and consent modal"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {/* Essential Non-Diagnostic Framing Alert */}
          <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 p-4 rounded-xl flex items-start gap-3 text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-900 dark:text-amber-300">
                Research &amp; Educational Screening Only — Not a Medical Diagnosis
              </p>
              <p className="text-slate-700 dark:text-slate-300 text-[11px] leading-normal">
                Evaluates candidate motor and acoustic screening patterns relative to your personal baseline. It is <strong>NOT</strong> a diagnostic medical device and never recommends medication or treatment. Discuss health concerns with a qualified clinician.
              </p>
            </div>
          </div>

          {/* Privacy & Media Minimization Architecture */}
          <div className="bg-[#F4F7FA] dark:bg-[#09121e] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center gap-2 text-[#1B7890] dark:text-teal-300 font-semibold text-xs">
              <Lock className="w-4 h-4" />
              Local Signal Processing &amp; Data Minimization (Raw Media Retained: No)
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
              Webcam frames and microphone buffers remain in browser memory during feature extraction and are discarded immediately afterward. Only derived biomarkers, quality flags, and consent metadata are stored under your pseudonymous ID.
            </p>
          </div>

          {/* Granular Consent Scopes */}
          <div className="space-y-2">
            <h3 className="font-semibold text-[#102438] dark:text-slate-200 text-xs">
              Select Active Consent Purposes:
            </h3>
            <div className="space-y-2">
              {PURPOSE_OPTIONS.map((opt) => {
                const checked = selectedPurposes.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                      opt.required ? 'cursor-default' : 'cursor-pointer hover:border-teal-500/50'
                    } ${
                      checked
                        ? 'bg-teal-50 dark:bg-teal-950/25 border-teal-300 dark:border-teal-500/40'
                        : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={opt.required}
                      onChange={() => togglePurpose(opt.id, opt.required)}
                      className="mt-0.5 rounded border-slate-400 dark:border-slate-700 accent-[#1B7890]"
                    />
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-[#102438] dark:text-slate-200">{opt.label}</div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">{opt.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Revocation & Deletion Section (when consent is active) */}
          {activeConsent && (
            <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">
                  Active Consent ID: <strong className="font-mono text-[#102438] dark:text-slate-200">{activeConsent.id}</strong> ({activeConsent.scope})
                </span>
                <span className="text-slate-500">
                  Granted {new Date(activeConsent.grantedAt).toLocaleDateString()}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onRevokeConsent && (
                  <button
                    type="button"
                    onClick={onRevokeConsent}
                    className="py-1.5 px-3 rounded-lg bg-amber-100 dark:bg-amber-500/10 hover:bg-amber-200 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30 text-[11px] font-medium transition-colors"
                  >
                    Revoke Active Consent
                  </button>
                )}

                {onDeleteParticipantData && !confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="py-1.5 px-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30 text-[11px] font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Participant Local Data
                  </button>
                )}

                {onDeleteParticipantData && confirmDelete && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onDeleteParticipantData();
                      }}
                      className="py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold"
                    >
                      Confirm Permanent Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="py-1.5 px-2.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#F4F7FA] dark:bg-[#09121e] p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-slate-600 dark:text-slate-400">
            Scope: <strong className="font-mono text-[#1B7890] dark:text-teal-300">{derivedScope}</strong> • Participation is voluntary.
          </span>
          <button
            type="button"
            onClick={() => onConsent(selectedPurposes, derivedScope)}
            className="py-2.5 px-5 bg-[#1B7890] hover:bg-[#20A6A0] text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-teal-900/20 transition-all"
          >
            <Check className="w-4 h-4" />
            {activeConsent ? 'Update Consent Preferences' : 'I Understand & Begin Protocol'}
          </button>
        </div>
      </div>
    </div>
  );
};
