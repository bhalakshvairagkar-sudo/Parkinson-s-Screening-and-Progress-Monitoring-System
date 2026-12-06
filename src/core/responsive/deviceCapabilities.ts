/**
 * Device Capability, Orientation, Reduced-Motion & Low-End Optimization Helpers
 */

export interface DeviceCapabilityProfile {
  reducedMotion: boolean;
  lowPowerDevice: boolean;
  hardwareConcurrency: number | null;
  viewportClass: 'mobile' | 'tablet' | 'desktop';
  orientation: 'portrait' | 'landscape';
  isCompactHeight: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

export function classifyViewportWidth(widthPx: number): 'mobile' | 'tablet' | 'desktop' {
  if (!Number.isFinite(widthPx) || widthPx < 640) return 'mobile';
  if (widthPx < 1024) return 'tablet';
  return 'desktop';
}

export function prefersReducedMotionMedia(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    // ignore headless/Node errors
  }
  return false;
}

export function detectDeviceCapabilities(): DeviceCapabilityProfile {
  const reducedMotion = prefersReducedMotionMedia();
  let cores: number | null = null;
  let saveData = false;
  let width = 1280;
  let height = 800;

  try {
    if (typeof navigator !== 'undefined') {
      if (typeof navigator.hardwareConcurrency === 'number') {
        cores = navigator.hardwareConcurrency;
      }
      const conn = (navigator as { connection?: { saveData?: boolean } }).connection;
      if (conn?.saveData) {
        saveData = true;
      }
    }
    if (typeof window !== 'undefined') {
      width = window.innerWidth || 1280;
      height = window.innerHeight || 800;
    }
  } catch {
    // ignore
  }

  const lowPowerDevice = saveData || (cores !== null && cores <= 2);

  return {
    reducedMotion,
    lowPowerDevice,
    hardwareConcurrency: cores,
    viewportClass: classifyViewportWidth(width),
    orientation: width >= height ? 'landscape' : 'portrait',
    isCompactHeight: height <= 560,
    viewportWidth: width,
    viewportHeight: height,
  };
}

export function applyDeviceOptimizationAttributes(profile: DeviceCapabilityProfile): void {
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      const el = document.documentElement;
      el.dataset.reducedMotion = profile.reducedMotion ? 'true' : 'false';
      el.dataset.lowPower = profile.lowPowerDevice ? 'true' : 'false';
      el.dataset.viewport = profile.viewportClass;
      el.dataset.orientation = profile.orientation;
      el.dataset.compactHeight = profile.isCompactHeight ? 'true' : 'false';
    }
  } catch {
    // ignore DOM errors in Node
  }
}
