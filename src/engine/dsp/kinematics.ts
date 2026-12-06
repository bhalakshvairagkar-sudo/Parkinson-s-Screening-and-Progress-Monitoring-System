/**
 * Kinematic Signal Processing & Trajectory Feature Extraction Engine
 * Covers:
 * 1. Spiral Drawing Trajectory Analysis (Radial error, RMS error, path length, velocity variability, perturbation, optional LDLJ)
 * 2. Finger-Tapping Kinematics (Cadence, Rhythm CV, Progressive Amplitude Decrement slope, Hesitation count)
 */

export interface SpiralTrajectoryPoint {
  x: number;
  y: number;
  timestampMs: number;
}

export interface SpiralFeatures {
  // Mandatory Core Features
  radialErrorMeanPx: number;
  radialErrorRmsPx: number;
  pathLengthRatio: number; // drawn length / ideal length
  velocityVariability: number; // standard deviation of drawing speed (px/ms)
  highFreqPerturbationScore: number; // high-pass trajectory micro-jitter
  drawingDurationSeconds: number;
  pointCount: number;
  // Advanced / Optional Feature
  logDimensionlessJerkLDLJ?: number; // Optional smoothness index
}

export interface FingerTappingFeatures {
  cadenceTapsPerSec: number;
  interTapIntervalCv: number; // Coefficient of Variation: std / mean
  amplitudeDecrementSlopePercent: number; // % change in peak amplitude per tap cycle (bradykinetic fatigue marker)
  meanSeparationPx: number;
  freezingHesitationsCount: number;
  totalTapsDetected: number;
  durationSeconds: number;
}

/**
 * Spiral Trajectory Feature Extraction
 * Compares drawn path against Archimedean spiral r = a * theta
 */
export function extractSpiralFeatures(
  points: SpiralTrajectoryPoint[],
  centerX: number,
  centerY: number,
  idealCoeffA: number = 8.0,
  includeAdvancedLDLJ: boolean = true
): SpiralFeatures {
  const validPoints = points.filter(
    (p) =>
      Number.isFinite(p.x) &&
      Number.isFinite(p.y) &&
      Number.isFinite(p.timestampMs)
  );
  const n = validPoints.length;
  if (n < 20) {
    return {
      radialErrorMeanPx: 0,
      radialErrorRmsPx: 0,
      pathLengthRatio: 0,
      velocityVariability: 0,
      highFreqPerturbationScore: 0,
      drawingDurationSeconds: 0,
      pointCount: n,
    };
  }

  const durationMs = Math.max(0, validPoints[n - 1].timestampMs - validPoints[0].timestampMs);
  const drawingDurationSeconds = Number((durationMs / 1000).toFixed(2));

  // 1. Convert to Polar Coordinates (r_i, theta_i) with continuous unwrapped angle
  const radii: number[] = [];
  const angles: number[] = [];
  const radialErrors: number[] = [];
  let prevRawTheta = 0;
  let unwrappedTheta = 0;

  for (let i = 0; i < n; i++) {
    const dx = validPoints[i].x - centerX;
    const dy = validPoints[i].y - centerY;
    const r = Math.sqrt(dx * dx + dy * dy);
    let theta = Math.atan2(dy, dx);
    if (theta < 0) theta += 2 * Math.PI;

    if (i === 0) {
      unwrappedTheta = theta;
    } else {
      let delta = theta - prevRawTheta;
      if (delta < -Math.PI) delta += 2 * Math.PI;
      if (delta > Math.PI) delta -= 2 * Math.PI;
      unwrappedTheta += delta;
    }
    prevRawTheta = theta;

    radii.push(r);
    angles.push(unwrappedTheta);

    // Ideal Archimedean radius at this continuous angle
    const idealR = Math.max(10, idealCoeffA * Math.abs(unwrappedTheta));
    const err = Math.abs(r - idealR);
    radialErrors.push(err);
  }

  // Mean & RMS Radial Error
  const sumErr = radialErrors.reduce((a, b) => a + b, 0);
  const radialErrorMeanPx = sumErr / n;
  const sumSquaredErr = radialErrors.reduce((a, b) => a + b * b, 0);
  const radialErrorRmsPx = Math.sqrt(sumSquaredErr / n);

  // 2. Drawn Path Length vs Ideal Archimedean Path Length
  let drawnPathLength = 0;
  const speeds: number[] = [];
  for (let i = 1; i < n; i++) {
    const dx = validPoints[i].x - validPoints[i - 1].x;
    const dy = validPoints[i].y - validPoints[i - 1].y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    drawnPathLength += dist;

    const dt = Math.max(1, validPoints[i].timestampMs - validPoints[i - 1].timestampMs);
    speeds.push(dist / dt);
  }

  // Ideal Archimedean arc length approximation
  const maxTheta = Math.max(0.1, angles[n - 1] - angles[0]);
  const idealPathLength = 0.5 * idealCoeffA * (maxTheta * Math.sqrt(1 + maxTheta * maxTheta) + Math.asinh(maxTheta));
  const pathLengthRatio = drawnPathLength / (idealPathLength || 1);

  // 3. Velocity Variability
  const meanSpeed = speeds.reduce((a, b) => a + b, 0) / (speeds.length || 1);
  const varSpeed = speeds.reduce((acc, s) => acc + (s - meanSpeed) ** 2, 0) / (speeds.length || 1);
  const velocityVariability = Math.sqrt(varSpeed);

  // 4. High-Frequency Trajectory Perturbation (Residual micro-tremor along radial dimension)
  // Simple high-pass moving-average filter on radial distance
  const windowHalf = 3;
  let jitterSum = 0;
  let jitterCount = 0;
  for (let i = windowHalf; i < n - windowHalf; i++) {
    let localAvg = 0;
    for (let k = -windowHalf; k <= windowHalf; k++) {
      localAvg += radii[i + k];
    }
    localAvg /= (2 * windowHalf + 1);
    const residual = Math.abs(radii[i] - localAvg);
    jitterSum += residual;
    jitterCount++;
  }
  const highFreqPerturbationScore = jitterCount > 0 ? (jitterSum / jitterCount) : 0;

  // 5. Optional Advanced Feature: Log Dimensionless Jerk (LDLJ)
  // LDLJ = - ln( (duration^3 / pathLength^2) * int(jerk^2 dt) )
  let ldlj: number | undefined = undefined;
  if (includeAdvancedLDLJ && speeds.length > 10 && drawnPathLength > 20 && durationMs > 500) {
    try {
      const durationSec = durationMs / 1000;
      let jerkSquaredIntegral = 0;
      for (let i = 2; i < speeds.length; i++) {
        const dt1 = (validPoints[i].timestampMs - validPoints[i - 1].timestampMs) / 1000 || 0.016;
        const dt2 = (validPoints[i - 1].timestampMs - validPoints[i - 2].timestampMs) / 1000 || 0.016;
        const accel1 = (speeds[i] - speeds[i - 1]) / dt1;
        const accel0 = (speeds[i - 1] - speeds[i - 2]) / dt2;
        const jerk = (accel1 - accel0) / ((dt1 + dt2) / 2 || 0.016);
        jerkSquaredIntegral += jerk * jerk * dt1;
      }
      const dimensionlessJerk = (Math.pow(durationSec, 3) / Math.pow(Math.max(1, drawnPathLength), 2)) * Math.max(1e-4, jerkSquaredIntegral);
      if (dimensionlessJerk > 0 && !isNaN(dimensionlessJerk)) {
        ldlj = Number((-Math.log(dimensionlessJerk)).toFixed(2));
      }
    } catch {
      // Safe fallback if numeric instability occurs
      ldlj = undefined;
    }
  }

  return {
    radialErrorMeanPx: Number(radialErrorMeanPx.toFixed(2)),
    radialErrorRmsPx: Number(radialErrorRmsPx.toFixed(2)),
    pathLengthRatio: Number(pathLengthRatio.toFixed(2)),
    velocityVariability: Number(velocityVariability.toFixed(4)),
    highFreqPerturbationScore: Number(highFreqPerturbationScore.toFixed(3)),
    drawingDurationSeconds,
    pointCount: n,
    logDimensionlessJerkLDLJ: ldlj,
  };
}

/**
 * Finger-Tapping Kinematics Analysis
 * Evaluates separation distance between thumb and index fingertips over time
 */
export function extractFingerTappingFeatures(
  distances: { distance: number; timestampMs: number }[]
): FingerTappingFeatures {
  const cleanDistances = distances
    .filter((d) => Number.isFinite(d.distance) && Number.isFinite(d.timestampMs) && d.distance >= 0)
    .slice()
    .sort((a, b) => a.timestampMs - b.timestampMs);
  const n = cleanDistances.length;
  if (n < 15) {
    return {
      cadenceTapsPerSec: 0,
      interTapIntervalCv: 0,
      amplitudeDecrementSlopePercent: 0,
      meanSeparationPx: 0,
      freezingHesitationsCount: 0,
      totalTapsDetected: 0,
      durationSeconds: 0,
    };
  }

  const durationSec = Math.max(0, (cleanDistances[n - 1].timestampMs - cleanDistances[0].timestampMs) / 1000);

  // 1. Peak & Valley Detection (Opening and Contact phases)
  // Contact occurs when distance dips near local minimum, opening reaches peak
  const peakAmplitudes: number[] = [];
  const peakTimestamps: number[] = [];
  let freezingHesitationsCount = 0;

  // Simple windowed extremum search
  const win = 3;
  for (let i = win; i < n - win; i++) {
    const cur = cleanDistances[i].distance;
    let isPeak = true;
    for (let k = -win; k <= win; k++) {
      if (k !== 0 && cleanDistances[i + k].distance >= cur) {
        isPeak = false;
        break;
      }
    }

    if (isPeak && cur > 15) { // minimum threshold to prevent jitter peaks
      // Prevent duplicate peaks within 120ms
      const lastT = peakTimestamps[peakTimestamps.length - 1] || 0;
      if (cleanDistances[i].timestampMs - lastT > 120) {
        peakAmplitudes.push(cur);
        peakTimestamps.push(cleanDistances[i].timestampMs);
      }
    }
  }

  const tapCount = peakAmplitudes.length;
  const cadenceTapsPerSec = durationSec > 0 ? tapCount / durationSec : 0;

  // 2. Inter-Tap Interval Coefficient of Variation (Rhythm Consistency)
  const intervals: number[] = [];
  for (let i = 1; i < peakTimestamps.length; i++) {
    const dt = peakTimestamps[i] - peakTimestamps[i - 1];
    intervals.push(dt);
    // Flag freezing hesitation if gap > 800ms during rapid tapping
    if (dt > 800) {
      freezingHesitationsCount++;
    }
  }

  let interTapIntervalCv = 0;
  if (intervals.length > 2) {
    const meanInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const varInterval = intervals.reduce((acc, dt) => acc + (dt - meanInterval) ** 2, 0) / intervals.length;
    interTapIntervalCv = Math.sqrt(varInterval) / (meanInterval || 1);
  }

  // 3. Amplitude Decrement Slope (Progressive reduction in tapping amplitude)
  // Linear regression of peak amplitudes over tap index
  let amplitudeDecrementSlopePercent = 0;
  if (tapCount >= 5) {
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;
    for (let i = 0; i < tapCount; i++) {
      sumX += i;
      sumY += peakAmplitudes[i];
      sumXY += i * peakAmplitudes[i];
      sumX2 += i * i;
    }
    const slope = (tapCount * sumXY - sumX * sumY) / (tapCount * sumX2 - sumX * sumX || 1);
    const initialAmp = peakAmplitudes[0] || 1;
    // Express decrement as % loss relative to first tap per cycle
    amplitudeDecrementSlopePercent = (slope / initialAmp) * 100;
  }

  const meanSeparationPx = peakAmplitudes.length > 0 ? (peakAmplitudes.reduce((a, b) => a + b, 0) / peakAmplitudes.length) : 0;

  return {
    cadenceTapsPerSec: Number(cadenceTapsPerSec.toFixed(2)),
    interTapIntervalCv: Number(interTapIntervalCv.toFixed(3)),
    amplitudeDecrementSlopePercent: Number(amplitudeDecrementSlopePercent.toFixed(2)),
    meanSeparationPx: Number(meanSeparationPx.toFixed(1)),
    freezingHesitationsCount,
    totalTapsDetected: tapCount,
    durationSeconds: Number(durationSec.toFixed(2)),
  };
}
