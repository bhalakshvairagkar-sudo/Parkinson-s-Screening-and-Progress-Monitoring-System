import React from 'react';
import { SwitchCamera } from 'lucide-react';
import {
  CAMERA_UI_COPY,
  CameraFacingMode,
  getNextCameraFacing,
} from '../../core/camera/cameraFacing';
import { useTranslation } from '../../core/i18n/useTranslation';

interface CameraFacingToggleProps {
  facing: CameraFacingMode;
  onToggle: (nextFacing: CameraFacingMode) => void;
  disabled?: boolean;
  switching?: boolean;
  notice?: string | null;
}

export const CameraFacingToggle: React.FC<CameraFacingToggleProps> = ({
  facing,
  onToggle,
  disabled = false,
  switching = false,
  notice = null,
}) => {
  const { language } = useTranslation();
  const copy = CAMERA_UI_COPY[language];
  const next = getNextCameraFacing(facing);
  const label = next === 'environment' ? copy.switchToBack : copy.switchToFront;
  const title = next === 'environment' ? copy.backCamera : copy.frontCamera;

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => onToggle(next)}
        disabled={disabled || switching}
        title={title}
        aria-label={title}
        className={`min-h-[34px] px-2.5 py-1 rounded-full backdrop-blur-md text-[11px] font-bold border flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm ${
          facing === 'environment'
            ? 'bg-[#1B7890]/90 text-white border-cyan-300/60'
            : 'bg-slate-900/85 hover:bg-slate-800 text-slate-100 border-slate-600/80'
        }`}
      >
        <SwitchCamera className={`w-3.5 h-3.5 ${switching ? 'animate-spin' : ''}`} />
        <span>{label}</span>
      </button>
      {notice && (
        <span className="px-2 py-0.5 rounded bg-amber-950/90 border border-amber-500/40 text-[10px] text-amber-200 font-medium">
          {notice}
        </span>
      )}
    </div>
  );
};
