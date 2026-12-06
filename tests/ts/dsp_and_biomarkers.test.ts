import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { extractTremorSpectralFeatures } from '../../src/engine/dsp/fft.ts';
import {
  extractFingerTappingFeatures,
  extractSpiralFeatures,
} from '../../src/engine/dsp/kinematics.ts';
import { extractGaitFeatures } from '../../src/engine/dsp/gaitMetrics.ts';
import { extractAcousticFeatures } from '../../src/engine/dsp/yin.ts';
import { buildBiomarkersForModality } from '../../src/core/biomarkers/builder.ts';
import { validateDigitalBiomarker } from '../../src/core/validation/schemas.ts';

describe('DSP Engines & Standardized DigitalBiomarker Contracts', () => {
  it('extracts tremor 5 Hz oscillation peak cleanly and rejects NaNs safely', () => {
    const fs = 30;
    const signal: number[] = [];
    for (let i = 0; i < 150; i++) {
      signal.push(0.02 * Math.sin((2 * Math.PI * 5.0 * i) / fs));
    }
    signal.push(Number.NaN, Number.POSITIVE_INFINITY);

    const spec = extractTremorSpectralFeatures(signal, fs);
    assert.ok(spec.dominantFrequencyHz >= 4.0 && spec.dominantFrequencyHz <= 6.0);
    assert.ok(spec.candidateBandPower4to7Hz > 0.5);

    const emptySpec = extractTremorSpectralFeatures([1, 2, 3], fs);
    assert.equal(emptySpec.dominantFrequencyHz, 0);
  });

  it('extracts finger tapping cadence and decrement slope', () => {
    const points: { distance: number; timestampMs: number }[] = [];
    const fps = 30;
    const totalFrames = 180; // 6 seconds @ 30fps, ~2 taps/sec -> 12 taps
    for (let f = 0; f < totalFrames; f++) {
      const tMs = (f * 1000) / fps;
      const tSec = tMs / 1000;
      const envelope = Math.exp(-0.08 * tSec); // progressive decrement
      const dist = 48 + 42 * envelope * Math.sin(2 * Math.PI * 2.0 * tSec);
      points.push({ distance: Math.max(5, dist), timestampMs: tMs });
    }
    const feats = extractFingerTappingFeatures(points);
    assert.ok(feats.totalTapsDetected >= 6, `Expected >=6 taps, got ${feats.totalTapsDetected}`);
    assert.ok(feats.amplitudeDecrementSlopePercent < 0);
    assert.ok(feats.cadenceTapsPerSec > 1);
  });

  it('extracts spiral trajectory radial error, micro-jitter, and finite LDLJ', () => {
    const pts = [];
    for (let theta = 0.2; theta <= 6 * Math.PI; theta += 0.1) {
      const r = 7.5 * theta + 1.5 * Math.sin(theta * 6);
      pts.push({
        x: 190 + r * Math.cos(theta),
        y: 190 + r * Math.sin(theta),
        timestampMs: theta * 250,
      });
    }
    const spiral = extractSpiralFeatures(pts, 190, 190, 7.5, true);
    assert.ok(spiral.radialErrorRmsPx > 0);
    assert.ok(spiral.pathLengthRatio > 0.5);
    assert.ok(spiral.logDimensionlessJerkLDLJ !== undefined && Number.isFinite(spiral.logDimensionlessJerkLDLJ));
  });

  it('returns zeroed gait metrics cleanly on insufficient pose frames', () => {
    const empty = extractGaitFeatures([]);
    assert.equal(empty.gaitCyclesDetected, 0);
    assert.equal(empty.bilateralStepSymmetryRatio, 0);
  });

  it('computes YIN F0 and autocorrelation HNR on clean synthetic harmonic signal', () => {
    const sr = 16000;
    const len = sr * 2;
    const buf = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      buf[i] = 0.6 * Math.sin(2 * Math.PI * 150 * t) + 0.2 * Math.sin(2 * Math.PI * 300 * t);
    }
    const voice = extractAcousticFeatures(buf, sr);
    assert.ok(voice.f0MeanHz > 140 && voice.f0MeanHz < 160);
    assert.ok(voice.hnrDb > 15);
    assert.equal(voice.clippingRatio, 0);
  });

  it('builds schema-validated biomarkers and preserves simulated provenance + missing states', () => {
    const biomarkers = buildBiomarkersForModality({
      modality: 'voice',
      features: {
        jitterLocalPercent: 1.1,
        shimmerLocalPercent: Number.NaN, // corrupted value becomes missing
        hnrDb: 21.5,
      },
      qualityScore: 0.85,
      confidence: 0.85,
      qualityStatus: 'HIGH_CONFIDENCE',
      provenance: 'simulated',
      algorithmVersion: '2.0.0',
    });

    assert.equal(biomarkers.length, 7);
    for (const bm of biomarkers) {
      assert.equal(bm.provenance, 'simulated');
      assert.equal(validateDigitalBiomarker(bm).valid, true);
    }
    const shimmer = biomarkers.find((b) => b.id === 'voice.shimmer_local_percent');
    assert.equal(shimmer?.status, 'missing');
    assert.equal(shimmer?.value, null);
  });
});
