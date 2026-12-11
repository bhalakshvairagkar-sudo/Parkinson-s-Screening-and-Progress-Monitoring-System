import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Hand, RefreshCw, CheckCircle2, AlertTriangle, TrendingDown, Play, BarChart2, HelpCircle, Camera, Cpu, BookOpen } from 'lucide-react';
import { TestResult } from '../../types';
import { extractFingerTappingFeatures, FingerTappingFeatures } from '../../engine/dsp/kinematics';
import { evaluateTappingQuality } from '../../engine/confidenceGating';
import { ALGORITHM_VERSION, FEATURE_VERSION } from '../../engine/fusionEngine';
import { getHandLandmarker } from '../../engine/mediapipe/visionService';
import { predictTappingScore } from '../../engine/models/modalityMLModels';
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

interface FingerTappingAnalyzerProps {
  onComplete: (result: TestResult) => void;
  onCancel?: () => void;
  screenLayer?: 'guide' | 'workspace';
  onScreenLayerChange?: (layer: 'guide' | 'workspace') => void;
  showTechnicalDetails?: boolean;
}

const PINCH_SKELETON_EDGES: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 13], [13, 17], [0, 17],
];

export const FingerTappingAnalyzer: React.FC<FingerTappingAnalyzerProps> = ({
  onComplete,
  screenLayer: controlledLayer,
  onScreenLayerChange,
  showTechnicalDetails = false,
}) => {
  const { language, t } = useTranslation();
  const { preferences: voicePrefs, effectiveVoiceLanguage, speak } = useVoiceAssistant();
  const modCopy = t.modalities.tapping;
  const [internalLayer, setInternalLayer] = useState<'guide' | 'workspace'>('guide');
  const screenLayer = controlledLayer ?? internalLayer;
  const setScreenLayer = (layer: 'guide' | 'workspace') => {
    setInternalLayer(layer);
    onScreenLayerChange?.(layer);
  };
  const [phase, setPhase] = useState<'idle' | 'recording' | 'completed'>('idle');
  const [secondsRemaining, setSecondsRemaining] = useState(10);
  const [tapCount, setTapCount] = useState(0);
  const [distanceHistory, setDistanceHistory] = useState<{ distance: number; timestampMs: number }[]>([]);
  const [features, setFeatures] = useState<FingerTappingFeatures | null>(null);
  const [testScore, setTestScore] = useState<number | null>(null);
  const [qualityFlags, setQualityFlags] = useState<string[]>([]);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [hasCamera, setHasCamera] = useState(false);
  const [handDetected, setHandDetected] = useState(false);
  const [currentSeparation, setCurrentSeparation] = useState(0);
  const [cameraFacing, setCameraFacing] = useState<CameraFacingMode>(() =>
    getInitialCameraFacing('user')
  );
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [videoAspect, setVideoAspect] = useState<number>(4 / 3);
  const [modelType, setModelType] = useState<'ml_calibrated' | 'heuristic_baseline'>('ml_calibrated');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const distancesRef = useRef<{ distance: number; timestampMs: number }[]>([]);
  const landmarkerRef = useRef<any>(null);
  const tapStateRef = useRef<'open' | 'closed'>('open');
  const totalRecordedFramesRef = useRef<number>(0);
  const detectedRecordedFramesRef = useRef<number>(0);
  const usedManualFallbackRef = useRef<boolean>(false);

  // Initialize camera (front or back) and MediaPipe Hand Landmarker only when entering Step 2 Workspace
  useEffect(() => {
    if (screenLayer !== 'workspace') return;
    let isMounted = true;

    async function initCameraAndVision() {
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

        if (!landmarkerRef.current) {
          const landmarker = await getHandLandmarker();
          if (isMounted) {
            landmarkerRef.current = landmarker;
          }
        }
      } catch (err) {
        console.warn('Camera notice for tapping test:', err);
        if (isMounted) {
          setHasCamera(false);
          setSwitchingCamera(false);
        }
      }
    }

    initCameraAndVision();

    return () => {
      isMounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [cameraFacing, language, screenLayer]);

  const handleToggleCameraFacing = (nextFacing: CameraFacingMode) => {
    setSwitchingCamera(true);
    setCameraNotice(null);
    saveCameraFacing(nextFacing);
    setCameraFacing(nextFacing);
  };

  // Frame processing loop tracking thumb tip (4) and index tip (8)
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

          let separationPx = 0;
          let handFound = false;

          if (landmarkerRef.current && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            try {
              const results = landmarkerRef.current.detectForVideo(video, performance.now());
              if (results && results.landmarks && results.landmarks.length > 0) {
                handFound = true;
                const landmarks = results.landmarks[0];

                // Draw muted anatomical guide edges for thumb + index chains
                ctx.save();
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
                ctx.lineWidth = 2;
                ctx.lineCap = 'round';
                PINCH_SKELETON_EDGES.forEach(([sIdx, eIdx]) => {
                  const p1 = landmarks[sIdx];
                  const p2 = landmarks[eIdx];
                  if (p1 && p2) {
                    ctx.beginPath();
                    ctx.moveTo(p1.x * canvas.width, p1.y * canvas.height);
                    ctx.lineTo(p2.x * canvas.width, p2.y * canvas.height);
                    ctx.stroke();
                  }
                });

                const thumbTip = landmarks[4];
                const indexTip = landmarks[8];

                const tX = thumbTip.x * canvas.width;
                const tY = thumbTip.y * canvas.height;
                const iX = indexTip.x * canvas.width;
                const iY = indexTip.y * canvas.height;

                // Compute real Euclidean separation distance
                const dx = iX - tX;
                const dy = iY - tY;
                separationPx = Math.sqrt(dx * dx + dy * dy);
                const isClosed = separationPx < 28;

                // Draw caliper connector between thumb and index tip
                ctx.beginPath();
                ctx.moveTo(tX, tY);
                ctx.lineTo(iX, iY);
                ctx.strokeStyle = isClosed ? '#10b981' : '#38bdf8';
                ctx.lineWidth = 3.5;
                ctx.stroke();

                // Pinch contact ring
                const midX = (tX + iX) / 2;
                const midY = (tY + iY) / 2;
                if (isClosed) {
                  ctx.beginPath();
                  ctx.arc(midX, midY, 14, 0, 2 * Math.PI);
                  ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)';
                  ctx.lineWidth = 2;
                  ctx.stroke();
                }

                // Draw fingertip targets
                [
                  { x: tX, y: tY, label: 'T' },
                  { x: iX, y: iY, label: 'I' },
                ].forEach((pt) => {
                  ctx.beginPath();
                  ctx.arc(pt.x, pt.y, 7, 0, 2 * Math.PI);
                  ctx.fillStyle = isClosed ? '#10b981' : '#20A6A0';
                  ctx.fill();
                  ctx.strokeStyle = '#ffffff';
                  ctx.lineWidth = 2;
                  ctx.stroke();
                });

                // Distance pill at caliper midpoint
                const badgeText = `${Math.round(separationPx)} px`;
                ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
                const textW = ctx.measureText(badgeText).width;
                ctx.fillStyle = 'rgba(16, 36, 56, 0.85)';
                ctx.beginPath();
                ctx.roundRect(midX + 10, midY - 11, textW + 12, 20, 6);
                ctx.fill();
                ctx.fillStyle = isClosed ? '#6ee7b7' : '#e0f2fe';
                ctx.fillText(badgeText, midX + 16, midY + 3);
                ctx.restore();
              }
            } catch (inferErr) {
              console.warn('Tapping vision inference error:', inferErr);
            }
          }

          setHandDetected(handFound);
          setCurrentSeparation(Math.round(separationPx));

          if (phase === 'recording') {
            totalRecordedFramesRef.current += 1;
          }

          if (phase === 'recording' && handFound) {
            detectedRecordedFramesRef.current += 1;
            const now = performance.now();
            distancesRef.current.push({ distance: separationPx, timestampMs: now });
            if (distancesRef.current.length > 300) distancesRef.current.shift();

            // Automatic Tap Peak/Valley Detection in Vision Stream
            if (tapStateRef.current === 'open' && separationPx < 28) {
              tapStateRef.current = 'closed';
              setTapCount((c) => c + 1);
            } else if (tapStateRef.current === 'closed' && separationPx > 50) {
              tapStateRef.current = 'open';
            }

            setDistanceHistory([...distancesRef.current.slice(-48)]);
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(processFrame);
    };

    animFrameRef.current = requestAnimationFrame(processFrame);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [phase]);

  const handleFinish = useCallback((isSimulatedBenchmark = false) => {
    setPhase('completed');
    const signal = distancesRef.current;
    const duration = Math.max(0.5, (performance.now() - startTimeRef.current) / 1000 || 10);

    const extracted = extractFingerTappingFeatures(signal);
    setFeatures(extracted);
    if (isSimulatedBenchmark) {
      setTapCount(extracted.totalTapsDetected);
    }

    const measuredTrackingRatio = isSimulatedBenchmark
      ? 0.92
      : usedManualFallbackRef.current
      ? 0.80
      : hasCamera && totalRecordedFramesRef.current > 0
      ? detectedRecordedFramesRef.current / totalRecordedFramesRef.current
      : 0;

    // Evaluate Quality & Confidence Gating using real measured tracking ratio
    const quality = evaluateTappingQuality({
      tapsDetected: extracted.totalTapsDetected,
      durationSeconds: duration,
      landmarkTrackingConfidence: measuredTrackingRatio,
    });

    const flags = isSimulatedBenchmark
      ? [...quality.flags, 'Simulated benchmark trajectory (not live camera capture)']
      : usedManualFallbackRef.current
      ? [...quality.flags, 'Manual screen tap fallback used']
      : quality.flags;

    setQualityFlags(flags);
    setConfidence(quality.confidence);

    const rawFeatures = {
      cadenceTapsPerSec: extracted.cadenceTapsPerSec,
      interTapIntervalCv: extracted.interTapIntervalCv,
      amplitudeDecrementSlopePercent: extracted.amplitudeDecrementSlopePercent,
      meanSeparationPx: extracted.meanSeparationPx,
      freezingHesitationsCount: extracted.freezingHesitationsCount,
      totalTapsDetected: extracted.totalTapsDetected,
    };

    // ML Model Scoring vs Heuristic Baseline
    const finalScore = predictTappingScore(rawFeatures, modelType);
    setTestScore(finalScore);

    const result: TestResult = {
      testId: 'tapping',
      testName: 'Finger-Tapping Test',
      score: finalScore,
      confidence: quality.confidence,
      quality_status: quality.status,
      quality_flags: flags,
      features: rawFeatures,
      algorithm_version: ALGORITHM_VERSION,
      feature_version: FEATURE_VERSION,
      timestamp: new Date().toISOString(),
      summaryNote: `Taps: ${extracted.totalTapsDetected}, Cadence: ${extracted.cadenceTapsPerSec} taps/s, Decrement: ${extracted.amplitudeDecrementSlopePercent}%/cycle (Model: ${modelType}${isSimulatedBenchmark ? ', simulated' : ''})`,
    };

    onComplete(result);
  }, [hasCamera, modelType, onComplete]);

  // Timer loop for recording
  useEffect(() => {
    if (phase === 'recording') {
      if (secondsRemaining > 0) {
        const timer = setTimeout(() => setSecondsRemaining((s) => s - 1), 1000);
        return () => clearTimeout(timer);
      } else {
        handleFinish(false);
      }
    }
  }, [phase, secondsRemaining, handleFinish]);

  const handleStart = useCallback(() => {
    distancesRef.current = [];
    totalRecordedFramesRef.current = 0;
    detectedRecordedFramesRef.current = 0;
    usedManualFallbackRef.current = false;
    setFeatures(null);
    setDistanceHistory([]);
    setTapCount(0);
    setPhase('recording');
    setSecondsRemaining(10);
    startTimeRef.current = performance.now();
  }, []);

  const handleVoiceCommand = useCallback(
    (intent: VoiceCommandIntent) => {
      if (screenLayer !== 'workspace') return;
      if (intent === 'start' && (phase === 'idle' || phase === 'completed')) {
        handleStart();
        if (voicePrefs.enabled) {
          speak(TRANSLATIONS[effectiveVoiceLanguage].modalities.tapping.runningButton);
        }
      }
    },
    [effectiveVoiceLanguage, handleStart, phase, screenLayer, speak, voicePrefs.enabled]
  );

  useVoiceCommandHandler(handleVoiceCommand);

  // Fallback manual tap trigger for users without webcam
  const registerManualTap = (peakOpening: number = 85) => {
    if (phase !== 'recording') return;
    usedManualFallbackRef.current = true;
    const now = performance.now();
    const prevTime = distancesRef.current[distancesRef.current.length - 1]?.timestampMs || now - 100;
    const midTime = prevTime + (now - prevTime) / 2;

    distancesRef.current.push({ distance: 10, timestampMs: midTime });
    distancesRef.current.push({ distance: peakOpening, timestampMs: now });

    setTapCount((prev) => prev + 1);
    setDistanceHistory([...distancesRef.current.slice(-48)]);
  };

  const handleLoadBenchmark = () => {
    const benchmark: { distance: number; timestampMs: number }[] = [];
    const baseTime = performance.now() - 10000;
    const initialOpening = 90;

    for (let i = 0; i < 14; i++) {
      const tapTime = baseTime + i * 650;
      const decay = initialOpening * Math.exp(-0.05 * i);
      benchmark.push({ distance: 10, timestampMs: tapTime - 120 });
      benchmark.push({ distance: decay, timestampMs: tapTime });
    }

    distancesRef.current = benchmark;
    setDistanceHistory(benchmark.slice(-48));
    startTimeRef.current = baseTime;
    handleFinish(true);
  };

  // Precompute smooth SVG aperture envelope
  const apertureSvg = useMemo(() => {
    const W = 320;
    const H = 104;
    if (distanceHistory.length < 2) return null;
    const maxDist = Math.max(105, ...distanceHistory.map((d) => d.distance));
    const yFor = (val: number) => H - 10 - (val / maxDist) * (H - 18);

    const pts = distanceHistory.map((item, idx) => {
      const x = (idx / Math.max(1, distanceHistory.length - 1)) * W;
      const y = yFor(item.distance);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    return {
      W,
      H,
      line: pts.join(' '),
      area: `0,${H} ${pts.join(' ')} ${W},${H}`,
      contactLineY: yFor(28),
      openLineY: yFor(50),
    };
  }, [distanceHistory]);

  const recordingProgressPct = phase === 'recording' ? Math.round(((10 - secondsRemaining) / 10) * 100) : 0;
  const aperturePct = Math.min(100, Math.round((currentSeparation / 110) * 100));

  if (screenLayer === 'guide') {
    return (
      <TaskDirectionGuide
        modality="tapping"
        icon={<Hand className="w-6 h-6" />}
        versionLabel={`Pinch Caliper v${ALGORITHM_VERSION}`}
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
                ? 'bg-cyan-50 dark:bg-cyan-500/15 text-[#1B7890] dark:text-cyan-300 border-cyan-300 dark:border-cyan-500/40'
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
          <div className="p-2 bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 rounded-xl text-[#1B7890] dark:text-cyan-400">
            <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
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
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#1B7890] dark:text-cyan-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.actions.viewGuideAgain}</span>
          </button>

          {showTechnicalDetails && (
            <button
              onClick={() => setModelType(m => m === 'ml_calibrated' ? 'heuristic_baseline' : 'ml_calibrated')}
              className={`min-h-[40px] text-xs px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all ${
                modelType === 'ml_calibrated'
                  ? 'bg-cyan-50 dark:bg-cyan-500/15 text-[#1B7890] dark:text-cyan-300 border-cyan-300 dark:border-cyan-500/40'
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
            <BarChart2 className="w-4 h-4 text-[#1B7890] dark:text-cyan-400" />
            <span>{t.actions.trySample}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-center my-auto">
        {/* Left: Optical Pinch Caliper Arena */}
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
              <div className="w-16 h-16 rounded-2xl bg-slate-800/90 border border-slate-700 flex items-center justify-center mx-auto text-cyan-400 shadow-lg">
                <Camera className="w-7 h-7" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">
                  {features ? modCopy.completeTitle : t.status.cameraStandby}
                </p>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {t.status.cameraStandbyDesc}
                </p>
              </div>
              {phase === 'recording' && (
                <button
                  onClick={() => registerManualTap(Math.max(40, 85 - tapCount * 2.5))}
                  className="min-h-[48px] py-3 px-6 rounded-2xl bg-[#20A6A0] hover:bg-[#1B7890] text-white text-sm font-bold shadow-lg active:scale-95 transition-transform cursor-pointer"
                >
                  {t.actions.tapHere} ({tapCount})
                </button>
              )}
            </div>
          )}

          {/* Top HUD Overlay */}
          {hasCamera && (
            <>
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                <div className="bg-slate-950/85 border border-slate-700/80 text-[11px] px-2.5 py-1 rounded-full flex items-center gap-1.5 backdrop-blur-md text-slate-100">
                  <span className={`w-2 h-2 rounded-full ${handDetected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                  {handDetected ? `${t.status.handFound} (${currentSeparation}px)` : t.status.showHand}
                </div>

                {/* Mini aperture gauge pill */}
                <div className="bg-slate-950/85 border border-slate-700/80 px-2.5 py-1 rounded-full flex items-center gap-2 backdrop-blur-md">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Gap</span>
                  <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${currentSeparation < 28 ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                      style={{ width: `${aperturePct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="absolute bottom-3 right-3 z-10">
                <CameraFacingToggle
                  facing={cameraFacing}
                  onToggle={handleToggleCameraFacing}
                  disabled={phase === 'recording'}
                  switching={switchingCamera}
                  notice={cameraNotice}
                />
              </div>
            </>
          )}

          {/* Active Recording Overlay */}
          {phase === 'recording' && (
            <>
              <div className="absolute top-12 right-3 bg-red-600/90 border border-red-400/70 text-white text-xs px-3 py-1 rounded-full flex items-center gap-2 backdrop-blur-md shadow">
                <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                {secondsRemaining}s • {tapCount} taps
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

        {/* Right: Separation Waveform & Kinematic Metrics */}
        <div className="md:col-span-6 flex flex-col justify-between space-y-2.5">
          <div className="space-y-2.5">
            <div className="bg-[#F4F7FA] dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <TrendingDown className="w-3.5 h-3.5 text-[#1B7890] dark:text-cyan-400" />
                  Thumb-Index Aperture Curve d(t)
                </h3>
                <span className="text-[11px] font-mono text-[#1B7890] dark:text-cyan-300">
                  {features?.amplitudeDecrementSlopePercent !== undefined
                    ? `Slope: ${features.amplitudeDecrementSlopePercent}%/cycle`
                    : `${tapCount} taps detected`}
                </span>
              </div>

              {/* SVG Smooth Aperture Curve with Open/Contact Thresholds */}
              <div className="h-16 bg-white dark:bg-[#0b1524] rounded-lg p-1.5 border border-slate-200 dark:border-slate-800 relative overflow-hidden">
                {apertureSvg ? (
                  <svg viewBox={`0 0 ${apertureSvg.W} ${apertureSvg.H}`} className="w-full h-full" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="tapApertureFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1B7890" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#20A6A0" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="0"
                      y1={apertureSvg.openLineY}
                      x2={apertureSvg.W}
                      y2={apertureSvg.openLineY}
                      stroke="#38bdf8"
                      strokeOpacity="0.3"
                      strokeDasharray="4 4"
                    />
                    <line
                      x1="0"
                      y1={apertureSvg.contactLineY}
                      x2={apertureSvg.W}
                      y2={apertureSvg.contactLineY}
                      stroke="#10b981"
                      strokeOpacity="0.45"
                      strokeDasharray="3 3"
                    />
                    <polygon points={apertureSvg.area} fill="url(#tapApertureFill)" />
                    <polyline
                      fill="none"
                      stroke="#1B7890"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={apertureSvg.line}
                    />
                  </svg>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                    Real-time thumb-index aperture waveform renders here
                  </div>
                )}
              </div>

              {/* 2x2 Kinematic Telemetry Tiles */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Tapping Cadence</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5 flex items-center justify-between">
                    <span>{features ? `${features.cadenceTapsPerSec} taps/s` : '—'}</span>
                    {features && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-cyan-50 dark:bg-cyan-500/15 text-[#1B7890] dark:text-cyan-300">
                        {features.totalTapsDetected} taps
                      </span>
                    )}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Amplitude Decrement</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {features ? `${features.amplitudeDecrementSlopePercent}% / cycle` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Rhythm Variability (CV)</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {features ? `${features.interTapIntervalCv}%` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Freezing / Hesitations</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {features ? `${features.freezingHesitationsCount} events` : '—'}
                  </div>
                </div>
              </div>
            </div>

            {/* Protocol Guidance */}
            <div className="bg-[#F4F7FA] dark:bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#1B7890] dark:text-cyan-400" />
              <div className="truncate">
                Tap index finger against thumb rapidly &amp; widely for 10s via{' '}
                <span className="text-[#1B7890] dark:text-cyan-300 font-semibold">
                  {modelType === 'ml_calibrated' ? 'Calibrated ML Model' : 'Heuristic Baseline'}
                </span>.
              </div>
            </div>
          </div>

          {/* Action Button */}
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

            {phase === 'recording' && (
              <button
                disabled
                className="w-full min-h-[52px] py-3.5 px-5 bg-[#102438] text-white text-sm font-semibold rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                <span>{modCopy.runningButton} ({secondsRemaining}s • {tapCount})</span>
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
                        {t.status.scoreLabel}: <span className="font-bold text-[#102438] dark:text-slate-100">{testScore}</span> / 100 • {t.status.confidenceLabel}: {confidence}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleStart}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-[#1B7890] dark:text-cyan-300 font-bold cursor-pointer"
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
