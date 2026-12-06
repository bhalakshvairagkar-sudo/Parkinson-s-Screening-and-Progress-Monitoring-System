/**
 * Acoustic Signal Processing & Vocal Feature Extraction Engine
 * Implements YIN Pitch Tracking, Jitter, Shimmer, HNR, and Audio Quality Metrics (SNR, Clipping, Voiced-Ratio).
 * 
 * Research framing:
 * - Computes acoustic perturbation features (jitter, shimmer, pitch instability).
 * - Evaluates audio capture quality to trigger confidence-aware down-weighting under noisy conditions.
 */

export interface VoiceFeatures {
  f0MeanHz: number;
  f0StdDevHz: number;
  jitterLocalPercent: number;
  jitterRapPercent: number;
  shimmerLocalPercent: number;
  shimmerApq3Percent: number;
  hnrDb: number;
  // Audio Quality Metrics (Crucial for Confidence Gating)
  snrDb: number;
  clippingRatio: number;
  voicedFrameRatio: number;
  silenceRatio: number;
  recordingDurationSeconds: number;
}

/**
 * YIN Pitch Estimation on a single audio frame
 */
export function estimateFramePitchYIN(
  frame: Float32Array,
  sampleRate: number,
  threshold = 0.15
): { pitchHz: number; harmonicity: number } {
  const halfLen = Math.floor(frame.length / 2);
  const diff = new Float32Array(halfLen);

  // Step 1: Autocorrelation-like difference function
  for (let tau = 0; tau < halfLen; tau++) {
    let sum = 0;
    for (let i = 0; i < halfLen; i++) {
      const delta = frame[i] - frame[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  // Step 2: Cumulative mean normalized difference function (CMND)
  const cmnd = new Float32Array(halfLen);
  cmnd[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau < halfLen; tau++) {
    runningSum += diff[tau];
    cmnd[tau] = diff[tau] / (runningSum / tau || 1);
  }

  // Step 3: Absolute threshold search
  // Target vocal fundamental frequency: 65 Hz (deep bass) to 500 Hz (high pitch)
  const minTau = Math.floor(sampleRate / 500);
  const maxTau = Math.min(halfLen - 1, Math.floor(sampleRate / 65));

  let tauEstimate = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  // Fallback: local global minimum if threshold wasn't met
  if (tauEstimate === -1) {
    let minVal = 999;
    for (let tau = minTau; tau <= maxTau; tau++) {
      if (cmnd[tau] < minVal) {
        minVal = cmnd[tau];
        tauEstimate = tau;
      }
    }
    if (minVal > 0.4) {
      // Unvoiced / noise frame
      return { pitchHz: 0, harmonicity: 0 };
    }
  }

  // Step 4: Parabolic interpolation for fine frequency resolution
  let betterTau = tauEstimate;
  if (tauEstimate > 0 && tauEstimate < halfLen - 1) {
    const s0 = cmnd[tauEstimate - 1];
    const s1 = cmnd[tauEstimate];
    const s2 = cmnd[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-6) {
      betterTau = tauEstimate + (s2 - s0) / denom;
    }
  }

  const pitchHz = sampleRate / betterTau;
  const harmonicity = Math.max(0, 1 - cmnd[tauEstimate]);

  return { pitchHz, harmonicity };
}

/**
 * Extracts acoustic and quality features from a recorded audio buffer
 */
export function extractAcousticFeatures(
  audioData: Float32Array,
  sampleRate: number
): VoiceFeatures {
  const safeSampleRate = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 44100;
  const duration = audioData.length / safeSampleRate;
  if (duration < 0.8) {
    return {
      f0MeanHz: 0,
      f0StdDevHz: 0,
      jitterLocalPercent: 0,
      jitterRapPercent: 0,
      shimmerLocalPercent: 0,
      shimmerApq3Percent: 0,
      hnrDb: 0,
      snrDb: 0,
      clippingRatio: 0,
      voicedFrameRatio: 0,
      silenceRatio: 1,
      recordingDurationSeconds: duration,
    };
  }

  // 1. Calculate clipping levels
  let clipCount = 0;
  for (let i = 0; i < audioData.length; i++) {
    const absVal = Math.abs(Number.isFinite(audioData[i]) ? audioData[i] : 0);
    if (absVal >= 0.98) clipCount++;
  }
  const clippingRatio = clipCount / audioData.length;

  // 2. Frame-based Pitch & Amplitude Extraction
  // Frame size: 40ms, 50% overlap (hop = 20ms)
  const frameSize = Math.floor(safeSampleRate * 0.04);
  const hopSize = Math.floor(safeSampleRate * 0.02);
  const totalFrames = Math.floor((audioData.length - frameSize) / hopSize);

  const pitches: number[] = [];
  const amplitudes: number[] = [];
  let voicedFramesCount = 0;
  let silentFramesCount = 0;
  let noiseEnergy = 0;
  let signalEnergy = 0;

  for (let f = 0; f < totalFrames; f++) {
    const start = f * hopSize;
    const frame = audioData.subarray(start, start + frameSize);

    // Frame RMS
    let frameE = 0;
    let peakAmp = 0;
    for (let j = 0; j < frame.length; j++) {
      const v = Math.abs(frame[j]);
      frameE += v * v;
      if (v > peakAmp) peakAmp = v;
    }
    const frameRms = Math.sqrt(frameE / frame.length);

    if (frameRms < 0.01) {
      silentFramesCount++;
      noiseEnergy += frameRms;
      continue;
    }

    const { pitchHz, harmonicity } = estimateFramePitchYIN(frame, safeSampleRate);

    if (pitchHz > 65 && pitchHz < 500 && harmonicity > 0.45) {
      pitches.push(pitchHz);
      amplitudes.push(peakAmp);
      voicedFramesCount++;
      signalEnergy += frameRms;
    } else {
      noiseEnergy += frameRms;
    }
  }

  const voicedFrameRatio = totalFrames > 0 ? voicedFramesCount / totalFrames : 0;
  const silenceRatio = totalFrames > 0 ? silentFramesCount / totalFrames : 1;

  // Signal to Noise Ratio estimation (dB)
  const meanSignal = voicedFramesCount > 0 ? signalEnergy / voicedFramesCount : 0.001;
  const meanNoise = Math.max(0.0001, (totalFrames - voicedFramesCount > 0) ? noiseEnergy / (totalFrames - voicedFramesCount) : 0.001);
  const snrDb = Number((20 * Math.log10(meanSignal / meanNoise)).toFixed(1));

  if (pitches.length < 10) {
    return {
      f0MeanHz: 0,
      f0StdDevHz: 0,
      jitterLocalPercent: 0,
      jitterRapPercent: 0,
      shimmerLocalPercent: 0,
      shimmerApq3Percent: 0,
      hnrDb: 0,
      snrDb: Math.max(0, snrDb),
      clippingRatio: Number(clippingRatio.toFixed(4)),
      voicedFrameRatio: Number(voicedFrameRatio.toFixed(3)),
      silenceRatio: Number(silenceRatio.toFixed(3)),
      recordingDurationSeconds: Number(duration.toFixed(2)),
    };
  }

  // 3. F0 Mean & Standard Deviation
  const sumF0 = pitches.reduce((a, b) => a + b, 0);
  const f0MeanHz = sumF0 / pitches.length;
  const varianceF0 = pitches.reduce((acc, p) => acc + (p - f0MeanHz) ** 2, 0) / pitches.length;
  const f0StdDevHz = Math.sqrt(varianceF0);

  // 4. Jitter (Local % and RAP)
  // Convert pitch (Hz) to period T_i (seconds)
  const periods = pitches.map((p) => 1.0 / p);
  let periodDiffSum = 0;
  for (let i = 0; i < periods.length - 1; i++) {
    periodDiffSum += Math.abs(periods[i] - periods[i + 1]);
  }
  const meanPeriod = periods.reduce((a, b) => a + b, 0) / periods.length;
  const jitterLocalPercent = (periodDiffSum / (periods.length - 1)) / (meanPeriod || 1) * 100;

  // Jitter RAP (Relative Average Perturbation over 3 periods)
  let rapSum = 0;
  for (let i = 1; i < periods.length - 1; i++) {
    const avg3 = (periods[i - 1] + periods[i] + periods[i + 1]) / 3;
    rapSum += Math.abs(periods[i] - avg3);
  }
  const jitterRapPercent = (rapSum / (periods.length - 2)) / (meanPeriod || 1) * 100;

  // 5. Shimmer (Local % and APQ3)
  let ampDiffSum = 0;
  for (let i = 0; i < amplitudes.length - 1; i++) {
    ampDiffSum += Math.abs(amplitudes[i] - amplitudes[i + 1]);
  }
  const meanAmp = amplitudes.reduce((a, b) => a + b, 0) / amplitudes.length;
  const shimmerLocalPercent = (ampDiffSum / (amplitudes.length - 1)) / (meanAmp || 1) * 100;

  // Shimmer APQ3
  let apq3Sum = 0;
  for (let i = 1; i < amplitudes.length - 1; i++) {
    const avg3 = (amplitudes[i - 1] + amplitudes[i] + amplitudes[i + 1]) / 3;
    apq3Sum += Math.abs(amplitudes[i] - avg3);
  }
  const shimmerApq3Percent = (apq3Sum / (amplitudes.length - 2)) / (meanAmp || 1) * 100;

  // 6. True Autocorrelation-Based Harmonics-to-Noise Ratio (HNR in dB)
  // Evaluates harmonic energy fraction H vs noise energy fraction N = 1 - H at pitch period lag tau
  let totalHnrDb = 0;
  let hnrFrameCount = 0;

  for (let f = 0; f < totalFrames; f++) {
    const start = f * hopSize;
    const frame = audioData.subarray(start, start + frameSize);
    const { pitchHz } = estimateFramePitchYIN(frame, safeSampleRate);

    if (pitchHz >= 65 && pitchHz <= 500) {
      const tau = Math.round(safeSampleRate / pitchHz);
      if (tau > 0 && tau < frame.length / 2) {
        let sumProd = 0;
        let sumSq1 = 0;
        let sumSq2 = 0;
        const lim = frame.length - tau;
        for (let j = 0; j < lim; j++) {
          const s1 = frame[j];
          const s2 = frame[j + tau];
          sumProd += s1 * s2;
          sumSq1 += s1 * s1;
          sumSq2 += s2 * s2;
        }
        const denom = Math.sqrt(sumSq1 * sumSq2);
        if (denom > 1e-6) {
          const rCoeff = Math.max(0.01, Math.min(0.995, sumProd / denom));
          const frameHnr = 10 * Math.log10(rCoeff / (1.0 - rCoeff));
          totalHnrDb += frameHnr;
          hnrFrameCount++;
        }
      }
    }
  }

  const meanHnrDb = hnrFrameCount > 0 ? totalHnrDb / hnrFrameCount : 18.0;
  const hnrDb = Number(Math.max(0, Math.min(35, meanHnrDb)).toFixed(1));

  return {
    f0MeanHz: Number(f0MeanHz.toFixed(1)),
    f0StdDevHz: Number(f0StdDevHz.toFixed(2)),
    jitterLocalPercent: Number(Math.min(25, jitterLocalPercent).toFixed(3)),
    jitterRapPercent: Number(Math.min(20, jitterRapPercent).toFixed(3)),
    shimmerLocalPercent: Number(Math.min(30, shimmerLocalPercent).toFixed(3)),
    shimmerApq3Percent: Number(Math.min(25, shimmerApq3Percent).toFixed(3)),
    hnrDb: Number(Math.max(0, Math.min(35, hnrDb)).toFixed(1)),
    snrDb: Number(snrDb.toFixed(1)),
    clippingRatio: Number(clippingRatio.toFixed(4)),
    voicedFrameRatio: Number(voicedFrameRatio.toFixed(3)),
    silenceRatio: Number(silenceRatio.toFixed(3)),
    recordingDurationSeconds: Number(duration.toFixed(2)),
  };
}
