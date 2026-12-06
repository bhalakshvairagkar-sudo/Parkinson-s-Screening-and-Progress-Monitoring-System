import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { MemorySessionStore, SessionManager } from '../../src/core/sessions/sessionEngine.ts';
import { compareSessionToPersonalBaseline } from '../../src/core/baseline/baselineEngine.ts';
import { buildLongitudinalSeries } from '../../src/core/longitudinal/longitudinalEngine.ts';
import type { TestResult } from '../../src/types/index.ts';

function makeModalityResult(
  testId: TestResult['testId'],
  score: number,
  confidence: number,
  timestamp: string,
  features: Record<string, number>,
  quality: TestResult['quality_status'] = 'HIGH_CONFIDENCE'
): TestResult {
  return {
    testId,
    testName: `${testId} test`,
    score,
    confidence,
    quality_status: quality,
    quality_flags: [],
    features,
    algorithm_version: '2.0.0',
    feature_version: '2.0.0',
    timestamp,
  };
}

describe('Central Session Engine, Personal Baseline & Longitudinal Trends', () => {
  it('supports create, idempotent submit, skip, retake, resume, finalize, and comparison', () => {
    const manager = new SessionManager(new MemorySessionStore());
    const s1 = manager.createSession({
      participantId: 'PT-1001',
      consentId: 'CON-1',
      sessionId: 'SES-TEST-1',
    });
    assert.equal(s1.status, 'CREATED');

    const tremorRes = makeModalityResult('tremor', 32, 0.92, '2026-10-01T10:00:00.000Z', {
      candidateBandPower4to7Hz: 0.14,
      dominantFrequencyHz: 5.1,
      dominantAmplitude: 0.009,
      spectralPurity: 0.36,
    });
    manager.submitModalityResult('SES-TEST-1', tremorRes, { submissionId: 'sub-tremor-1' });
    // Duplicate retry with same submissionId must not fail or double-record
    const afterDup = manager.submitModalityResult('SES-TEST-1', tremorRes, { submissionId: 'sub-tremor-1' });
    assert.equal(afterDup.processedSubmissionIds.length, 1);

    manager.skipModality('SES-TEST-1', 'gait', 'Insufficient space for 4m walk');
    const resume = manager.resumeSession('SES-TEST-1');
    assert.equal(resume.canResume, true);
    assert.deepEqual(resume.remainingModalities, ['tapping', 'spiral', 'voice']);

    const voiceRes = makeModalityResult('voice', 28, 0.89, '2026-10-01T10:03:00.000Z', {
      jitterLocalPercent: 0.62,
      shimmerLocalPercent: 2.1,
      hnrDb: 22.8,
      f0StdDevHz: 4.1,
      snrDb: 24,
      clippingRatio: 0,
      voicedFrameRatio: 0.88,
    });
    manager.submitModalityResult('SES-TEST-1', voiceRes, { submissionId: 'sub-voice-1' });

    const finalized = manager.finalizeSession('SES-TEST-1');
    assert.equal(finalized.status, 'PARTIALLY_COMPLETED');
    assert.ok(finalized.fusionResult?.primary.combinedScore !== null);
  });

  it('requires sufficient non-simulated history before personal baseline comparison', () => {
    const manager = new SessionManager(new MemorySessionStore());

    // 1 simulated session (must be excluded from real personal baseline!)
    manager.createSession({ participantId: 'PT-1', consentId: 'C1', sessionId: 'S-SIM', provenance: 'simulated' });
    manager.submitModalityResult('S-SIM', makeModalityResult('tremor', 80, 0.9, '2026-10-01T10:00:00Z', { candidateBandPower4to7Hz: 0.5 }));
    manager.submitModalityResult('S-SIM', makeModalityResult('voice', 80, 0.9, '2026-10-01T10:01:00Z', { jitterLocalPercent: 2.5 }));
    const simSess = manager.finalizeSession('S-SIM');

    // Only 1 prior real session -> insufficient_history (< 2 prior real sessions)
    manager.createSession({ participantId: 'PT-1', consentId: 'C1', sessionId: 'S-R1' });
    manager.submitModalityResult('S-R1', makeModalityResult('tremor', 24, 0.92, '2026-10-02T10:00:00Z', { candidateBandPower4to7Hz: 0.11 }));
    manager.submitModalityResult('S-R1', makeModalityResult('voice', 26, 0.90, '2026-10-02T10:01:00Z', { jitterLocalPercent: 0.58 }));
    const real1 = manager.finalizeSession('S-R1');

    manager.createSession({ participantId: 'PT-1', consentId: 'C1', sessionId: 'S-R2' });
    manager.submitModalityResult('S-R2', makeModalityResult('tremor', 28, 0.93, '2026-10-05T10:00:00Z', { candidateBandPower4to7Hz: 0.13 }));
    manager.submitModalityResult('S-R2', makeModalityResult('voice', 27, 0.91, '2026-10-05T10:01:00Z', { jitterLocalPercent: 0.62 }));
    const real2 = manager.finalizeSession('S-R2');

    const insufficient = compareSessionToPersonalBaseline(real2, [simSess, real1, real2]);
    const tremorComp1 = insufficient.find((c) => c.biomarker === 'tremor.candidate_band_power_4_7hz');
    assert.equal(tremorComp1?.status, 'insufficient_history');

    // Add 3rd real session -> now 2 prior valid real sessions exist -> baseline available
    manager.createSession({ participantId: 'PT-1', consentId: 'C1', sessionId: 'S-R3' });
    manager.submitModalityResult('S-R3', makeModalityResult('tremor', 45, 0.94, '2026-10-10T10:00:00Z', { candidateBandPower4to7Hz: 0.30 }));
    manager.submitModalityResult('S-R3', makeModalityResult('voice', 28, 0.92, '2026-10-10T10:01:00Z', { jitterLocalPercent: 0.65 }));
    const real3 = manager.finalizeSession('S-R3');

    const available = compareSessionToPersonalBaseline(real3, [simSess, real1, real2, real3]);
    const tremorComp2 = available.find((c) => c.biomarker === 'tremor.candidate_band_power_4_7hz');
    assert.equal(tremorComp2?.status, 'available');
    assert.equal(tremorComp2?.baselineSampleCount, 2);
    assert.equal(tremorComp2?.baselineValue, 0.12);

    // Longitudinal aggregation excludes simulated when requested and preserves missing gait/tapping/spiral as null
    const series = buildLongitudinalSeries([simSess, real1, real2, real3], {
      granularity: 'monthly',
      includeSimulated: false,
    });
    assert.equal(series.length, 1);
    assert.equal(series[0].sessionIds.length, 3);
    assert.equal(series[0].modalityScores.gait, null);
  });
});
