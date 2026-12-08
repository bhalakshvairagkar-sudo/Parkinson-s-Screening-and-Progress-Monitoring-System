import React, { useMemo, useState } from 'react';
import { Brain, ArrowRight, Sparkles } from 'lucide-react';
import { useDeviceLayout } from '../../core/responsive/useDeviceLayout';
import { useTranslation } from '../../core/i18n/useTranslation';
import { BRAIN_EXPLORER_UI } from '../../core/brain/brainRegions';

interface HomeBrainPreviewProps {
  onExploreInteractive: () => void;
}

/**
 * Home Screen 3D Brain Showcase:
 * - Plays a lightweight, silent, looping WebM of the realistic 3D brain & neural pulses
 *   on desktop/tablet devices.
 * - Uses a crisp lightweight WebP fallback with subtle CSS pulse nodes (disabled when
 *   prefers-reduced-motion is enabled) on mobile, low-power, or WebM-unsupported devices.
 */
export const HomeBrainPreview: React.FC<HomeBrainPreviewProps> = ({
  onExploreInteractive,
}) => {
  const { language } = useTranslation();
  const device = useDeviceLayout();
  const ui = BRAIN_EXPLORER_UI[language];
  const [videoFailed, setVideoFailed] = useState(false);

  const canPlayWebM = useMemo(() => {
    if (typeof document === 'undefined') return false;
    try {
      const probe = document.createElement('video');
      const result = probe.canPlayType('video/webm; codecs="vp9"') || probe.canPlayType('video/webm');
      return result === 'probably' || result === 'maybe';
    } catch {
      return false;
    }
  }, []);

  const useMobileOrLightFallback =
    device.viewportClass === 'mobile' ||
    device.lowPowerDevice ||
    device.reducedMotion ||
    !canPlayWebM ||
    videoFailed;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#071322] border border-slate-700/80 shadow-md flex flex-col justify-between h-full min-h-[clamp(148px,21dvh,225px)] group">
      {/* Visual Stage: WebM Loop (Desktop/Tablet) OR Mobile/Low-Power WebP Fallback */}
      <div className="relative flex-1 min-h-[120px] flex items-center justify-center overflow-hidden">
        {!useMobileOrLightFallback ? (
          <div key="brain-webm-stage" className="w-full h-full max-h-[210px] flex items-center justify-center">
            <video
              className="w-full h-full max-h-[210px] object-contain pointer-events-none select-none"
              src="./media/home-brain-loop.webm"
              poster="./media/home-brain-fallback.webp"
              autoPlay
              loop
              muted
              playsInline
              disablePictureInPicture
              preload="metadata"
              aria-label={ui.homeTitle}
              onError={() => setVideoFailed(true)}
            />
          </div>
        ) : (
          <div key="brain-fallback-stage" className="relative w-full h-full max-h-[210px] flex items-center justify-center">
            <img
              src="./media/home-brain-fallback.webp"
              alt={ui.homeTitle}
              className="w-full h-full max-h-[205px] object-contain pointer-events-none select-none"
              loading="eager"
            />
            {!device.reducedMotion && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
                {/* Lightweight mobile neural electrical pulse nodes */}
                <span className="absolute w-2.5 h-2.5 rounded-full bg-cyan-300/90 shadow-[0_0_12px_#22d3ee] animate-ping" style={{ top: '34%', left: '43%' }} />
                <span className="absolute w-2 h-2 rounded-full bg-teal-300/90 shadow-[0_0_10px_#2dd4bf] animate-pulse" style={{ top: '46%', left: '54%' }} />
                <span className="absolute w-2 h-2 rounded-full bg-sky-300/85 shadow-[0_0_10px_#38bdf8] animate-pulse" style={{ top: '60%', left: '47%' }} />
              </div>
            )}
          </div>
        )}

        {/* Top-left Neural Status Badge */}
        <div className="absolute top-2 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#09182c]/85 backdrop-blur-xs border border-cyan-500/35 text-[10px] font-bold text-cyan-200">
          <span
            className={`w-1.5 h-1.5 rounded-full bg-cyan-400 ${
              device.reducedMotion ? '' : 'animate-pulse'
            }`}
          />
          <span>{ui.homeBadge}</span>
        </div>
      </div>

      {/* Compact Bottom Action Footer */}
      <div className="bg-[#091627]/95 border-t border-slate-800/90 px-3 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100 truncate">
            <Brain className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">{ui.homeTitle}</span>
          </div>
          <p className="text-[10px] text-slate-400 truncate">
            {device.viewportClass === 'mobile' ? ui.homeMobileNote : ui.homeSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onExploreInteractive}
          className="shrink-0 min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1B7890] hover:bg-[#20A6A0] text-white text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shadow-xs"
        >
          <Sparkles className="w-3 h-3" />
          <span>{ui.homeExploreBtn}</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
