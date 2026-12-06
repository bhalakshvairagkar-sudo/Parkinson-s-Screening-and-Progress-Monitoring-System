/**
 * Model-Linked Explainability Engine (Client-Side Additive Decomposition)
 *
 * Scientific Guardrail:
 * - Local TypeScript scoring uses standardized z-score logistic models (Model 1) and
 *   confidence-weighted linear fusion (Model 2).
 * - Accordingly, client explanations report transparent `heuristic_linear_zscore` feature
 *   contributions and fusion weight deltas — NEVER fabricated SHAP values.
 * - True TreeSHAP explanations are reserved strictly for the Python Research Service when
 *   evaluating compatible tree models.
 */

import type {
  ExplainabilityBundle,
  FeatureExplanation,
  Modality,
  ModalityCaptureRecord,
  ModalityContribution,
  MultimodalFusionBundle,
} from '../types/index.ts';
import { BIOMARKER_CATALOG } from '../biomarkers/catalog.ts';
import { POPULATION_NORMS } from '../../engine/models/modalityMLModels.ts';
import { ALL_MODALITIES, BASE_MODALITY_WEIGHTS } from '../fusion/fusionEngineV2.ts';
import { isFiniteNumber } from '../validation/schemas.ts';

export function buildExplainabilityBundle(params: {
  sessionId: string;
  captureRecords: Partial<Record<Modality, ModalityCaptureRecord>>;
  fusionBundle: MultimodalFusionBundle;
}): ExplainabilityBundle {
  const { sessionId, captureRecords, fusionBundle } = params;
  const primary = fusionBundle.primary;

  // 1. Modality-level contributions
  const modalityContributions: ModalityContribution[] = ALL_MODALITIES.map((mod) => {
    const cap = captureRecords[mod];
    const rel = fusionBundle.reliabilityByModality[mod];
    const weight = primary.modalityWeights[mod] ?? 0;

    if (!cap) {
      return {
        modality: mod,
        rawScore: null,
        weight: 0,
        weightedPoints: 0,
        qualityScore: 0,
        confidence: 0,
        status: 'missing',
        reason: 'Modality not completed or skipped in this session.',
      };
    }

    const isIncluded = primary.includedModalities.includes(mod);
    if (!isIncluded) {
      return {
        modality: mod,
        rawScore: cap.result.score,
        weight: 0,
        weightedPoints: 0,
        qualityScore: rel?.measurementQuality ?? 0,
        confidence: rel?.modelConfidence ?? 0,
        status: 'excluded',
        reason: `Excluded due to reliability gating (${rel?.reasonCodes.join(', ') || cap.result.quality_status}).`,
      };
    }

    const weightedPoints = Number((cap.result.score * weight).toFixed(2));
    return {
      modality: mod,
      rawScore: cap.result.score,
      weight: Number(weight.toFixed(4)),
      weightedPoints,
      qualityScore: rel?.measurementQuality ?? cap.result.confidence,
      confidence: rel?.modelConfidence ?? cap.result.confidence,
      status: 'included',
      reason: `Included with ${(weight * 100).toFixed(1)}% weight (base ${(BASE_MODALITY_WEIGHTS[mod] * 100).toFixed(0)}%, confidence ${cap.result.confidence}).`,
    };
  });

  // 2. Feature-level heuristic linear decomposition
  const featureExplanations: FeatureExplanation[] = [];

  for (const entry of BIOMARKER_CATALOG) {
    if (entry.kind !== 'motor_vocal') continue;
    const cap = captureRecords[entry.modality];
    if (!cap || !primary.includedModalities.includes(entry.modality)) continue;

    const rawVal = cap.result.features[entry.featureKey];
    if (!isFiniteNumber(rawVal)) continue;

    const norm = POPULATION_NORMS[entry.featureKey];
    const healthyMean = norm?.mean ?? 0;
    const healthyStd = norm?.std ?? 1;
    let z = (rawVal - healthyMean) / (healthyStd || 1);
    if (entry.direction === 'lower_atypical') z = -z;
    if (entry.direction === 'neutral') z = Math.abs(z);

    const modWeight = primary.modalityWeights[entry.modality] ?? 0;
    const modelCoeff = Math.abs(norm?.weight ?? 1.0);
    const contribution = Number((z * modelCoeff * 4.5 * modWeight).toFixed(2));

    featureExplanations.push({
      biomarkerId: entry.id,
      featureKey: entry.featureKey,
      name: entry.name,
      modality: entry.modality,
      value: Number(rawVal.toFixed(4)),
      unit: entry.unit,
      contribution,
      importancePercent: 0,
      method: 'heuristic_linear_zscore',
      modelVersion: cap.result.algorithm_version,
      explanation: `${entry.name} (${rawVal.toFixed(3)} ${entry.unit}) compared against project reference norm (${entry.referenceBandLabel}).`,
    });
  }

  const totalPos = featureExplanations.reduce((acc, f) => acc + Math.max(0, f.contribution), 0) || 1;
  for (const fe of featureExplanations) {
    fe.importancePercent = Math.round((Math.max(0, fe.contribution) / totalPos) * 100);
  }
  featureExplanations.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));

  // 3. Fusion Weight Rationale
  const fusionWeightRationale: string[] = [];
  const eq = fusionBundle.comparators.equal;
  const sq = fusionBundle.comparators.squared_confidence;
  if (!primary.abstained && eq.combinedScore !== null && sq.combinedScore !== null) {
    const diff = sq.combinedScore - eq.combinedScore;
    fusionWeightRationale.push(
      `Squared-confidence fusion (${sq.combinedScore}) differs by ${diff >= 0 ? `+${diff}` : diff} pts from Equal Weighting (${eq.combinedScore}) after quality-based weight reallocation.`
    );
  } else {
    fusionWeightRationale.push('Fusion abstained due to insufficient valid modality evidence.');
  }

  // 4. Disagreement & Uncertainty Summary
  const spread = primary.disagreementIndex ?? 0;
  const disagreementSummary =
    spread > 0.55
      ? `Notable inter-modality divergence observed (spread index ${spread}); pattern expression varies across motor/vocal tasks.`
      : `Inter-modality pattern scores fall within consistent spread bounds (spread index ${spread}).`;

  const uncertaintySummary =
    primary.uncertainty !== null
      ? `Composite statistical uncertainty index is ${primary.uncertainty} (0 = lowest uncertainty, 1 = highest).`
      : 'Uncertainty could not be lowered below abstention threshold.';

  return {
    sessionId,
    modelType: 'zscore_logistic_heuristic_plus_confidence_fusion',
    modelVersion: primary.fusionVersion,
    attributionMethod: featureExplanations.length > 0 ? 'heuristic_linear_zscore' : 'unavailable',
    supportsShap: false, // Local browser z-score model is additive linear; SHAP requires Python TreeExplainer on fitted tree ensembles
    modalityContributions,
    featureExplanations,
    fusionWeightRationale,
    disagreementSummary,
    uncertaintySummary,
    caveats: [
      'Contributions above reflect weighted linear deviations from project research norms, not TreeSHAP values.',
      'Values indicate pattern contribution for screening exploration only and must not be read as diagnostic proof.',
    ],
  };
}
