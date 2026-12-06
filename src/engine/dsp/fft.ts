/**
 * Fast Fourier Transform & Spectral Decomposition for Tremor Analysis
 * Implements Radix-2 Cooley-Tukey FFT and candidate tremor frequency-band power estimation.
 * 
 * Note: Power within selected frequency bands is extracted as candidate tremor-related features
 * and evaluated against reference data. Frequency-band features are NOT treated as standalone
 * diagnostic criteria.
 */

export interface TremorSpectralFeatures {
  dominantFrequencyHz: number;
  dominantAmplitude: number;
  candidateBandPower4to7Hz: number; // 4-7 Hz band power ratio
  physioBandPower8to12Hz: number; // 8-12 Hz band power ratio
  totalPower: number;
  spectralPurity: number; // Peak power / total power
  frequencies: number[];
  magnitudes: number[];
}

/**
 * Computes Radix-2 in-place Cooley-Tukey FFT for real signals (padded to next power of 2)
 */
export function computeFFT(signal: number[], sampleRate: number): { frequencies: number[]; magnitudes: number[] } {
  const n = signal.length;
  if (n < 4) {
    return { frequencies: [0], magnitudes: [0] };
  }

  // Find nearest power of 2 >= n
  let m = 1;
  while (m < n) m <<= 1;

  const real = new Float64Array(m);
  const imag = new Float64Array(m);

  // Copy signal and apply Hann window to minimize spectral leakage
  for (let i = 0; i < n; i++) {
    const window = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    real[i] = signal[i] * window;
    imag[i] = 0;
  }

  // Bit reversal permutation
  let j = 0;
  for (let i = 0; i < m - 1; i++) {
    if (i < j) {
      const tempR = real[i];
      real[i] = real[j];
      real[j] = tempR;

      const tempI = imag[i];
      imag[i] = imag[j];
      imag[j] = tempI;
    }
    let k = m >> 1;
    while (k <= j) {
      j -= k;
      k >>= 1;
    }
    j += k;
  }

  // Cooley-Tukey computation
  for (let len = 2; len <= m; len <<= 1) {
    const halfLen = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wStepR = Math.cos(angle);
    const wStepI = Math.sin(angle);

    for (let i = 0; i < m; i += len) {
      let wR = 1.0;
      let wI = 0.0;
      for (let k = 0; k < halfLen; k++) {
        const uR = real[i + k];
        const uI = imag[i + k];
        const vR = real[i + k + halfLen] * wR - imag[i + k + halfLen] * wI;
        const vI = real[i + k + halfLen] * wI + imag[i + k + halfLen] * wR;

        real[i + k] = uR + vR;
        imag[i + k] = uI + vI;
        real[i + k + halfLen] = uR - vR;
        imag[i + k + halfLen] = uI - vI;

        const nextWR = wR * wStepR - wI * wStepI;
        const nextWI = wR * wStepI + wI * wStepR;
        wR = nextWR;
        wI = nextWI;
      }
    }
  }

  const numBins = Math.floor(m / 2);
  const frequencies: number[] = new Array(numBins);
  const magnitudes: number[] = new Array(numBins);

  for (let k = 0; k < numBins; k++) {
    frequencies[k] = (k * sampleRate) / m;
    // Normalize magnitude
    magnitudes[k] = (2 * Math.sqrt(real[k] * real[k] + imag[k] * imag[k])) / n;
  }

  return { frequencies, magnitudes };
}

/**
 * Analyzes movement trajectory signal (displacement over time)
 * Extracts peak frequency, candidate 4-7 Hz band ratio, and displacement amplitude.
 */
export function extractTremorSpectralFeatures(
  displacements: number[],
  sampleRate: number = 30
): TremorSpectralFeatures {
  const cleanDisplacements = displacements.filter((v) => typeof v === 'number' && Number.isFinite(v));
  const safeSampleRate = Number.isFinite(sampleRate) && sampleRate > 1 ? sampleRate : 30;

  if (cleanDisplacements.length < 16) {
    return {
      dominantFrequencyHz: 0,
      dominantAmplitude: 0,
      candidateBandPower4to7Hz: 0,
      physioBandPower8to12Hz: 0,
      totalPower: 0,
      spectralPurity: 0,
      frequencies: [],
      magnitudes: [],
    };
  }

  // Detrend signal (remove linear drift and DC offset)
  const n = cleanDisplacements.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += cleanDisplacements[i];
    sumXY += i * cleanDisplacements[i];
    sumX2 += i * i;
  }
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX || 1);
  const intercept = (sumY - slope * sumX) / n;

  const detrended = cleanDisplacements.map((val, i) => val - (slope * i + intercept));

  const { frequencies, magnitudes } = computeFFT(detrended, safeSampleRate);

  // Compute power in bands: 0.5-15 Hz (valid motion range)
  let totalPower = 0;
  let candidate4to7Power = 0;
  let physio8to12Power = 0;
  let maxMag = 0;
  let dominantFreq = 0;

  for (let i = 0; i < frequencies.length; i++) {
    const f = frequencies[i];
    if (f < 0.5 || f > 16) continue; // Ignore ultra-low drift and high camera noise

    const power = magnitudes[i] * magnitudes[i];
    totalPower += power;

    if (f >= 3.8 && f <= 7.2) {
      candidate4to7Power += power;
    } else if (f > 7.5 && f <= 13.0) {
      physio8to12Power += power;
    }

    if (magnitudes[i] > maxMag) {
      maxMag = magnitudes[i];
      dominantFreq = f;
    }
  }

  const safeTotalPower = Math.max(totalPower, 1e-6);
  const candidateBandRatio = candidate4to7Power / safeTotalPower;
  const physioBandRatio = physio8to12Power / safeTotalPower;
  const spectralPurity = (maxMag * maxMag) / safeTotalPower;

  return {
    dominantFrequencyHz: Number(dominantFreq.toFixed(2)),
    dominantAmplitude: Number(maxMag.toFixed(4)),
    candidateBandPower4to7Hz: Number(candidateBandRatio.toFixed(3)),
    physioBandPower8to12Hz: Number(physioBandRatio.toFixed(3)),
    totalPower: Number(totalPower.toFixed(4)),
    spectralPurity: Number(Math.min(1.0, spectralPurity).toFixed(3)),
    frequencies,
    magnitudes,
  };
}
