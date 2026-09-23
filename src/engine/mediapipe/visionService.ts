/**
 * MediaPipe Tasks Vision Service
 * Provides singleton instances of HandLandmarker and PoseLandmarker using @mediapipe/tasks-vision.
 * 
 * Supports:
 * - Real-time HandLandmarker for Hand Tremor (wrist, MCP, fingertips)
 * - Real-time HandLandmarker for Finger Tapping (thumb tip, index tip separation)
 * - Real-time PoseLandmarker for Gait Analysis (hips, knees, ankles, shoulders, wrists)
 * - Automatic WASM delegate setup with graceful error handling and fallback
 */

import { FilesetResolver, HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision';

let visionFilesetPromise: Promise<any> | null = null;
let handLandmarkerInstance: HandLandmarker | null = null;
let poseLandmarkerInstance: PoseLandmarker | null = null;

const WASM_CDN_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const POSE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

function getVisionFileset() {
  if (!visionFilesetPromise) {
    visionFilesetPromise = FilesetResolver.forVisionTasks(WASM_CDN_URL).catch((err) => {
      console.warn('Failed to load MediaPipe WASM from CDN:', err);
      visionFilesetPromise = null;
      throw err;
    });
  }
  return visionFilesetPromise;
}

export async function getHandLandmarker(): Promise<HandLandmarker | null> {
  if (handLandmarkerInstance) return handLandmarkerInstance;

  try {
    const vision = await getVisionFileset();
    handLandmarkerInstance = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: HAND_MODEL_URL,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    return handLandmarkerInstance;
  } catch (gpuErr) {
    console.warn('GPU HandLandmarker failed, trying CPU fallback:', gpuErr);
    try {
      const vision = await getVisionFileset();
      handLandmarkerInstance = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: HAND_MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      return handLandmarkerInstance;
    } catch (cpuErr) {
      console.warn('MediaPipe HandLandmarker unavailable; fallback motion tracking enabled:', cpuErr);
      return null;
    }
  }
}

export async function getPoseLandmarker(): Promise<PoseLandmarker | null> {
  if (poseLandmarkerInstance) return poseLandmarkerInstance;

  try {
    const vision = await getVisionFileset();
    poseLandmarkerInstance = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: POSE_MODEL_URL,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    return poseLandmarkerInstance;
  } catch (gpuErr) {
    console.warn('GPU PoseLandmarker failed, trying CPU fallback:', gpuErr);
    try {
      const vision = await getVisionFileset();
      poseLandmarkerInstance = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: POSE_MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      return poseLandmarkerInstance;
    } catch (cpuErr) {
      console.warn('MediaPipe PoseLandmarker unavailable; fallback pose estimation enabled:', cpuErr);
      return null;
    }
  }
}
