/**
 * Smartphone Front ('user') & Back ('environment') Camera Selection,
 * Stream Opening with Safe Laptop Fallback, and Localized Camera Copy (EN/HI/MR).
 */
import type { LanguageCode } from '../i18n/translations';

export type CameraFacingMode = 'user' | 'environment';

const CAMERA_FACING_KEY = 'pi_v2_camera_facing';

export interface CameraUiCopy {
  frontCamera: string;
  backCamera: string;
  switchToBack: string;
  switchToFront: string;
  activeBadgeFront: string;
  activeBadgeBack: string;
  unavailableHint: string;
}

export const CAMERA_UI_COPY: Record<LanguageCode, CameraUiCopy> = {
  en: {
    frontCamera: 'Front Camera',
    backCamera: 'Back Camera',
    switchToBack: 'Back Cam',
    switchToFront: 'Front Cam',
    activeBadgeFront: 'Front Cam',
    activeBadgeBack: 'Back Cam',
    unavailableHint: 'Only one camera was detected on this device.',
  },
  hi: {
    frontCamera: 'फ्रंट कैमरा',
    backCamera: 'बैक कैमरा',
    switchToBack: 'बैक कैमरा',
    switchToFront: 'फ्रंट कैमरा',
    activeBadgeFront: 'फ्रंट',
    activeBadgeBack: 'बैक',
    unavailableHint: 'इस डिवाइस पर केवल एक कैमरा उपलब्ध है।',
  },
  mr: {
    frontCamera: 'पुढचा कॅमेरा',
    backCamera: 'मागील कॅमेरा',
    switchToBack: 'मागील कॅमेरा',
    switchToFront: 'पुढचा कॅमेरा',
    activeBadgeFront: 'पुढचा',
    activeBadgeBack: 'मागील',
    unavailableHint: 'या उपकरणावर फक्त एकच कॅमेरा उपलब्ध आहे.',
  },
};

export function getInitialCameraFacing(defaultMode: CameraFacingMode = 'user'): CameraFacingMode {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const saved = globalThis.localStorage.getItem(CAMERA_FACING_KEY);
      if (saved === 'user' || saved === 'environment') {
        return saved;
      }
    }
  } catch {
    // ignore storage errors
  }
  return defaultMode;
}

export function saveCameraFacing(mode: CameraFacingMode): void {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(CAMERA_FACING_KEY, mode);
    }
  } catch {
    // ignore storage errors
  }
}

export function getNextCameraFacing(current: CameraFacingMode): CameraFacingMode {
  return current === 'user' ? 'environment' : 'user';
}

export function shouldMirrorCameraPreview(facing: CameraFacingMode): boolean {
  return facing === 'user';
}

export function buildCameraConstraints(
  facingMode: CameraFacingMode,
  exact = false
): MediaStreamConstraints {
  return {
    video: {
      facingMode: exact ? { exact: facingMode } : { ideal: facingMode },
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 30 },
    },
    audio: false,
  };
}

export interface OpenedCameraStream {
  stream: MediaStream;
  activeFacing: CameraFacingMode;
  fellBackToSingleCamera: boolean;
}

/**
 * Opens front or back camera cleanly on smartphones (trying exact facingMode first
 * so Android/iOS switches lenses reliably) and falls back safely on single-webcam laptops.
 */
export async function openCameraWithFallback(
  requestedFacing: CameraFacingMode
): Promise<OpenedCameraStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API is unavailable in this browser.');
  }

  let stream: MediaStream;
  let fellBackToSingleCamera = false;

  try {
    stream = await navigator.mediaDevices.getUserMedia(
      buildCameraConstraints(requestedFacing, true)
    );
  } catch {
    try {
      stream = await navigator.mediaDevices.getUserMedia(
        buildCameraConstraints(requestedFacing, false)
      );
      fellBackToSingleCamera = requestedFacing === 'environment';
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      fellBackToSingleCamera = true;
    }
  }

  const videoTrack = stream.getVideoTracks()[0];
  const reportedFacing = videoTrack?.getSettings?.().facingMode;
  const activeFacing: CameraFacingMode =
    reportedFacing === 'environment'
      ? 'environment'
      : reportedFacing === 'user'
      ? 'user'
      : fellBackToSingleCamera
      ? 'user'
      : requestedFacing;

  return {
    stream,
    activeFacing,
    fellBackToSingleCamera: fellBackToSingleCamera && activeFacing !== requestedFacing,
  };
}
