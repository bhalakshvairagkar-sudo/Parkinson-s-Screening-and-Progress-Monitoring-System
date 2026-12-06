import { useEffect, useState } from 'react';
import {
  applyDeviceOptimizationAttributes,
  detectDeviceCapabilities,
  DeviceCapabilityProfile,
} from './deviceCapabilities';

export function useDeviceLayout(): DeviceCapabilityProfile {
  const [profile, setProfile] = useState<DeviceCapabilityProfile>(() => detectDeviceCapabilities());

  useEffect(() => {
    const sync = () => {
      const next = detectDeviceCapabilities();
      applyDeviceOptimizationAttributes(next);
      setProfile((prev) =>
        prev.viewportClass === next.viewportClass &&
        prev.orientation === next.orientation &&
        prev.isCompactHeight === next.isCompactHeight &&
        prev.reducedMotion === next.reducedMotion &&
        prev.lowPowerDevice === next.lowPowerDevice &&
        prev.viewportWidth === next.viewportWidth &&
        prev.viewportHeight === next.viewportHeight
          ? prev
          : next
      );
    };

    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    mq?.addEventListener?.('change', sync);

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      mq?.removeEventListener?.('change', sync);
    };
  }, []);

  return profile;
}
