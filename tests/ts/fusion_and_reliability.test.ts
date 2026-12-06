import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { fuseModalitiesV2 } from '../../src/core/fusion/fusionEngineV2.ts';
import type { FusionModalityInput } from '../../src/core/types/index.ts';

describe('Multimodal Fusion Engine V2 & Uncertainty Gating', () => {
  it('computes equal, linear, and squared confidence comparators with weight normalization = 1', () => {
    const inputs: FusionModalityInput[] = [
      { modality: 'tremor', score: 30, confidence: 0.9, qualityScore: 0.9, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'tapping', score: 40, confidence: 0.9, qualityScore: 0.9, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'spiral', score: 35, confidence: 0.85, qualityScore: 0.85, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'gait', score: 32, confidence: 0.88, qualityScore: 0.88, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'voice', score: 90, confidence: 0.25, qualityScore: 0.25, qualityStatus: 'LOW_CONFIDENCE' },
    ];

    const bundle = fuseModalitiesV2(inputs);
    assert.equal(bundle.abstained, false);
    assert.equal(bundle.primary.status, 'complete');

    // Equal weighting is pulled upward by corrupted high-score low-confidence voice
    const eq = bundle.comparators.equal.combinedScore!;
    const lin = bundle.comparators.linear_confidence.combinedScore!;
    const sq = bundle.comparators.squared_confidence.combinedScore!;
    assert.ok(sq < lin && lin < eq, `Expected squared (${sq}) < linear (${lin}) < equal (${eq})`);

    const weightSum = Object.values(bundle.primary.modalityWeights).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(weightSum - 1.0) < 1e-4);
  });

  it('excludes INVALID, missing, and non-finite modalities explicitly without breaking weights', () => {
    const inputs: FusionModalityInput[] = [
      { modality: 'tremor', score: 40, confidence: 0.9, qualityScore: 0.9, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'tapping', score: 50, confidence: 0.9, qualityScore: 0.9, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'voice', score: 99, confidence: 0.12, qualityScore: 0.12, qualityStatus: 'INVALID' },
      { modality: 'gait', score: Number.NaN, confidence: 0.8, qualityScore: 0.8, qualityStatus: 'ACCEPTABLE' },
    ];

    const bundle = fuseModalitiesV2(inputs);
    assert.equal(bundle.abstained, false);
    assert.equal(bundle.primary.status, 'partial');
    assert.deepEqual(bundle.primary.includedModalities, ['tremor', 'tapping']);
    assert.ok(bundle.primary.excludedModalities.includes('voice'));
    assert.ok(bundle.primary.excludedModalities.includes('gait'));
    assert.ok(bundle.primary.excludedModalities.includes('spiral'));
    assert.equal(bundle.primary.modalityWeights.voice, 0);
  });

  it('abstains with insufficient_data and null combinedScore rather than fabricating a score', () => {
    const inputs: FusionModalityInput[] = [
      { modality: 'tremor', score: 45, confidence: 0.9, qualityScore: 0.9, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'voice', score: 85, confidence: 0.1, qualityScore: 0.1, qualityStatus: 'INVALID' },
    ];

    const bundle = fuseModalitiesV2(inputs, { minimumEligibleModalities: 2 });
    assert.equal(bundle.abstained, true);
    assert.equal(bundle.primary.status, 'insufficient_data');
    assert.equal(bundle.primary.combinedScore, null);
    assert.ok(bundle.reasonCodes.includes('LOW_ELIGIBLE_MODALITY_COUNT'));
  });

  it('rejects out-of-range scores (> 100) safely', () => {
    const inputs: FusionModalityInput[] = [
      { modality: 'tremor', score: 150, confidence: 0.9, qualityScore: 0.9, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'tapping', score: 40, confidence: 0.9, qualityScore: 0.9, qualityStatus: 'HIGH_CONFIDENCE' },
      { modality: 'spiral', score: 42, confidence: 0.9, qualityScore: 0.9, qualityStatus: 'HIGH_CONFIDENCE' },
    ];

    const bundle = fuseModalitiesV2(inputs);
    assert.ok(bundle.primary.excludedModalities.includes('tremor'));
    assert.ok(bundle.reasonCodes.includes('SCORE_OUT_OF_RANGE'));
  });
});
