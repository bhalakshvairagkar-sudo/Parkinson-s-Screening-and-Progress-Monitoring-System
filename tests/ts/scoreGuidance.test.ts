import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildScoreGuidance,
  buildScoreGuidanceFromAssessment,
  resolveGuidanceLevel,
} from '../../src/core/guidance/scoreGuidanceEngine.ts';
import type { FusedSessionAssessment } from '../../src/types/index.ts';

describe('Score-Based Final Suggestion Engine', () => {
  it('resolves insufficient, low, moderate, and high score bands accurately', () => {
    assert.equal(resolveGuidanceLevel(40, 'INTERMEDIATE', true), 'insufficient');
    assert.equal(resolveGuidanceLevel(null, null, false), 'insufficient');
    assert.equal(resolveGuidanceLevel(22, 'LOWER', false), 'low');
    assert.equal(resolveGuidanceLevel(51, 'INTERMEDIATE', false), 'moderate');
    assert.equal(resolveGuidanceLevel(78, 'HIGHER', false), 'high');
  });

  it('produces localized EN, HI, and MR next-step recommendations and clarity tips', () => {
    for (const language of ['en', 'hi', 'mr'] as const) {
      const highGuidance = buildScoreGuidance({
        score: 74,
        patternBand: 'HIGHER',
        abstained: false,
        completedCount: 5,
        lowQualityModalities: ['gait'],
        elevatedModalities: [
          { modality: 'tremor', score: 82 },
          { modality: 'spiral', score: 69 },
        ],
        measurementQuality: 0.72,
        isSimulated: true,
        language,
      });

      assert.equal(highGuidance.level, 'high');
      assert.equal(highGuidance.tone, 'rose');
      assert.ok(highGuidance.headline.length > 10);
      assert.ok(highGuidance.whatToDoSteps.length >= 3);
      assert.ok(highGuidance.recheckTip && highGuidance.recheckTip.length > 10);
      assert.ok(highGuidance.simulatedNotice && highGuidance.simulatedNotice.length > 10);
      assert.deepEqual(highGuidance.focusModalities, ['tremor', 'spiral']);
      assert.ok(highGuidance.disclaimer.length > 10);
    }
  });

  it('extracts assessment context cleanly for partial low-band checks', () => {
    const sampleAssessment: FusedSessionAssessment = {
      sessionId: 'SES-GUIDANCE-1',
      subjectId: 'PT-01',
      timestamp: new Date().toISOString(),
      patternScore: 24,
      patternBand: 'LOWER',
      activeFusionMethod: 'squared_confidence',
      overallConfidence: 0.88,
      modalityResults: {
        tremor: {
          testId: 'tremor',
          testName: 'Hand Tremor',
          score: 18,
          confidence: 0.9,
          quality_status: 'HIGH_CONFIDENCE',
          quality_flags: [],
          features: {},
          algorithm_version: '1.0',
          feature_version: '1.0',
          timestamp: new Date().toISOString(),
        },
        voice: {
          testId: 'voice',
          testName: 'Voice',
          score: 30,
          confidence: 0.85,
          quality_status: 'ACCEPTABLE',
          quality_flags: [],
          features: {},
          algorithm_version: '1.0',
          feature_version: '1.0',
          timestamp: new Date().toISOString(),
        },
      },
      modalityWeights: { tremor: 0.5, tapping: 0, spiral: 0, gait: 0, voice: 0.5 },
      featureAttributions: [],
      baselineComparisons: [],
      fusion_version: '2.0.0',
      systemReliabilityScore: 88,
      qualitySummary: {
        highConfidenceCount: 1,
        acceptableCount: 1,
        lowConfidenceCount: 0,
        invalidCount: 0,
      },
    };

    const guidance = buildScoreGuidanceFromAssessment({
      assessment: sampleAssessment,
      language: 'en',
    });

    assert.equal(guidance.level, 'low');
    assert.equal(guidance.tone, 'emerald');
    assert.equal(guidance.recheckTip, undefined);
    assert.equal(guidance.simulatedNotice, undefined);
    assert.ok(guidance.whatToDoSteps.some((step) => step.includes('3 check(s)')));
  });
});
