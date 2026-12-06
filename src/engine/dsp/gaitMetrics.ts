/**
 * Gait Kinematic Analysis & Bilateral Symmetry Feature Extraction Engine
 * Primary research workflow: Standardized walking video upload (2-4m, full body, 10-20s)
 * Secondary workflow: Live webcam pose estimation
 * 
 * Features:
 * - Cadence (steps/min) and stride time variability
 * - Bilateral step symmetry ratio
 * - Postural forward stoop angle (deg)
 * - Arm swing amplitude asymmetry index (AI %)
 * - Video Quality & Landmark Visibility tracking
 */

export interface PoseLandmarkPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  z: number;
  visibility?: number;
}

export interface GaitFrameSample {
  timestampMs: number;
  leftShoulder: PoseLandmarkPoint;
  rightShoulder: PoseLandmarkPoint;
  leftHip: PoseLandmarkPoint;
  rightHip: PoseLandmarkPoint;
  leftKnee: PoseLandmarkPoint;
  rightKnee: PoseLandmarkPoint;
  leftAnkle: PoseLandmarkPoint;
  rightAnkle: PoseLandmarkPoint;
  leftWrist: PoseLandmarkPoint;
  rightWrist: PoseLandmarkPoint;
}

export interface GaitFeatures {
  cadenceStepsPerMin: number;
  strideTimeVariabilityPercent: number;
  bilateralStepSymmetryRatio: number; // 0.0 - 1.0 (1.0 = perfect symmetry)
  postureStoopAngleDeg: number; // forward trunk flexion angle relative to vertical
  armSwingAsymmetryIndexPercent: number; // AI % = |Left - Right| / max(Left, Right) * 100
  leftArmSwingAmplitude: number;
  rightArmSwingAmplitude: number;
  // Gait Quality Metrics
  landmarkVisibilityRatio: number; // 0..1 ratio of frames with full lower limb visibility
  gaitCyclesDetected: number;
  analysisDurationSeconds: number;
}

export function extractGaitFeatures(samples: GaitFrameSample[]): GaitFeatures {
  const cleanSamples = samples.filter(
    (s) =>
      Number.isFinite(s.timestampMs) &&
      Number.isFinite(s.leftAnkle?.x) &&
      Number.isFinite(s.leftAnkle?.y) &&
      Number.isFinite(s.rightAnkle?.x) &&
      Number.isFinite(s.rightAnkle?.y)
  );
  const n = cleanSamples.length;
  if (n < 20) {
    return {
      cadenceStepsPerMin: 0,
      strideTimeVariabilityPercent: 0,
      bilateralStepSymmetryRatio: 0,
      postureStoopAngleDeg: 0,
      armSwingAsymmetryIndexPercent: 0,
      leftArmSwingAmplitude: 0,
      rightArmSwingAmplitude: 0,
      landmarkVisibilityRatio: 0,
      gaitCyclesDetected: 0,
      analysisDurationSeconds: 0,
    };
  }

  const durationSec = Math.max(0, (cleanSamples[n - 1].timestampMs - cleanSamples[0].timestampMs) / 1000);

  // 1. Landmark Visibility Tracking (Confidence Gating factor)
  let visibleFrames = 0;
  for (let i = 0; i < n; i++) {
    const s = cleanSamples[i];
    const avgVis =
      ((s.leftAnkle.visibility ?? 1) +
        (s.rightAnkle.visibility ?? 1) +
        (s.leftHip.visibility ?? 1) +
        (s.rightHip.visibility ?? 1)) / 4;
    if (avgVis > 0.5) visibleFrames++;
  }
  const landmarkVisibilityRatio = visibleFrames / n;

  // 2. Arm Swing Trajectory & Asymmetry Index (AI)
  // Distance from wrist to corresponding hip in sagittal plane (y and x displacement)
  const leftArmDisplacements: number[] = [];
  const rightArmDisplacements: number[] = [];

  for (let i = 0; i < n; i++) {
    const s = cleanSamples[i];
    const leftDist = Math.hypot(s.leftWrist.x - s.leftHip.x, s.leftWrist.y - s.leftHip.y);
    const rightDist = Math.hypot(s.rightWrist.x - s.rightHip.x, s.rightWrist.y - s.rightHip.y);
    leftArmDisplacements.push(leftDist);
    rightArmDisplacements.push(rightDist);
  }

  const leftMax = Math.max(...leftArmDisplacements);
  const leftMin = Math.min(...leftArmDisplacements);
  const leftArmSwingAmplitude = leftMax - leftMin;

  const rightMax = Math.max(...rightArmDisplacements);
  const rightMin = Math.min(...rightArmDisplacements);
  const rightArmSwingAmplitude = rightMax - rightMin;

  const maxArmSwing = Math.max(leftArmSwingAmplitude, rightArmSwingAmplitude, 0.001);
  const armSwingAsymmetryIndexPercent = (Math.abs(leftArmSwingAmplitude - rightArmSwingAmplitude) / maxArmSwing) * 100;

  // 3. Postural Forward Stoop Angle
  // Angle of torso vector (mid-hip to mid-shoulder) relative to vertical (0, -1)
  const stoopAngles: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = cleanSamples[i];
    const midShoulderX = (s.leftShoulder.x + s.rightShoulder.x) / 2;
    const midShoulderY = (s.leftShoulder.y + s.rightShoulder.y) / 2;
    const midHipX = (s.leftHip.x + s.rightHip.x) / 2;
    const midHipY = (s.leftHip.y + s.rightHip.y) / 2;

    const dx = midShoulderX - midHipX;
    const dy = midShoulderY - midHipY; // negative when upright

    // In 2D plane, angle with respect to true vertical
    const angleRad = Math.atan2(Math.abs(dx), Math.abs(dy));
    const angleDeg = (angleRad * 180) / Math.PI;
    stoopAngles.push(angleDeg);
  }
  const postureStoopAngleDeg = stoopAngles.reduce((a, b) => a + b, 0) / (stoopAngles.length || 1);

  // 4. Ankle Step Cadence & Bilateral Step Timing
  // Compute Euclidean distance between ankles over time (peaks represent maximum step separation)
  const ankleSeparation: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = cleanSamples[i];
    const dist = Math.hypot(s.leftAnkle.x - s.rightAnkle.x, s.leftAnkle.y - s.rightAnkle.y);
    ankleSeparation.push(dist);
  }

  // Peak detection on ankle separation
  const stepTimestamps: number[] = [];
  const stepAmplitudes: number[] = [];
  for (let i = 2; i < n - 2; i++) {
    if (
      ankleSeparation[i] > ankleSeparation[i - 1] &&
      ankleSeparation[i] > ankleSeparation[i + 1] &&
      ankleSeparation[i] > 0.05
    ) {
      const lastT = stepTimestamps[stepTimestamps.length - 1] || 0;
      if (cleanSamples[i].timestampMs - lastT > 300) { // minimum 300ms between steps
        stepTimestamps.push(cleanSamples[i].timestampMs);
        stepAmplitudes.push(ankleSeparation[i]);
      }
    }
  }

  const stepsDetected = stepTimestamps.length;
  const gaitCyclesDetected = Math.floor(stepsDetected / 2);
  const cadenceStepsPerMin = durationSec > 0 ? (stepsDetected / durationSec) * 60 : 0;

  // Stride time variability & step symmetry
  let strideTimeVariabilityPercent = 0;
  let bilateralStepSymmetryRatio = 0.95;

  if (stepTimestamps.length >= 4) {
    const stepIntervals: number[] = [];
    for (let i = 1; i < stepTimestamps.length; i++) {
      stepIntervals.push(stepTimestamps[i] - stepTimestamps[i - 1]);
    }
    const meanInterval = stepIntervals.reduce((a, b) => a + b, 0) / stepIntervals.length;
    const varInterval = stepIntervals.reduce((acc, dt) => acc + (dt - meanInterval) ** 2, 0) / stepIntervals.length;
    strideTimeVariabilityPercent = (Math.sqrt(varInterval) / (meanInterval || 1)) * 100;

    // Alternate steps (left vs right swing lengths)
    const leftSteps = stepAmplitudes.filter((_, idx) => idx % 2 === 0);
    const rightSteps = stepAmplitudes.filter((_, idx) => idx % 2 === 1);
    if (leftSteps.length > 0 && rightSteps.length > 0) {
      const avgLeft = leftSteps.reduce((a, b) => a + b, 0) / leftSteps.length;
      const avgRight = rightSteps.reduce((a, b) => a + b, 0) / rightSteps.length;
      const minStep = Math.min(avgLeft, avgRight);
      const maxStep = Math.max(avgLeft, avgRight, 0.001);
      bilateralStepSymmetryRatio = minStep / maxStep;
    }
  }

  return {
    cadenceStepsPerMin: Number(cadenceStepsPerMin.toFixed(1)),
    strideTimeVariabilityPercent: Number(strideTimeVariabilityPercent.toFixed(2)),
    bilateralStepSymmetryRatio: Number(bilateralStepSymmetryRatio.toFixed(3)),
    postureStoopAngleDeg: Number(postureStoopAngleDeg.toFixed(1)),
    armSwingAsymmetryIndexPercent: Number(armSwingAsymmetryIndexPercent.toFixed(1)),
    leftArmSwingAmplitude: Number(leftArmSwingAmplitude.toFixed(3)),
    rightArmSwingAmplitude: Number(rightArmSwingAmplitude.toFixed(3)),
    landmarkVisibilityRatio: Number(landmarkVisibilityRatio.toFixed(3)),
    gaitCyclesDetected,
    analysisDurationSeconds: Number(durationSec.toFixed(2)),
  };
}
