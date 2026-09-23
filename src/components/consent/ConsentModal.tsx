import React from 'react';
import { Shield, AlertCircle, Eye, Lock, Check } from 'lucide-react';

interface ConsentModalProps {
  isOpen: boolean;
  onConsent: () => void;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({ isOpen, onConsent }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-950/80 via-slate-900 to-purple-950/80 p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-500/20 border border-indigo-500/30 rounded-2xl text-indigo-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-100">
                Informed Consent & Protocol Onboarding
              </h2>
              <p className="text-xs text-indigo-300">
                AI-Based Multimodal Parkinsonian Pattern Screening & Monitoring
              </p>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-300 leading-relaxed">
          {/* Essential Framing Alert */}
          <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl flex items-start gap-3 text-amber-200">
            <AlertCircle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-300">Research Screening & Educational Purpose Only</p>
              <p className="text-slate-300 text-[11px] leading-normal">
                This system performs <strong>research-oriented multimodal screening and longitudinal pattern monitoring for Parkinsonian motor and vocal features</strong>. It evaluates candidate computational movement and acoustic characteristics. It is <strong>NOT</strong> a medical diagnostic device and does not claim to detect Parkinson's disease.
              </p>
            </div>
          </div>

          {/* Privacy & Media Architecture */}
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs">
              <Lock className="w-4 h-4" />
              Privacy & Local Processing Architecture
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Raw webcam and microphone recordings are processed locally in the browser wherever technically feasible. The application minimizes collection of raw biometric media and stores only the derived features and session information required for the research dashboard. This architecture is designed to reduce privacy exposure but does not by itself establish regulatory compliance.
            </p>
          </div>

          {/* Screening Protocol Outline */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-200 text-xs">What to Expect During the Session:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
                <span className="font-medium text-slate-200">1. Hand Tremor Hold</span>
                <p className="text-slate-400 mt-0.5">10 seconds holding hand steady in front of camera.</p>
              </div>
              <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
                <span className="font-medium text-slate-200">2. Finger-Tapping Cadence</span>
                <p className="text-slate-400 mt-0.5">Rapid thumb-index tapping for 10 seconds.</p>
              </div>
              <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
                <span className="font-medium text-slate-200">3. Spiral Canvas Drawing</span>
                <p className="text-slate-400 mt-0.5">Tracing an Archimedean spiral guideline outward.</p>
              </div>
              <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
                <span className="font-medium text-slate-200">4. Walking Gait Analysis</span>
                <p className="text-slate-400 mt-0.5">Uploading standardized walking video or webcam.</p>
              </div>
              <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-800 sm:col-span-2">
                <span className="font-medium text-slate-200">5. Sustained Vowel Phonation</span>
                <p className="text-slate-400 mt-0.5">Vocalizing a steady "ahhh" into microphone for 5 seconds.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-950 p-5 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Participation is voluntary. You can exit anytime.
          </span>
          <button
            onClick={onConsent}
            className="py-2.5 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all"
          >
            <Check className="w-4 h-4" />
            I Understand & Begin Protocol
          </button>
        </div>
      </div>
    </div>
  );
};
