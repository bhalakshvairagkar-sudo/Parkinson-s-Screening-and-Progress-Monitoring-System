import React, { useMemo, useState } from 'react';
import {
  Printer,
  Download,
  ShieldAlert,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import type { FusedSessionAssessment, TestId } from '../../types';
import type { AssessmentSession } from '../../core/types';
import type { IntelligencePlatformContainer } from '../../adapters/futureUI/hooks';
import { formatPatternBandLabel } from '../../engine/fusionEngine';
import type { StructuredReportDocument } from '../../services/intelligenceServices';
import { buildScoreGuidanceFromAssessment } from '../../core/guidance/scoreGuidanceEngine';
import { FinalScoreSuggestionCard } from '../shared/FinalScoreSuggestionCard';

interface ScreeningReportGeneratorProps {
  assessment: FusedSessionAssessment;
  platform?: IntelligencePlatformContainer;
  participantId?: string;
  activeV2Session?: AssessmentSession | null;
  v2Sessions?: AssessmentSession[];
  onPrint?: () => void;
}

export const ScreeningReportGenerator: React.FC<ScreeningReportGeneratorProps> = ({
  assessment,
  platform,
  participantId = 'PT-LOCAL-001',
  activeV2Session = null,
  v2Sessions = [],
}) => {
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const reportBundle = useMemo<StructuredReportDocument | null>(() => {
    if (!platform || !activeV2Session) return null;
    try {
      return platform.reports.generateReportBundle({
        session: activeV2Session,
        historicalSessions: v2Sessions,
        actorId: participantId,
        actorRole: 'patient',
      });
    } catch {
      return null;
    }
  }, [platform, activeV2Session, v2Sessions, participantId]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const left = 42;
      let y = 46;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text("Parkinson's Intelligence V2 — Screening Report", left, y);
      y += 18;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(
        `Session: ${assessment.sessionId}   |   Participant: ${participantId}   |   Provenance: ${
          activeV2Session?.provenance ?? 'derived'
        }`,
        left,
        y
      );
      y += 14;
      doc.text(`Generated: ${new Date().toISOString()}   |   Fusion v${assessment.fusion_version}`, left, y);
      y += 22;

      // Non-diagnostic disclaimer box
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('NON-DIAGNOSTIC RESEARCH & SCREENING NOTICE', left, y);
      y += 14;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const disclaimer =
        reportBundle?.nonDiagnosticStatement ??
        'Research/educational screening only. Not a diagnosis. Discuss health concerns with a qualified healthcare professional.';
      const wrappedDisclaimer = doc.splitTextToSize(disclaimer, 510);
      doc.text(wrappedDisclaimer, left, y);
      y += wrappedDisclaimer.length * 12 + 16;

      // Summary metrics
      const primaryFusion = reportBundle?.fusionSummary?.primary;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('1. Multimodal Pattern Score & Reliability', left, y);
      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const scoreText =
        primaryFusion?.abstained
          ? 'ABSTAINED (INSUFFICIENT VALID EVIDENCE)'
          : `${primaryFusion?.combinedScore ?? assessment.patternScore} / 100 (${formatPatternBandLabel(
              primaryFusion?.patternBand ?? assessment.patternBand
            )})`;
      doc.text(`Combined Pattern Score: ${scoreText}`, left, y);
      y += 14;
      doc.text(
        `Capture Quality Index: ${
          reportBundle?.fusionSummary?.overallMeasurementQuality ?? assessment.overallConfidence
        }   |   Statistical Uncertainty: ${
          reportBundle?.fusionSummary?.overallStatisticalUncertainty ?? 'N/A'
        }`,
        left,
        y
      );
      y += 22;

      // Modality breakdown
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('2. Modality Breakdown & Weights', left, y);
      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      (['tremor', 'tapping', 'spiral', 'gait', 'voice'] as TestId[]).forEach((mod) => {
        const res = assessment.modalityResults[mod];
        const wt = primaryFusion?.modalityWeights[mod] ?? assessment.modalityWeights[mod] ?? 0;
        const line = res
          ? `${mod.toUpperCase().padEnd(10)} Score: ${String(res.score).padEnd(4)}/100   Confidence: ${res.confidence}   Status: ${res.quality_status}   Weight: ${(wt * 100).toFixed(1)}%`
          : `${mod.toUpperCase().padEnd(10)} MISSING / SKIPPED`;
        doc.text(line, left, y);
        y += 13;
      });
      y += 10;

      if (reportBundle && reportBundle.missingDataDisclosure.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text('Missing / Skipped Modality Disclosure:', left, y);
        y += 14;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        reportBundle.missingDataDisclosure.forEach((msg) => {
          doc.text(`- ${msg}`, left, y);
          y += 12;
        });
        y += 8;
      }

      // Top Attributions
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('3. Key Linear Feature Attributions (Non-SHAP Research Reference)', left, y);
      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      assessment.featureAttributions.slice(0, 6).forEach((attr) => {
        doc.text(
          `- [${attr.modality.toUpperCase()}] ${attr.displayName}: ${attr.value} ${attr.unit} (Norm: ${attr.referenceHealthy}, Impact: ${attr.contribution} pts / ${attr.importancePercent}%)`,
          left,
          y
        );
        y += 13;
      });
      y += 12;

      // 4. Score-Based Next-Step Suggestion (English Latin-1 for standard Helvetica PDF encoding)
      const pdfGuidance = buildScoreGuidanceFromAssessment({
        assessment,
        fusionBundle: reportBundle?.fusionSummary ?? null,
        activeV2Session,
        language: 'en',
      });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('4. Suggested Next Steps Based on Score', left, y);
      y += 15;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(pdfGuidance.headline, left, y);
      y += 13;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const wrappedSummary = doc.splitTextToSize(pdfGuidance.summary, 510);
      doc.text(wrappedSummary, left, y);
      y += wrappedSummary.length * 12 + 6;

      pdfGuidance.whatToDoSteps.forEach((stepText, idx) => {
        const lines = doc.splitTextToSize(`${idx + 1}. ${stepText}`, 505);
        doc.text(lines, left + 4, y);
        y += lines.length * 12 + 2;
      });

      if (pdfGuidance.recheckTip) {
        const tipLines = doc.splitTextToSize(`Note: ${pdfGuidance.recheckTip}`, 510);
        y += 4;
        doc.text(tipLines, left, y);
      }

      doc.save(`Parkinsons_Intelligence_Report_${assessment.sessionId}.pdf`);
      setExportMessage(`Exported PDF: Parkinsons_Intelligence_Report_${assessment.sessionId}.pdf`);
    } catch (err) {
      setExportMessage(err instanceof Error ? err.message : 'PDF generation failed.');
    }
  };

  const primaryFusion = reportBundle?.fusionSummary?.primary;
  const isAbstained = primaryFusion?.abstained ?? false;
  const isSimulated =
    activeV2Session?.provenance === 'simulated' ||
    (assessment.researchNotes || '').toLowerCase().includes('synthetic');

  return (
    <div className="w-full max-w-5xl mx-auto p-2 sm:p-5 space-y-4 sm:space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm print:hidden">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-[#1B7890] dark:text-teal-400" />
          <span className="text-sm font-semibold text-[#102438] dark:text-slate-100">
            Exportable Multimodal Screening &amp; Progress Report
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="py-2 px-4 bg-[#1B7890] hover:bg-[#20A6A0] text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-sm transition-all"
          >
            <Download className="w-4 h-4" />
            Download PDF (jsPDF)
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="py-2 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-200 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 flex items-center gap-2 transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      {exportMessage && (
        <div className="bg-teal-50 dark:bg-teal-950/30 border border-teal-300 dark:border-teal-500/40 text-teal-900 dark:text-teal-200 text-xs px-4 py-2 rounded-xl print:hidden">
          {exportMessage}
        </div>
      )}

      {/* Printable Report Document Sheet */}
      <div className="bg-white dark:bg-[#0b1524] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-7 shadow-md dark:shadow-2xl space-y-5 sm:space-y-7 text-[#102438] dark:text-slate-100 print:border-none print:shadow-none print:p-2 print:bg-white print:text-black">
        {/* Header Block */}
        <div className="border-b border-slate-200 dark:border-slate-800 print:border-slate-300 pb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-[#1B7890] dark:text-teal-400 font-bold print:text-teal-700">
              Parkinson&apos;s Intelligence V2
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight mt-1 text-[#102438] dark:text-slate-100 print:text-black">
              Multimodal Parkinsonian Pattern Screening Report
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 print:text-slate-600 mt-1">
              Standardized non-diagnostic assessment of candidate motor and vocal features.
            </p>
          </div>

          <div className="text-left sm:text-right text-xs text-slate-600 dark:text-slate-400 print:text-slate-600 space-y-1 font-mono tabular-nums">
            <div>
              Session: <strong className="text-[#102438] dark:text-slate-200 print:text-black">{assessment.sessionId}</strong>
            </div>
            <div>Participant: {participantId}</div>
            <div>Date: {new Date(assessment.timestamp).toLocaleString()}</div>
            <div>
              Provenance:{' '}
              <strong className={isSimulated ? 'text-amber-700 dark:text-amber-300 print:text-amber-700' : 'text-emerald-700 dark:text-emerald-300 print:text-emerald-700'}>
                {(activeV2Session?.provenance ?? (isSimulated ? 'simulated' : 'derived')).toUpperCase()}
              </strong>
            </div>
          </div>
        </div>

        {/* Mandatory Research / Non-Diagnostic Warning Banner */}
        <div className="bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-800/80 p-4 rounded-xl flex items-start gap-3 text-amber-900 dark:text-amber-200/90 print:bg-amber-50 print:border-amber-400 print:text-amber-950">
          <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 print:text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 print:text-amber-900">
              Non-Diagnostic Research &amp; Screening Output
            </p>
            <p className="leading-relaxed">
              Research/educational screening only. Not a diagnosis. This document evaluates candidate computational movement and vocal features relative to project research references and personal baseline where available. Discuss health concerns with a qualified healthcare professional.
            </p>
          </div>
        </div>

        {/* Missing / Skipped Data Disclosure */}
        {reportBundle && reportBundle.missingDataDisclosure.length > 0 && (
          <div className="bg-[#F4F7FA] dark:bg-slate-900/80 print:bg-slate-100 border border-slate-200 dark:border-slate-700 print:border-slate-300 p-4 rounded-xl flex items-start gap-3 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold text-[#102438] dark:text-slate-200 print:text-black">
                Missing / Skipped Modality Disclosure
              </div>
              <ul className="list-disc list-inside text-slate-600 dark:text-slate-400 print:text-slate-700 space-y-0.5">
                {reportBundle.missingDataDisclosure.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Core Pattern Score & Reliability Assessment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-[#F4F7FA] dark:bg-[#09121e] print:bg-slate-50 p-6 rounded-xl border border-slate-200 dark:border-slate-800 print:border-slate-200 tabular-nums">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 print:text-slate-600">
              Multimodal Pattern Score (0–100)
            </div>
            {isAbstained ? (
              <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-400 print:text-amber-700 mt-1">
                ABSTAINED (INSUFFICIENT EVIDENCE)
              </div>
            ) : (
              <div className="text-4xl font-extrabold text-[#1B7890] dark:text-teal-400 print:text-teal-700">
                {primaryFusion?.combinedScore ?? assessment.patternScore}{' '}
                <span className="text-sm font-normal text-slate-500 print:text-slate-600">/ 100</span>
              </div>
            )}
            <div className="text-xs text-slate-600 dark:text-slate-300 print:text-slate-700 mt-2">
              Assigned Band:{' '}
              <span className="font-semibold text-[#102438] dark:text-slate-100 print:text-black">
                {isAbstained
                  ? 'Withheld (Insufficient Data)'
                  : formatPatternBandLabel(primaryFusion?.patternBand ?? assessment.patternBand)}
              </span>
            </div>
          </div>

          <div className="space-y-1 sm:border-l sm:border-slate-200 dark:sm:border-slate-800 sm:print:border-slate-300 sm:pl-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 print:text-slate-600">
              Capture Quality &amp; Uncertainty
            </div>
            <div className="text-4xl font-extrabold text-emerald-600 dark:text-emerald-400 print:text-emerald-700">
              {reportBundle?.fusionSummary?.overallMeasurementQuality !== null &&
              reportBundle?.fusionSummary?.overallMeasurementQuality !== undefined
                ? `${Math.round(reportBundle.fusionSummary.overallMeasurementQuality * 100)}%`
                : `${assessment.systemReliabilityScore}%`}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 print:text-slate-700 mt-2">
              Statistical Uncertainty:{' '}
              <strong>{reportBundle?.fusionSummary?.overallStatisticalUncertainty ?? '—'}</strong>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600 mt-1">
              Fusion Version: v{primaryFusion?.fusionVersion ?? assessment.fusion_version} • Strategy: Squared Confidence
            </div>
          </div>
        </div>

        {/* 5 Modalities Breakdown Table */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#102438] dark:text-slate-300 print:text-black">
            1. Modality Scores, Quality Verification &amp; Dynamic Weights
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse border border-slate-200 dark:border-slate-800 print:border-slate-300 tabular-nums">
              <thead className="bg-[#F4F7FA] dark:bg-[#09121e] print:bg-slate-100 text-[#102438] dark:text-slate-300 print:text-black font-semibold">
                <tr>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-800 print:border-slate-300">Modality</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-800 print:border-slate-300">Score</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-800 print:border-slate-300">Confidence</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-800 print:border-slate-300">Status</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-800 print:border-slate-300">Weight</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-800 print:border-slate-300">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-200">
                {(['tremor', 'tapping', 'spiral', 'gait', 'voice'] as TestId[]).map((tid) => {
                  const res = assessment.modalityResults[tid];
                  const weight = primaryFusion?.modalityWeights[tid] ?? assessment.modalityWeights[tid] ?? 0;
                  return (
                    <tr key={tid}>
                      <td className="py-2 px-3 capitalize font-semibold border border-slate-200 dark:border-slate-800 print:border-slate-300">
                        {tid}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold border border-slate-200 dark:border-slate-800 print:border-slate-300">
                        {res ? `${res.score} / 100` : '—'}
                      </td>
                      <td className="py-2 px-3 font-mono border border-slate-200 dark:border-slate-800 print:border-slate-300">
                        {res ? res.confidence : '—'}
                      </td>
                      <td className="py-2 px-3 border border-slate-200 dark:border-slate-800 print:border-slate-300">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 print:bg-slate-200 font-mono">
                          {res ? res.quality_status : 'MISSING'}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono border border-slate-200 dark:border-slate-800 print:border-slate-300">
                        {(weight * 100).toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-600 dark:text-slate-400 print:text-slate-600 border border-slate-200 dark:border-slate-800 print:border-slate-300">
                        {res?.quality_flags && res.quality_flags.length > 0
                          ? res.quality_flags.join(', ')
                          : 'Optimal signal conditions'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3-Way Fusion Ablation Summary */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#102438] dark:text-slate-300 print:text-black">
            2. Multimodal Fusion Strategy Comparison
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
            {assessment.baselineComparisons.map((b, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border ${
                  b.method === 'squared_confidence'
                    ? 'bg-teal-50 dark:bg-teal-950/25 border-teal-300 dark:border-teal-500/40 print:bg-teal-50 print:border-teal-300'
                    : 'bg-[#F4F7FA] dark:bg-[#09121e] border-slate-200 dark:border-slate-800 print:bg-slate-50 print:border-slate-200'
                }`}
              >
                <div className="font-semibold text-[#102438] dark:text-slate-200 print:text-black">{b.displayName}</div>
                <div className="text-2xl font-bold text-[#1B7890] dark:text-teal-400 print:text-teal-700 mt-1">
                  {b.score} <span className="text-xs font-normal text-slate-500">/ 100</span>
                </div>
                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 print:text-slate-600 mt-1">
                  Band: {b.patternBand}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Primary Feature Attributions */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#102438] dark:text-slate-300 print:text-black">
            3. Linear Feature Attributions (Research Reference Decomposition)
          </h3>
          <div className="space-y-2 tabular-nums">
            {assessment.featureAttributions.slice(0, 5).map((attr, idx) => (
              <div
                key={idx}
                className="bg-[#F4F7FA] dark:bg-[#09121e] print:bg-slate-50 p-3 rounded-xl border border-slate-200 dark:border-slate-800 print:border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-medium text-[#102438] dark:text-slate-200 print:text-black flex items-center gap-2">
                    <span className="uppercase text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 print:bg-slate-200 text-slate-700 dark:text-slate-300">
                      {attr.modality}
                    </span>
                    {attr.displayName}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 print:text-slate-600 mt-0.5">
                    Measured: <strong className="text-[#102438] dark:text-slate-200 print:text-black">{attr.value} {attr.unit}</strong> • Reference: {attr.referenceHealthy}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`font-mono font-semibold ${
                      attr.contribution > 0 ? 'text-rose-600 dark:text-rose-400 print:text-rose-700' : 'text-emerald-600 dark:text-emerald-400 print:text-emerald-700'
                    }`}
                  >
                    {attr.contribution > 0 ? `+${attr.contribution}` : attr.contribution} pts
                  </div>
                  <div className="text-[10px] text-slate-500 print:text-slate-600">
                    {attr.importancePercent}% share
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Final Score-Based Suggestion & Next Steps */}
        <FinalScoreSuggestionCard
          assessment={assessment}
          fusionBundle={reportBundle?.fusionSummary ?? null}
          activeV2Session={activeV2Session}
          variant="report"
        />

        {/* Privacy & Version Footnote */}
        <div className="border-t border-slate-200 dark:border-slate-800 print:border-slate-300 pt-5 text-[10px] text-slate-600 dark:text-slate-400 print:text-slate-600 space-y-2">
          <p>
            <strong>Privacy &amp; Algorithm Versions:</strong> Local browser capture retains derived biomarkers only (raw audio/video discarded). Algorithm versions: {JSON.stringify(activeV2Session?.algorithmVersions ?? { fusion: assessment.fusion_version })}.
          </p>
        </div>
      </div>
    </div>
  );
};
