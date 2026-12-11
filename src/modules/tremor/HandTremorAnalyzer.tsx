import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Camera, RefreshCw, CheckCircle2, AlertTriangle, Activity, BarChart2, Play, HelpCircle, Cpu, Radio, BookOpen } from 'lucide-react';
import { TestResult } from '../../types';
import { extractTremorSpectralFeatures, TremorSpectralFeatures } from '../../engine/dsp/fft';
import { evaluateTremorQuality } from '../../engine/confidenceGating';
import { ALGORITHM_VERSION, FEATURE_VERSION } from '../../engine/fusionEngine';
import { getHandLandmarker } from '../../engine/mediapipe/visionService';
import { predictTremorScore } from '../../engine/models/modalityMLModels';
import { TaskDirectionGuide } from '../../components/shared/TaskDirectionGuide';
import { CameraFacingToggle } from '../../components/shared/CameraFacingToggle';
import {
  CAMERA_UI_COPY,
  CameraFacingMode,
  getInitialCameraFacing,
  openCameraWithFallback,
  saveCameraFacing,
  shouldMirrorCameraPreview,
} from '../../core/camera/cameraFacing';
import { TRANSLATIONS } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant, useVoiceCommandHandler } from '../../core/speech/useVoiceAssistant';
import type { VoiceCommandIntent } from '../../core/speech/commands';

interface HandTremorAnalyzerProps {
  onComplete: (result: TestResult) => void;
  onCancel?: () => void;
  screenLayer?: 'guide' | 'workspace';
  onScreenLayerChange?: (layer: 'guide' | 'workspace') => void;
  showTechnicalDetails?: boolean;
}

const HAND_CONNECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export const HandTremorAnalyzer: React.FC<HandTremorAnalyzerProps> = ({
  onComplete,
  screenLayer: controlledLayer,
  onScreenLayerChange,
  showTechnicalDetails = false,
}) => {
  const { language, t } = useTranslation();
  const { preferences: voicePrefs, effectiveVoiceLanguage, speak } = useVoiceAssistant();
  const modCopy = t.modalities.tremor;
  const [internalLayer, setInternalLayer] = useState<'guide' | 'workspace'>('guide');
  const screenLayer = controlledLayer ?? internalLayer;
  const setScreenLayer = (layer: 'guide' | 'workspace') => {
    setInternalLayer(layer);
    onScreenLayerChange?.(layer);
  };
  const [phase, setPhase] = useState<'idle' | 'countdown' | 'recording' | 'completed'>('idle');
  const [countdown, setCountdown] = useState(3);
  const [secondsRemaining, setSecondsRemaining] = useState(10);
  const [hasCamera, setHasCamera] = useState(false);
  const [visionReady, setVisionReady] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<CameraFacingMode>(() =>
    getInitialCameraFacing('user')
  );
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [videoAspect, setVideoAspect] = useState<number>(4 / 3);
  const [modelType, setModelType] = useState<'ml_calibrated' | 'heuristic_baseline'>('ml_calibrated');

  // Live telemetry
  const [liveDisplacements, setLiveDisplacements] = useState<number[]>([]);
  const [spectralFeatures, setSpectralFeatures] = useState<TremorSpectralFeatures | null>(null);
  const [qualityFlags, setQualityFlags] = useState<string[]>([]);
  const [testScore, setTestScore] = useState<number | null>(null);
  const [testConfidence, setTestConfidence] = useState<number | null>(null);
  const [handDetected, setHandDetected] = useState(false);
  const [liveAmplitude, setLiveAmplitude] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const displacementHistoryRef = useRef<number[]>([]);
  const trailRef = useRef<Array<{ x: number; y: number }>>([]);
  const recordingStartTimeRef = useRef<number>(0);
  const prevCoordRef = useRef<{ x: number; y: number } | null>(null);
  const landmarkerRef = useRef<any>(null);
  const totalRecordedFramesRef = useRef<number>(0);
  const detectedRecordedFramesRef = useRef<number>(0);

  // Initialize camera (front or back) and MediaPipe Hand Landmarker only when entering Step 2 Workspace
  useEffect(() => {
    if (screenLayer !== 'workspace') return;
    let isMounted = true;

    async function initVisionAndCamera() {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      try {
        const opened = await openCameraWithFallback(cameraFacing);

        if (!isMounted) {
          opened.stream.getTracks().forEach((tr) => tr.stop());
          return;
        }

        streamRef.current = opened.stream;
        if (videoRef.current) {
          videoRef.current.srcObject = opened.stream;
          await videoRef.current.play();
          if (videoRef.current.videoWidth > 0 && videoRef.current.videoHeight > 0) {
            setVideoAspect(videoRef.current.videoWidth / videoRef.current.videoHeight);
          }
        }
        setHasCamera(true);
        setSwitchingCamera(false);
        if (opened.fellBackToSingleCamera) {
          setCameraNotice(CAMERA_UI_COPY[language].unavailableHint);
        } else {
          setCameraNotice(null);
        }

        // Load real MediaPipe Hand Landmarker
        if (!landmarkerRef.current) {
          const landmarker = await getHandLandmarker();
          if (isMounted) {
            landmarkerRef.current = landmarker;
            setVisionReady(true);
          }
        } else if (isMounted) {
          setVisionReady(true);
        }
      } catch (err) {
        console.warn('Camera or MediaPipe initialization notice:', err);
        if (isMounted) {
          setHasCamera(false);
          setSwitchingCamera(false);
        }
      }
    }

    initVisionAndCamera();

    return () => {
      isMounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [cameraFacing, language, screenLayer]);

  const handleToggleCameraFacing = (nextFacing: CameraFacingMode) => {
    setSwitchingCamera(true);
    setCameraNotice(null);
    saveCameraFacing(nextFacing);
    setCameraFacing(nextFacing);
  };

  // Frame processing loop with real MediaPipe tracking
  useEffect(() => {
    let lastVideoTime = -1;

    const processFrame = () => {
      if (videoRef.current && canvasRef.current) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        if (ctx && video.readyState >= 2) {
          if (
            video.videoWidth > 0 &&
            video.videoHeight > 0 &&
            (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)
          ) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // Subtle calibration crosshair reticle
          const cx = canvas.width / 2;
          const cy = canvas.height / 2;
          ctx.save();
          ctx.strokeStyle = 'rgba(32, 166, 160, 0.25)';
          ctx.lineWidth = 1;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(canvas.width, canvas.height) * 0.3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          let currentDisp = 0;
          let handFound = false;

          // Real MediaPipe Hand Landmarker inference
          if (landmarkerRef.current && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            try {
              const results = landmarkerRef.current.detectForVideo(video, performance.now());
              if (results && results.landmarks && results.landmarks.length > 0) {
                handFound = true;
                const landmarks = results.landmarks[0]; // first hand

                // Draw anatomical bone connections
                ctx.save();
                ctx.strokeStyle = 'rgba(32, 166, 160, 0.85)';
                ctx.lineWidth = 2.2;
                ctx.lineCap = 'round';
                HAND_CONNECTIONS.forEach(([startIdx, endIdx]) => {
                  const p1 = landmarks[startIdx];
                  const p2 = landmarks[endIdx];
                  if (p1 && p2) {
                    ctx.beginPath();
                    ctx.moveTo(p1.x * canvas.width, p1.y * canvas.height);
                    ctx.lineTo(p2.x * canvas.width, p2.y * canvas.height);
                    ctx.stroke();
                  }
                });

                // Draw landmarks with key nodes emphasized
                landmarks.forEach((pt: { x: number; y: number }, idx: number) => {
                  const isKey = idx === 0 || idx === 8 || idx === 12;
                  ctx.beginPath();
                  ctx.arc(pt.x * canvas.width, pt.y * canvas.height, isKey ? 5.5 : 3, 0, 2 * Math.PI);
                  ctx.fillStyle = isKey ? '#38bdf8' : '#e2e8f0';
                  ctx.fill();
                  if (isKey) {
                    ctx.strokeStyle = '#0f172a';
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                  }
                });

                // Landmark 0: Wrist, 8: Index Tip, 12: Middle Tip
                const wrist = landmarks[0];
                const indexTip = landmarks[8];
                const middleTip = landmarks[12];

                // Measure instantaneous 2D displacement of center of hand
                const currentCoord = {
                  x: (wrist.x + indexTip.x + middleTip.x) / 3,
                  y: (wrist.y + indexTip.y + middleTip.y) / 3,
                };

                // Draw recent trajectory trail
                trailRef.current.push({ x: currentCoord.x * canvas.width, y: currentCoord.y * canvas.height });
                if (trailRef.current.length > 18) trailRef.current.shift();
                if (trailRef.current.length > 1) {
                  ctx.beginPath();
                  ctx.moveTo(trailRef.current[0].x, trailRef.current[0].y);
                  for (let i = 1; i < trailRef.current.length; i++) {
                    ctx.lineTo(trailRef.current[i].x, trailRef.current[i].y);
                  }
                  ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
                  ctx.lineWidth = 2;
                  ctx.stroke();
                }

                // Anchor ring on tracked centroid
                ctx.beginPath();
                ctx.arc(currentCoord.x * canvas.width, currentCoord.y * canvas.height, 8, 0, Math.PI * 2);
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.restore();

                if (prevCoordRef.current) {
                  const dx = currentCoord.x - prevCoordRef.current.x;
                  const dy = currentCoord.y - prevCoordRef.current.y;
                  currentDisp = Math.sqrt(dx * dx + dy * dy);
                }
                prevCoordRef.current = currentCoord;
              } else {
                trailRef.current = [];
              }
            } catch (inferErr) {
              console.warn('Inference frame error:', inferErr);
            }
          }

          setHandDetected(handFound);
          setLiveAmplitude(Math.round(currentDisp * 10000) / 10);

          if (phase === 'recording') {
            totalRecordedFramesRef.current += 1;
            if (handFound) {
              detectedRecordedFramesRef.current += 1;
              displacementHistoryRef.current.push(currentDisp);
            } else {
              displacementHistoryRef.current.push(0);
            }

            if (displacementHistoryRef.current.length > 300) {
              displacementHistoryRef.current.shift();
            }
            setLiveDisplacements([...displacementHistoryRef.current.slice(-60)]);
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(processFrame);
    };

    animFrameRef.current = requestAnimationFrame(processFrame);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [phase, hasCamera]);

  const finishAnalysis = useCallback((isSimulatedBenchmark = false) => {
    setPhase('completed');
    const signal = displacementHistoryRef.current;
    const duration = Math.max(0.5, (performance.now() - recordingStartTimeRef.current) / 1000 || 10);
    const measuredFps = isSimulatedBenchmark
      ? 30
      : Math.max(1, totalRecordedFramesRef.current / duration);
    const trackingRatio = isSimulatedBenchmark
      ? 0.90
      : hasCamera && totalRecordedFramesRef.current > 0
      ? detectedRecordedFramesRef.current / totalRecordedFramesRef.current
      : 0;
    const grossMotionSpikes = signal.filter((v) => v > 0.05).length;

    const spectral = extractTremorSpectralFeatures(signal, measuredFps);
    setSpectralFeatures(spectral);

    // Evaluate Quality & Confidence Gating using true telemetry
    const quality = evaluateTremorQuality({
      handLandmarkConfidence: trackingRatio,
      frameRateFps: measuredFps,
      durationSeconds: duration,
      grossMotionSpikes,
    });

    setQualityFlags(quality.flags);
    setTestConfidence(quality.confidence);

    const rawFeatures = {
      dominantFrequencyHz: spectral.dominantFrequencyHz,
      dominantAmplitude: spectral.dominantAmplitude,
      candidateBandPower4to7Hz: spectral.candidateBandPower4to7Hz,
      physioBandPower8to12Hz: spectral.physioBandPower8to12Hz,
      spectralPurity: spectral.spectralPurity,
    };

    // ML Model Scoring vs Heuristic Baseline
    const finalScore = predictTremorScore(rawFeatures, modelType);
    setTestScore(finalScore);

    const result: TestResult = {
      testId: 'tremor',
      testName: 'Hand Tremor Detection',
      score: finalScore,
      confidence: quality.confidence,
      quality_status: quality.status,
      quality_flags: isSimulatedBenchmark
        ? [...quality.flags, 'Simulated benchmark waveform (not live sensor capture)']
        : quality.flags,
      features: rawFeatures,
      algorithm_version: ALGORITHM_VERSION,
      feature_version: FEATURE_VERSION,
      timestamp: new Date().toISOString(),
      summaryNote: `Dominant freq: ${spectral.dominantFrequencyHz} Hz, candidate 4-7Hz power ratio: ${(spectral.candidateBandPower4to7Hz * 100).toFixed(1)}% (Model: ${modelType}${isSimulatedBenchmark ? ', simulated' : ''})`,
    };

    onComplete(result);
  }, [hasCamera, modelType, onComplete]);

  // Countdown timer
  useEffect(() => {
    if (phase === 'countdown') {
      if (countdown > 1) {
        const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
        return () => clearTimeout(timer);
      } else {
        const timer = setTimeout(() => {
          setPhase('recording');
          setSecondsRemaining(10);
          setSpectralFeatures(null);
          displacementHistoryRef.current = [];
          trailRef.current = [];
          totalRecordedFramesRef.current = 0;
          detectedRecordedFramesRef.current = 0;
          prevCoordRef.current = null;
          recordingStartTimeRef.current = performance.now();
        }, 1000);
        return () => clearTimeout(timer);
      }
    }
  }, [phase, countdown]);

  // Recording countdown
  useEffect(() => {
    if (phase === 'recording') {
      if (secondsRemaining > 0) {
        const timer = setTimeout(() => setSecondsRemaining((s) => s - 1), 1000);
        return () => clearTimeout(timer);
      } else {
        finishAnalysis(false);
      }
    }
  }, [phase, secondsRemaining, finishAnalysis]);

  const handleStart = useCallback(() => {
    setCountdown(3);
    setPhase('countdown');
  }, []);

  const handleVoiceCommand = useCallback(
    (intent: VoiceCommandIntent) => {
      if (screenLayer !== 'workspace') return;
      if (intent === 'start' && (phase === 'idle' || phase === 'completed')) {
        handleStart();
        if (voicePrefs.enabled) {
          speak(TRANSLATIONS[effectiveVoiceLanguage].modalities.tremor.runningButton);
        }
      }
    },
    [effectiveVoiceLanguage, handleStart, phase, screenLayer, speak, voicePrefs.enabled]
  );

  useVoiceCommandHandler(handleVoiceCommand);

  const handleLoadBenchmark = () => {
    const simulatedSignal: number[] = [];
    for (let i = 0; i < 300; i++) {
      const t = i / 30;
      const tremor = 0.015 * Math.sin(2 * Math.PI * 5.1 * t);
      const noise = (Math.random() - 0.5) * 0.002;
      simulatedSignal.push(Math.abs(tremor + noise));
    }
    displacementHistoryRef.current = simulatedSignal;
    setLiveDisplacements(simulatedSignal.slice(-60));
    recordingStartTimeRef.current = performance.now() - 10000;
    finishAnalysis(true);
  };

  // Precompute SVG waveform polyline
  const waveformSvg = useMemo(() => {
    const W = 320;
    const H = 88;
    if (liveDisplacements.length < 2) return null;
    const maxVal = Math.max(0.02, ...liveDisplacements);
    const pts = liveDisplacements.map((val, idx) => {
      const x = (idx / Math.max(1, liveDisplacements.length - 1)) * W;
      const y = H - 8 - (val / maxVal) * (H - 18);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const areaPts = `0,${H} ${pts.join(' ')} ${W},${H}`;
    return { line: pts.join(' '), area: areaPts, W, H };
  }, [liveDisplacements]);

  // Precompute 0-14 Hz spectral bins for FFT plot
  const spectrumBins = useMemo(() => {
    if (!spectralFeatures || spectralFeatures.frequencies.length === 0) return [];
    const bins: Array<{ hz: number; mag: number; band: 'cand' | 'phys' | 'other' }> = [];
    const maxHz = 14;
    for (let i = 0; i < spectralFeatures.frequencies.length; i++) {
      const hz = spectralFeatures.frequencies[i];
      if (hz >= 0.5 && hz <= maxHz) {
        bins.push({
          hz,
          mag: spectralFeatures.magnitudes[i] || 0,
          band: hz >= 4 && hz <= 7 ? 'cand' : hz >= 8 && hz <= 12 ? 'phys' : 'other',
        });
      }
    }
    const maxMag = Math.max(1e-6, ...bins.map((b) => b.mag));
    return bins.map((b) => ({ ...b, norm: b.mag / maxMag }));
  }, [spectralFeatures]);

  const recordingProgressPct = phase === 'recording' ? Math.round(((10 - secondsRemaining) / 10) * 100) : 0;

  if (screenLayer === 'guide') {
    return (
      <TaskDirectionGuide
        modality="tremor"
        icon={<Activity className="w-6 h-6" />}
        versionLabel={`MediaPipe 21-Keypoint v${ALGORITHM_VERSION}`}
        showTechnicalDetails={showTechnicalDetails}
        onProceed={() => setScreenLayer('workspace')}
        onLoadBenchmark={() => {
          setScreenLayer('workspace');
          handleLoadBenchmark();
        }}
        extraControls={
          <button
            onClick={() => setModelType((m) => (m === 'ml_calibrated' ? 'heuristic_baseline' : 'ml_calibrated'))}
            className={`text-xs px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all ${
              modelType === 'ml_calibrated'
                ? 'bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300 border-teal-300 dark:border-teal-500/40'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{modelType === 'ml_calibrated' ? 'Trained ML Model' : 'Heuristic Baseline'}</span>
          </button>
        }
      />
    );
  }

  return (
    <div className="bg-white dark:bg-[#0e1a2b] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm dark:shadow-xl w-full flex-1 flex flex-col justify-between transition-colors">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 mb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 rounded-xl text-[#1B7890] dark:text-teal-400">
            <Activity className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#102438] dark:text-slate-100 flex flex-wrap items-center gap-2">
              {modCopy.simpleTitle}
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 font-semibold">
                {t.progress.step2Of2}
              </span>
              {showTechnicalDetails && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 font-normal">
                  v{ALGORITHM_VERSION}
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {modCopy.everydayDesc}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setScreenLayer('guide')}
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#1B7890] dark:text-teal-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.actions.viewGuideAgain}</span>
          </button>

          {showTechnicalDetails && (
            <button
              onClick={() => setModelType(m => m === 'ml_calibrated' ? 'heuristic_baseline' : 'ml_calibrated')}
              className={`min-h-[40px] text-xs px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all ${
                modelType === 'ml_calibrated'
                  ? 'bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300 border-teal-300 dark:border-teal-500/40'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
              title="Toggle between Trained ML Model and Heuristic Baseline"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>{modelType === 'ml_calibrated' ? 'Trained ML Model' : 'Heuristic Baseline'}</span>
            </button>
          )}

          <button
            onClick={handleLoadBenchmark}
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BarChart2 className="w-4 h-4 text-[#1B7890] dark:text-teal-400" />
            <span>{t.actions.trySample}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-center my-auto">
        {/* Left: Optical Hand Tracking Viewport (6 cols) */}
        <div className="md:col-span-6 relative bg-[#0c1624] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col items-center justify-center w-full h-[clamp(185px,36dvh,420px)] shadow-inner">
          <div
            className={`relative max-w-full max-h-full flex items-center justify-center ${
              hasCamera ? 'block' : 'hidden'
            } ${shouldMirrorCameraPreview(cameraFacing) ? '-scale-x-100' : ''}`}
            style={{ aspectRatio: `${videoAspect}` }}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              onLoadedMetadata={() => {
                if (videoRef.current?.videoWidth && videoRef.current?.videoHeight) {
                  setVideoAspect(videoRef.current.videoWidth / videoRef.current.videoHeight);
                }
              }}
              className="w-full h-full object-cover"
            />
            <canvas
              ref={canvasRef}
              width={640}
              height={480}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          </div>

          {!hasCamera && (
            <div className="text-center p-6 space-y-4 max-w-sm z-10">
              {/* Optical target illustration */}
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border border-dashed border-teal-400/40 animate-spin" style={{ animationDuration: '18s' }} />
                <div className="w-14 h-14 rounded-2xl bg-slate-800/90 border border-slate-700 flex items-center justify-center text-teal-400 shadow-lg">
                  <Camera className="w-7 h-7" />
                </div>
              </div>
              <div>
                <p className="text-sm text-slate-100 font-semibold">
                  {spectralFeatures ? modCopy.completeTitle : t.status.cameraStandby}
                </p>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {t.status.cameraStandbyDesc}
                </p>
              </div>
            </div>
          )}

          {/* Top HUD: Tracking status + micro displacement */}
          {hasCamera && (
            <>
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                <div className="bg-slate-950/85 border border-slate-700/80 text-[11px] px-2.5 py-1 rounded-full flex items-center gap-1.5 backdrop-blur-md text-slate-100 shadow-sm">
                  <span className={`w-2 h-2 rounded-full ${handDetected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                  {!visionReady
                    ? t.status.loadingHelper
                    : handDetected
                    ? t.status.handFound
                    : t.status.showHand}
                </div>
                {showTechnicalDetails && (
                  <div className="bg-slate-950/85 border border-slate-700/80 text-[11px] font-mono px-2.5 py-1 rounded-full backdrop-blur-md text-teal-300">
                    Δp {liveAmplitude.toFixed(1)}×10⁻³
                  </div>
                )}
              </div>

              <div className="absolute bottom-3 right-3 z-10">
                <CameraFacingToggle
                  facing={cameraFacing}
                  onToggle={handleToggleCameraFacing}
                  disabled={phase === 'countdown' || phase === 'recording'}
                  switching={switchingCamera}
                  notice={cameraNotice}
                />
              </div>
            </>
          )}

          {/* Countdown Overlay */}
          {phase === 'countdown' && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center text-white z-20">
              <div className="w-24 h-24 rounded-full border-2 border-teal-400/50 flex items-center justify-center mb-3 bg-teal-500/10">
                <span className="text-5xl font-bold text-teal-300">{countdown}</span>
              </div>
              <p className="text-sm font-medium text-slate-200">{modCopy.runningButton}</p>
            </div>
          )}

          {/* Active Recording Overlay + Bottom Progress Bar */}
          {phase === 'recording' && (
            <>
              <div className="absolute top-12 right-3 bg-red-600/90 border border-red-400/70 text-white text-xs px-3 py-1 rounded-full flex items-center gap-2 backdrop-blur-md shadow">
                <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                REC • {secondsRemaining}s
              </div>
              <div className="absolute bottom-0 inset-x-0 h-1.5 bg-slate-900">
                <div
                  className="h-full bg-gradient-to-r from-[#1B7890] to-[#20A6A0] transition-all duration-500"
                  style={{ width: `${recordingProgressPct}%` }}
                />
              </div>
            </>
          )}
        </div>

        {/* Right: Oscilloscope, FFT Spectrum & Biomarkers (6 cols) */}
        <div className="md:col-span-6 flex flex-col justify-between space-y-2.5">
          <div className="space-y-2.5">
            {/* Oscilloscope & Spectrum Card */}
            <div className="bg-[#F4F7FA] dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-[#1B7890] dark:text-teal-400" />
                  Displacement Signal &amp; FFT Spectrum
                </h3>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {spectralFeatures ? `${spectralFeatures.dominantFrequencyHz} Hz peak` : '30 Hz target'}
                </span>
              </div>

              {/* SVG Smooth Time-Domain Waveform */}
              <div className="h-16 bg-white dark:bg-[#0b1524] rounded-lg p-1.5 border border-slate-200 dark:border-slate-800 relative overflow-hidden">
                {waveformSvg ? (
                  <svg viewBox={`0 0 ${waveformSvg.W} ${waveformSvg.H}`} className="w-full h-full" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="tremorWaveFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#20A6A0" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#1B7890" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <line x1="0" y1={waveformSvg.H * 0.5} x2={waveformSvg.W} y2={waveformSvg.H * 0.5} stroke="#94a3b8" strokeOpacity="0.2" strokeDasharray="3 3" />
                    <polygon points={waveformSvg.area} fill="url(#tremorWaveFill)" />
                    <polyline
                      fill="none"
                      stroke="#1B7890"
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={waveformSvg.line}
                    />
                  </svg>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-500">
                    Hand coordinate micro-displacement d(t) plots live during test
                  </div>
                )}
              </div>

              {/* FFT Spectrum Visualizer (shown when analyzed) */}
              {spectrumBins.length > 0 && (
                <div className="bg-white dark:bg-[#0b1524] rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold uppercase tracking-wider">FFT Magnitude (0.5–14 Hz)</span>
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-[#1B7890]" /> 4–7 Hz Band</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-indigo-400" /> 8–12 Hz Physio</span>
                    </div>
                  </div>
                  <div className="h-12 flex items-end gap-[2px]">
                    {spectrumBins.map((bin, idx) => (
                      <div
                        key={idx}
                        title={`${bin.hz.toFixed(1)} Hz`}
                        className={`flex-1 rounded-t transition-all ${
                          bin.band === 'cand'
                            ? 'bg-[#1B7890] dark:bg-[#20A6A0]'
                            : bin.band === 'phys'
                            ? 'bg-indigo-400 dark:bg-indigo-400/80'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                        style={{ height: `${Math.max(8, bin.norm * 100)}%` }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* 2x2 Clinical Spectral Telemetry Grid */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Dominant Frequency</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5 flex items-center gap-1.5">
                    {spectralFeatures ? `${spectralFeatures.dominantFrequencyHz} Hz` : '—'}
                    {spectralFeatures && spectralFeatures.dominantFrequencyHz >= 4 && spectralFeatures.dominantFrequencyHz <= 7 && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-500/15 text-[#1B7890] dark:text-teal-300">
                        4–7 Hz
                      </span>
                    )}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">4–7 Hz Band Power</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {spectralFeatures ? `${(spectralFeatures.candidateBandPower4to7Hz * 100).toFixed(1)}%` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">8–12 Hz Physio Power</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {spectralFeatures ? `${(spectralFeatures.physioBandPower8to12Hz * 100).toFixed(1)}%` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Spectral Purity</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {spectralFeatures ? `${(spectralFeatures.spectralPurity * 100).toFixed(1)}%` : '—'}
                  </div>
                </div>
              </div>
            </div>

            {/* Protocol & Model Summary */}
            <div className="bg-[#F4F7FA] dark:bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#1B7890] dark:text-teal-400" />
              <div className="truncate">
                Tracks hand centroid over 10s via{' '}
                <span className="text-[#1B7890] dark:text-teal-300 font-semibold">
                  {modelType === 'ml_calibrated' ? 'Calibrated ML Model' : 'Heuristic Baseline'}
                </span>.
              </div>
            </div>
          </div>

          {/* Action Controls */}
          <div>
            {phase === 'idle' && (
              <button
                onClick={handleStart}
                className="w-full min-h-[44px] py-2.5 px-5 bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{modCopy.startButton}</span>
              </button>
            )}

            {phase === 'countdown' && (
              <button
                disabled
                className="w-full min-h-[52px] py-3.5 px-5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed"
              >
                {countdown}...
              </button>
            )}

            {phase === 'recording' && (
              <button
                disabled
                className="w-full min-h-[52px] py-3.5 px-5 bg-[#102438] text-white text-sm font-semibold rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <RefreshCw className="w-4 h-4 animate-spin text-teal-400" />
                <span>{modCopy.runningButton} ({secondsRemaining}s)</span>
              </button>
            )}

            {phase === 'completed' && (
              <div className="space-y-2.5">
                <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-3.5 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300">{modCopy.completeTitle}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {t.status.scoreLabel}: <span className="font-bold text-[#102438] dark:text-slate-100">{testScore}</span> / 100 • {t.status.confidenceLabel}: {testConfidence}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleStart}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-[#1B7890] dark:text-teal-300 font-bold cursor-pointer"
                  >
                    {modCopy.retestButton}
                  </button>
                </div>

                {qualityFlags.length > 0 && showTechnicalDetails && (
                  <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-2.5 rounded-lg text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                    <div>
                      <span className="font-medium">Quality Flags: </span>
                      {qualityFlags.join('; ')}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
