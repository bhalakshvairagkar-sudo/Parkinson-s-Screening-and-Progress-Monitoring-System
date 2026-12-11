import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Footprints, Upload, Camera, CheckCircle2, AlertTriangle, BarChart2, Play, Pause, HelpCircle, FileVideo, Cpu, RefreshCw, Activity, BookOpen } from 'lucide-react';
import { TestResult } from '../../types';
import { extractGaitFeatures, GaitFeatures, GaitFrameSample } from '../../engine/dsp/gaitMetrics';
import { evaluateGaitQuality } from '../../engine/confidenceGating';
import { ALGORITHM_VERSION, FEATURE_VERSION } from '../../engine/fusionEngine';
import { getPoseLandmarker } from '../../engine/mediapipe/visionService';
import { predictGaitScore } from '../../engine/models/modalityMLModels';
import { TaskDirectionGuide } from '../../components/shared/TaskDirectionGuide';
import { CameraFacingToggle } from '../../components/shared/CameraFacingToggle';
import {
  CAMERA_UI_COPY,
  CameraFacingMode,
  openCameraWithFallback,
  saveCameraFacing,
  shouldMirrorCameraPreview,
} from '../../core/camera/cameraFacing';
import { TRANSLATIONS } from '../../core/i18n/translations';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant, useVoiceCommandHandler } from '../../core/speech/useVoiceAssistant';
import type { VoiceCommandIntent } from '../../core/speech/commands';

interface GaitAnalyzerProps {
  onComplete: (result: TestResult) => void;
  onCancel?: () => void;
  screenLayer?: 'guide' | 'workspace';
  onScreenLayerChange?: (layer: 'guide' | 'workspace') => void;
  showTechnicalDetails?: boolean;
}

export const GaitAnalyzer: React.FC<GaitAnalyzerProps> = ({
  onComplete,
  screenLayer: controlledLayer,
  onScreenLayerChange,
  showTechnicalDetails = false,
}) => {
  const { language, t } = useTranslation();
  const { preferences: voicePrefs, effectiveVoiceLanguage, speak } = useVoiceAssistant();
  const modCopy = t.modalities.gait;
  const [internalLayer, setInternalLayer] = useState<'guide' | 'workspace'>('guide');
  const screenLayer = controlledLayer ?? internalLayer;
  const setScreenLayer = (layer: 'guide' | 'workspace') => {
    setInternalLayer(layer);
    onScreenLayerChange?.(layer);
  };
  const [method, setMethod] = useState<'video_upload' | 'live_webcam'>('video_upload');
  const [phase, setPhase] = useState<'idle' | 'processing' | 'completed'>('idle');
  const [progress, setProgress] = useState(0);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [modelType, setModelType] = useState<'ml_calibrated' | 'heuristic_baseline'>('ml_calibrated');

  const [features, setFeatures] = useState<GaitFeatures | null>(null);
  const [testScore, setTestScore] = useState<number | null>(null);
  const [qualityFlags, setQualityFlags] = useState<string[]>([]);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [framesProcessed, setFramesProcessed] = useState(0);
  const [cameraFacing, setCameraFacing] = useState<CameraFacingMode>('environment');
  const [hasLiveCamera, setHasLiveCamera] = useState(false);
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [videoAspect, setVideoAspect] = useState<number>(4 / 3);

  // Interactive Biomechanical Replay state
  const [analyzedSamples, setAnalyzedSamples] = useState<GaitFrameSample[]>([]);
  const [arenaView, setArenaView] = useState<'capture' | 'kinematic'>('capture');
  const [replayIndex, setReplayIndex] = useState(0);
  const [isPlayingReplay, setIsPlayingReplay] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const landmarkerRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const collectedSamplesRef = useRef<GaitFrameSample[]>([]);
  const animFrameRef = useRef<number | null>(null);

  // Load MediaPipe Pose Landmarker
  useEffect(() => {
    let isMounted = true;
    async function loadPose() {
      const landmarker = await getPoseLandmarker();
      if (isMounted) landmarkerRef.current = landmarker;
    }
    loadPose();
    return () => {
      isMounted = false;
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Biomechanical stick-figure replay animation loop
  useEffect(() => {
    if (arenaView !== 'kinematic' || !isPlayingReplay || analyzedSamples.length < 2) return;
    const interval = setInterval(() => {
      setReplayIndex((idx) => (idx + 1) % analyzedSamples.length);
    }, 34);
    return () => clearInterval(interval);
  }, [arenaView, isPlayingReplay, analyzedSamples.length]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setVideoFile(file);
      const url = URL.createObjectURL(file);
      setVideoPreviewUrl(url);
      setArenaView('capture');
    }
  };

  // Switch to live webcam mode (defaults to Back Camera on smartphones for full-body walking capture)
  const openGaitCameraStream = async (requestedFacing: CameraFacingMode) => {
    setSwitchingCamera(true);
    setCameraNotice(null);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }

    try {
      const opened = await openCameraWithFallback(requestedFacing);
      streamRef.current = opened.stream;
      setCameraFacing(opened.activeFacing);
      setHasLiveCamera(true);
      if (opened.fellBackToSingleCamera) {
        setCameraNotice(CAMERA_UI_COPY[language].unavailableHint);
      }
      if (videoRef.current) {
        videoRef.current.srcObject = opened.stream;
        await videoRef.current.play();
        if (videoRef.current.videoWidth > 0 && videoRef.current.videoHeight > 0) {
          setVideoAspect(videoRef.current.videoWidth / videoRef.current.videoHeight);
        }
      }
    } catch (err) {
      console.warn('Webcam for gait mode unavailable:', err);
      setHasLiveCamera(false);
    } finally {
      setSwitchingCamera(false);
    }
  };

  const handleSwitchToWebcam = async () => {
    setMethod('live_webcam');
    setArenaView('capture');
    await openGaitCameraStream(cameraFacing);
  };

  const handleToggleCameraFacing = async (nextFacing: CameraFacingMode) => {
    saveCameraFacing(nextFacing);
    setCameraFacing(nextFacing);
    await openGaitCameraStream(nextFacing);
  };

  const handleSwitchToUpload = () => {
    setMethod('video_upload');
    setArenaView('capture');
    setHasLiveCamera(false);
    setCameraNotice(null);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  // Start processing uploaded video frames or 10s live webcam feed with MediaPipe Pose
  const startVideoInference = async () => {
    const video = videoRef.current;
    if (!video) return;

    const isLiveWebcam = method === 'live_webcam';
    if (!isLiveWebcam && !videoPreviewUrl) {
      return;
    }

    setArenaView('capture');
    setPhase('processing');
    setProgress(0);
    setFramesProcessed(0);
    collectedSamplesRef.current = [];

    if (!isLiveWebcam) {
      video.currentTime = 0;
    }
    try {
      await video.play();
    } catch (e) {
      console.warn('Auto-play issue, continuing:', e);
    }

    const durationSec = isLiveWebcam
      ? 10
      : Number.isFinite(video.duration) && video.duration > 0
      ? video.duration
      : 10;
    const liveStartMs = performance.now();
    let lastTime = -1;

    const processLoop = () => {
      const elapsedSec = isLiveWebcam
        ? (performance.now() - liveStartMs) / 1000
        : video.currentTime;

      if ((!isLiveWebcam && video.ended) || elapsedSec >= durationSec) {
        finishVideoAnalysis(undefined, false);
        return;
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (ctx && canvas && video.readyState >= 2) {
        if (
          video.videoWidth > 0 &&
          video.videoHeight > 0 &&
          (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)
        ) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // MediaPipe Pose detection
        const frameTimestampKey = isLiveWebcam ? performance.now() : video.currentTime;
        if (landmarkerRef.current && frameTimestampKey !== lastTime) {
          lastTime = frameTimestampKey;
          try {
            const results = landmarkerRef.current.detectForVideo(video, performance.now());
            if (results && results.landmarks && results.landmarks.length > 0) {
              const lm = results.landmarks[0]; // 33 body landmarks

              const sample: GaitFrameSample = {
                timestampMs: isLiveWebcam ? elapsedSec * 1000 : video.currentTime * 1000,
                leftShoulder: lm[11],
                rightShoulder: lm[12],
                leftWrist: lm[15],
                rightWrist: lm[16],
                leftHip: lm[23],
                rightHip: lm[24],
                leftKnee: lm[25],
                rightKnee: lm[26],
                leftAnkle: lm[27],
                rightAnkle: lm[28],
              };
              collectedSamplesRef.current.push(sample);
              setFramesProcessed((c) => c + 1);

              // Draw bilateral color-coded skeleton + postural plumb axis
              ctx.save();
              ctx.lineCap = 'round';

              const drawSegment = (p1: any, p2: any, color: string, width = 3) => {
                if (!p1 || !p2) return;
                ctx.beginPath();
                ctx.moveTo(p1.x * canvas.width, p1.y * canvas.height);
                ctx.lineTo(p2.x * canvas.width, p2.y * canvas.height);
                ctx.strokeStyle = color;
                ctx.lineWidth = width;
                ctx.stroke();
              };

              // Torso frame
              drawSegment(lm[11], lm[12], '#38bdf8', 3);
              drawSegment(lm[11], lm[23], '#38bdf8', 3);
              drawSegment(lm[12], lm[24], '#38bdf8', 3);
              drawSegment(lm[23], lm[24], '#38bdf8', 3);

              // Left limb chain (teal)
              drawSegment(lm[11], lm[15], '#20A6A0', 3);
              drawSegment(lm[23], lm[25], '#20A6A0', 3.5);
              drawSegment(lm[25], lm[27], '#20A6A0', 3.5);

              // Right limb chain (royal sky)
              drawSegment(lm[12], lm[16], '#60a5fa', 3);
              drawSegment(lm[24], lm[26], '#60a5fa', 3.5);
              drawSegment(lm[26], lm[28], '#60a5fa', 3.5);

              // Dashed vertical posture reference axis from hip midpoint
              if (lm[23] && lm[24] && lm[11] && lm[12]) {
                const hipMidX = ((lm[23].x + lm[24].x) / 2) * canvas.width;
                const hipMidY = ((lm[23].y + lm[24].y) / 2) * canvas.height;
                const shMidY = ((lm[11].y + lm[12].y) / 2) * canvas.height;
                ctx.beginPath();
                ctx.setLineDash([4, 4]);
                ctx.moveTo(hipMidX, hipMidY);
                ctx.lineTo(hipMidX, Math.max(8, shMidY - 24));
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
                ctx.lineWidth = 1.5;
                ctx.stroke();
                ctx.setLineDash([]);
              }

              // Joint rings
              [11, 12, 15, 16, 23, 24, 25, 26, 27, 28].forEach((idx) => {
                const pt = lm[idx];
                if (!pt) return;
                ctx.beginPath();
                ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 4.5, 0, Math.PI * 2);
                ctx.fillStyle = idx % 2 === 1 ? '#20A6A0' : '#60a5fa';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.5;
                ctx.stroke();
              });
              ctx.restore();
            }
          } catch (inferErr) {
            console.warn('Pose inference frame error:', inferErr);
          }
        }

        const pct = Math.min(100, Math.round((elapsedSec / durationSec) * 100));
        setProgress(pct);
      }

      animFrameRef.current = requestAnimationFrame(processLoop);
    };

    animFrameRef.current = requestAnimationFrame(processLoop);
  };

  const finishVideoAnalysis = (providedSamples?: GaitFrameSample[], isSimulatedBenchmark = false) => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    setPhase('completed');
    setProgress(100);

    const samples = providedSamples || collectedSamplesRef.current;
    setAnalyzedSamples(samples);
    setReplayIndex(0);
    if (isSimulatedBenchmark || (!videoPreviewUrl && method === 'video_upload')) {
      setArenaView('kinematic');
      setIsPlayingReplay(true);
    }

    const extracted = extractGaitFeatures(samples);
    setFeatures(extracted);

    // Evaluate Quality & Confidence Gating (never mask missing pose capture as benchmark)
    const quality = evaluateGaitQuality({
      landmarkVisibilityRatio: extracted.landmarkVisibilityRatio,
      gaitCyclesDetected: extracted.gaitCyclesDetected,
      durationSeconds: extracted.analysisDurationSeconds,
      isStandardVideo: method === 'video_upload',
    });

    const flags = isSimulatedBenchmark
      ? [...quality.flags, 'Simulated benchmark gait sequence (not video capture)']
      : samples.length < 20
      ? [...quality.flags, `Insufficient pose frames captured (${samples.length} < 20)`]
      : quality.flags;

    setQualityFlags(flags);
    setConfidence(quality.confidence);

    const rawFeatures = {
      cadenceStepsPerMin: extracted.cadenceStepsPerMin,
      strideTimeVariabilityPercent: extracted.strideTimeVariabilityPercent,
      bilateralStepSymmetryRatio: extracted.bilateralStepSymmetryRatio,
      postureStoopAngleDeg: extracted.postureStoopAngleDeg,
      armSwingAsymmetryIndexPercent: extracted.armSwingAsymmetryIndexPercent,
      landmarkVisibilityRatio: extracted.landmarkVisibilityRatio,
    };

    // ML Model Scoring vs Heuristic Baseline
    const finalScore = predictGaitScore(rawFeatures, modelType);
    setTestScore(finalScore);

    const result: TestResult = {
      testId: 'gait',
      testName: 'Gait Analysis',
      score: finalScore,
      confidence: quality.confidence,
      quality_status: quality.status,
      quality_flags: flags,
      features: rawFeatures,
      algorithm_version: ALGORITHM_VERSION,
      feature_version: FEATURE_VERSION,
      timestamp: new Date().toISOString(),
      summaryNote: `Arm Swing Asymmetry: ${extracted.armSwingAsymmetryIndexPercent}%, Stoop: ${extracted.postureStoopAngleDeg}°, Symmetry: ${extracted.bilateralStepSymmetryRatio} (Model: ${modelType}${isSimulatedBenchmark ? ', simulated' : ''})`,
    };

    onComplete(result);
  };

  const generateCalibratedBenchmarkGait = (): GaitFrameSample[] => {
    const samples: GaitFrameSample[] = [];
    const totalFrames = 150;
    const stepFreq = 1.6;

    for (let i = 0; i < totalFrames; i++) {
      const t = i / 30;
      const phaseVal = 2 * Math.PI * stepFreq * t;

      const leftAnkleY = 0.85 + 0.06 * Math.sin(phaseVal);
      const rightAnkleY = 0.85 + 0.06 * Math.sin(phaseVal + Math.PI);

      // Arm swing with characteristic asymmetry
      const leftArmSwing = 0.12 * Math.sin(phaseVal + Math.PI);
      const rightArmSwing = 0.04 * Math.sin(phaseVal);

      samples.push({
        timestampMs: i * 33.3,
        leftShoulder: { x: 0.45, y: 0.28, z: 0 },
        rightShoulder: { x: 0.55, y: 0.28, z: 0 },
        leftHip: { x: 0.47, y: 0.52, z: 0 },
        rightHip: { x: 0.53, y: 0.52, z: 0 },
        leftKnee: { x: 0.46, y: 0.70, z: 0 },
        rightKnee: { x: 0.54, y: 0.70, z: 0 },
        leftAnkle: { x: 0.46, y: leftAnkleY, z: 0, visibility: 0.95 },
        rightAnkle: { x: 0.54, y: rightAnkleY, z: 0, visibility: 0.95 },
        leftWrist: { x: 0.40, y: 0.50 + leftArmSwing, z: 0 },
        rightWrist: { x: 0.60, y: 0.50 + rightArmSwing, z: 0 },
      });
    }

    return samples;
  };

  const handleLoadBenchmark = () => {
    finishVideoAnalysis(generateCalibratedBenchmarkGait(), true);
  };

  const handleVoiceCommand = useCallback(
    (intent: VoiceCommandIntent) => {
      if (screenLayer !== 'workspace') return;
      if (intent === 'start' && phase === 'idle') {
        if (method === 'live_webcam' || videoPreviewUrl) {
          if (voicePrefs.enabled) {
            speak(TRANSLATIONS[effectiveVoiceLanguage].modalities.gait.runningButton);
          }
          startVideoInference();
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effectiveVoiceLanguage, method, phase, screenLayer, speak, videoPreviewUrl, voicePrefs.enabled]
  );

  useVoiceCommandHandler(handleVoiceCommand);

  // Precompute ankle oscillation SVG paths from analyzed gait frames
  const ankleOscillationSvg = useMemo(() => {
    const subset = analyzedSamples.slice(0, 90);
    if (subset.length < 4) return null;
    const W = 320;
    const H = 64;
    const allY = subset.flatMap((s) => [s.leftAnkle.y, s.rightAnkle.y]);
    const minY = Math.min(...allY) - 0.01;
    const maxY = Math.max(...allY) + 0.01;
    const spanY = Math.max(0.02, maxY - minY);

    const toPoints = (pick: (s: GaitFrameSample) => number) =>
      subset
        .map((s, i) => {
          const x = (i / Math.max(1, subset.length - 1)) * W;
          const y = H - 6 - ((pick(s) - minY) / spanY) * (H - 12);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    return {
      W,
      H,
      leftPath: toPoints((s) => s.leftAnkle.y),
      rightPath: toPoints((s) => s.rightAnkle.y),
    };
  }, [analyzedSamples]);

  const activeFrame = analyzedSamples[replayIndex] || analyzedSamples[0] || null;
  const maxArmAmp = features
    ? Math.max(0.001, features.leftArmSwingAmplitude, features.rightArmSwingAmplitude)
    : 1;

  if (screenLayer === 'guide') {
    return (
      <TaskDirectionGuide
        modality="gait"
        icon={<Footprints className="w-6 h-6" />}
        versionLabel={`MediaPipe Pose v${ALGORITHM_VERSION}`}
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
                ? 'bg-blue-50 dark:bg-blue-600/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/40'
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
          <div className="p-2 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-xl text-blue-600 dark:text-blue-400">
            <Footprints className="w-4 h-4 sm:w-5 sm:h-5" />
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
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#1B7890] dark:text-blue-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.actions.viewGuideAgain}</span>
          </button>

          {showTechnicalDetails && (
            <button
              onClick={() => setModelType(m => m === 'ml_calibrated' ? 'heuristic_baseline' : 'ml_calibrated')}
              className={`min-h-[40px] text-xs px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all ${
                modelType === 'ml_calibrated'
                  ? 'bg-blue-50 dark:bg-blue-600/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/40'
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
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BarChart2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{t.actions.trySample}</span>
          </button>
        </div>
      </div>

      {/* Primary vs Secondary Method Selector */}
      <div className="flex flex-wrap items-center gap-2 mb-2.5">
        <button
          onClick={handleSwitchToUpload}
          className={`flex-1 min-h-[38px] py-1.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all border cursor-pointer ${
            method === 'video_upload'
              ? 'bg-[#1B7890] text-white border-[#1B7890] shadow-sm'
              : 'bg-[#F4F7FA] dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-[#102438] dark:hover:text-slate-200'
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>{t.actions.uploadVideo}</span>
        </button>
        <button
          onClick={handleSwitchToWebcam}
          className={`flex-1 min-h-[38px] py-1.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all border cursor-pointer ${
            method === 'live_webcam'
              ? 'bg-[#1B7890] text-white border-[#1B7890] shadow-sm'
              : 'bg-[#F4F7FA] dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-[#102438] dark:hover:text-slate-200'
          }`}
        >
          <Camera className="w-4 h-4" />
          <span>{t.actions.useCamera}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-center my-auto">
        {/* Left: Video Canvas OR Biomechanical Skeleton Replay Arena (6 cols) */}
        <div className="md:col-span-6 relative bg-[#0c1624] rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 sm:p-3 flex flex-col items-center justify-center w-full min-h-[clamp(185px,35dvh,420px)] shadow-inner">
          {/* Toggle between Video Feed & Kinematic Replay when analyzedSamples exist */}
          {analyzedSamples.length > 0 && (videoPreviewUrl || method === 'live_webcam') && (
            <div className="w-full flex items-center justify-end gap-1.5 mb-3">
              <button
                onClick={() => setArenaView('capture')}
                className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                  arenaView === 'capture'
                    ? 'bg-[#1B7890] text-white border-[#1B7890]'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                Video Overlay
              </button>
              <button
                onClick={() => setArenaView('kinematic')}
                className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                  arenaView === 'kinematic'
                    ? 'bg-[#1B7890] text-white border-[#1B7890]'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                Kinematic Replay
              </button>
            </div>
          )}

          {arenaView === 'kinematic' && activeFrame ? (
            <div className="w-full flex flex-col items-center space-y-3">
              <div className="w-full flex items-center justify-between text-[11px] text-slate-300 px-1">
                <span className="flex items-center gap-1.5 font-medium">
                  <Activity className="w-3.5 h-3.5 text-[#20A6A0]" />
                  Biomechanical Skeleton Replay ({replayIndex + 1}/{analyzedSamples.length})
                </span>
                <button
                  onClick={() => setIsPlayingReplay((p) => !p)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-1"
                >
                  {isPlayingReplay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  {isPlayingReplay ? 'Pause' : 'Play'}
                </button>
              </div>

              {/* SVG Stick Figure */}
              <div className="w-full h-64 bg-[#070f1b] rounded-xl border border-slate-800 relative overflow-hidden">
                <svg viewBox="0 0 240 240" className="w-full h-full">
                  {/* Ground grid line */}
                  <line x1="20" y1="214" x2="220" y2="214" stroke="#1e293b" strokeWidth="1.5" />
                  {/* Vertical Posture Axis */}
                  <line
                    x1={((activeFrame.leftHip.x + activeFrame.rightHip.x) / 2) * 240}
                    y1={((activeFrame.leftHip.y + activeFrame.rightHip.y) / 2) * 240}
                    x2={((activeFrame.leftHip.x + activeFrame.rightHip.x) / 2) * 240}
                    y2="40"
                    stroke="#f59e0b"
                    strokeOpacity="0.45"
                    strokeDasharray="4 4"
                    strokeWidth="1.5"
                  />
                  {/* Torso */}
                  <polygon
                    points={`
                      ${activeFrame.leftShoulder.x * 240},${activeFrame.leftShoulder.y * 240}
                      ${activeFrame.rightShoulder.x * 240},${activeFrame.rightShoulder.y * 240}
                      ${activeFrame.rightHip.x * 240},${activeFrame.rightHip.y * 240}
                      ${activeFrame.leftHip.x * 240},${activeFrame.leftHip.y * 240}
                    `}
                    fill="rgba(56, 189, 248, 0.12)"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                  />
                  {/* Head placeholder above shoulders */}
                  <circle
                    cx={((activeFrame.leftShoulder.x + activeFrame.rightShoulder.x) / 2) * 240}
                    cy={((activeFrame.leftShoulder.y + activeFrame.rightShoulder.y) / 2) * 240 - 20}
                    r="11"
                    fill="rgba(56, 189, 248, 0.15)"
                    stroke="#38bdf8"
                    strokeWidth="2"
                  />
                  {/* Left arm + leg (teal) */}
                  <line x1={activeFrame.leftShoulder.x * 240} y1={activeFrame.leftShoulder.y * 240} x2={activeFrame.leftWrist.x * 240} y2={activeFrame.leftWrist.y * 240} stroke="#20A6A0" strokeWidth="3.5" strokeLinecap="round" />
                  <polyline
                    fill="none"
                    stroke="#20A6A0"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={`${activeFrame.leftHip.x * 240},${activeFrame.leftHip.y * 240} ${activeFrame.leftKnee.x * 240},${activeFrame.leftKnee.y * 240} ${activeFrame.leftAnkle.x * 240},${activeFrame.leftAnkle.y * 240}`}
                  />
                  {/* Right arm + leg (royal blue) */}
                  <line x1={activeFrame.rightShoulder.x * 240} y1={activeFrame.rightShoulder.y * 240} x2={activeFrame.rightWrist.x * 240} y2={activeFrame.rightWrist.y * 240} stroke="#60a5fa" strokeWidth="3.5" strokeLinecap="round" />
                  <polyline
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={`${activeFrame.rightHip.x * 240},${activeFrame.rightHip.y * 240} ${activeFrame.rightKnee.x * 240},${activeFrame.rightKnee.y * 240} ${activeFrame.rightAnkle.x * 240},${activeFrame.rightAnkle.y * 240}`}
                  />
                  {/* Joint nodes */}
                  {[
                    { p: activeFrame.leftShoulder, c: '#20A6A0' },
                    { p: activeFrame.leftWrist, c: '#20A6A0' },
                    { p: activeFrame.leftKnee, c: '#20A6A0' },
                    { p: activeFrame.leftAnkle, c: '#20A6A0' },
                    { p: activeFrame.rightShoulder, c: '#60a5fa' },
                    { p: activeFrame.rightWrist, c: '#60a5fa' },
                    { p: activeFrame.rightKnee, c: '#60a5fa' },
                    { p: activeFrame.rightAnkle, c: '#60a5fa' },
                  ].map((node, i) => (
                    <circle key={i} cx={node.p.x * 240} cy={node.p.y * 240} r="4" fill={node.c} stroke="#ffffff" strokeWidth="1.2" />
                  ))}
                </svg>
                <div className="absolute bottom-2 left-3 right-3 flex justify-between text-[10px] text-slate-400">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#20A6A0]" /> Left Side</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Vertical Axis</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#60a5fa]" /> Right Side</span>
                </div>
              </div>
            </div>
          ) : method === 'video_upload' ? (
            videoPreviewUrl ? (
              <div className="w-full space-y-3 relative">
                <div className="relative aspect-[4/3] max-h-[50dvh] w-full rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
                  <video
                    ref={videoRef}
                    src={videoPreviewUrl}
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                  />
                  <canvas
                    ref={canvasRef}
                    width={640}
                    height={480}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                  <span>{videoFile?.name} ({framesProcessed} frames inferred)</span>
                  <label className="text-cyan-400 hover:underline cursor-pointer font-medium">
                    Replace
                    <input type="file" accept="video/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>
            ) : (
              <label className="border-2 border-dashed border-slate-700 hover:border-[#20A6A0] bg-slate-900/40 rounded-2xl p-8 flex flex-col items-center text-center cursor-pointer transition-colors w-full">
                <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-cyan-400 mb-3">
                  <FileVideo className="w-7 h-7" />
                </div>
                <span className="text-sm font-semibold text-slate-100">Select Standard Walking Video</span>
                <span className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
                  MP4, MOV, or WEBM (10–20s, 2–4m distance, full body visible), or click Load Benchmark above.
                </span>
                <input type="file" accept="video/*" onChange={handleFileUpload} className="hidden" />
              </label>
            )
          ) : (
            <div className="relative w-full h-[clamp(200px,38dvh,420px)] flex items-center justify-center rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
              <div
                className={`relative max-w-full max-h-full flex items-center justify-center ${
                  shouldMirrorCameraPreview(cameraFacing) ? '-scale-x-100' : ''
                }`}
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

              {hasLiveCamera && (
                <div className="absolute bottom-3 right-3 z-10">
                  <CameraFacingToggle
                    facing={cameraFacing}
                    onToggle={handleToggleCameraFacing}
                    disabled={phase === 'processing'}
                    switching={switchingCamera}
                    notice={cameraNotice}
                  />
                </div>
              )}
            </div>
          )}

          {phase === 'processing' && (
            <div className="w-full mt-4 space-y-2">
              <div className="flex justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#20A6A0]" />
                  MediaPipe Pose Frame-by-Frame Inference...
                </span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#1B7890] to-[#20A6A0] h-full transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Kinematics Telemetry, Arm Symmetry & Step Oscillation (6 cols) */}
        <div className="md:col-span-6 flex flex-col justify-between space-y-2.5">
          <div className="space-y-2.5">
            <div className="bg-[#F4F7FA] dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Gait Kinematic Features (33-Landmark Pose)
              </h3>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Arm Swing Asymmetry (AI)</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {features ? `${features.armSwingAsymmetryIndexPercent}%` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Forward Stoop Angle</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {features ? `${features.postureStoopAngleDeg}°` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Bilateral Step Symmetry</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {features ? `${features.bilateralStepSymmetryRatio}` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Walking Cadence</div>
                  <div className="text-sm font-bold text-[#102438] dark:text-slate-100 mt-0.5">
                    {features ? `${features.cadenceStepsPerMin} steps/m` : '—'}
                  </div>
                </div>
              </div>

              {/* Bilateral Arm Swing Excursion Comparison Bar */}
              {features && (
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 font-semibold">
                    <span>Bilateral Arm Swing Balance</span>
                    <span>{features.gaitCyclesDetected} gait cycles</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-10 text-slate-600 dark:text-slate-400">Left</span>
                      <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#20A6A0] rounded-full"
                          style={{ width: `${Math.round((features.leftArmSwingAmplitude / maxArmAmp) * 100)}%` }}
                        />
                      </div>
                      <span className="w-12 text-right font-mono text-[#102438] dark:text-slate-200">
                        {features.leftArmSwingAmplitude.toFixed(3)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-10 text-slate-600 dark:text-slate-400">Right</span>
                      <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 rounded-full"
                          style={{ width: `${Math.round((features.rightArmSwingAmplitude / maxArmAmp) * 100)}%` }}
                        />
                      </div>
                      <span className="w-12 text-right font-mono text-[#102438] dark:text-slate-200">
                        {features.rightArmSwingAmplitude.toFixed(3)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Ankle Step Oscillation Wave */}
              {ankleOscillationSvg && (
                <div className="bg-white dark:bg-[#0b1524] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold uppercase tracking-wider">Bilateral Step Phase Wave</span>
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-[#20A6A0]" /> L Ankle</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-blue-500" /> R Ankle</span>
                    </div>
                  </div>
                  <svg viewBox={`0 0 ${ankleOscillationSvg.W} ${ankleOscillationSvg.H}`} className="w-full h-14" preserveAspectRatio="none">
                    <polyline fill="none" stroke="#20A6A0" strokeWidth="2" points={ankleOscillationSvg.leftPath} />
                    <polyline fill="none" stroke="#3b82f6" strokeWidth="2" strokeDasharray="3 2" points={ankleOscillationSvg.rightPath} />
                  </svg>
                </div>
              )}

              {features && (
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 bg-white dark:bg-[#0b1524] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span>Stride CV: <strong className="text-[#102438] dark:text-slate-200">{features.strideTimeVariabilityPercent}%</strong></span>
                  <span>Visibility: <strong className="text-[#102438] dark:text-slate-200">{Math.round(features.landmarkVisibilityRatio * 100)}%</strong></span>
                  <span>Duration: <strong className="text-[#102438] dark:text-slate-200">{features.analysisDurationSeconds.toFixed(1)}s</strong></span>
                </div>
              )}
            </div>

            {/* Standard Protocol Guidance */}
            <div className="bg-[#F4F7FA] dark:bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#1B7890] dark:text-blue-400" />
              <div className="truncate">
                Tracks bilateral pose keypoints via{' '}
                <span className="text-[#1B7890] dark:text-blue-300 font-semibold">
                  {modelType === 'ml_calibrated' ? 'Calibrated ML Model' : 'Heuristic Baseline'}
                </span>.
              </div>
            </div>
          </div>

          {/* Action Button */}
          <div>
            {phase === 'idle' && (
              <button
                onClick={startVideoInference}
                className="w-full min-h-[52px] py-3.5 px-5 bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm sm:text-base font-bold rounded-2xl flex items-center justify-center gap-2.5 shadow-md transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{modCopy.startButton}</span>
              </button>
            )}

            {phase === 'processing' && (
              <button
                disabled
                className="w-full min-h-[52px] py-3.5 px-5 bg-[#102438] text-white text-sm font-semibold rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <RefreshCw className="w-4 h-4 animate-spin text-[#20A6A0]" />
                <span>{modCopy.runningButton} ({progress}%)</span>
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
                    onClick={() => {
                      setPhase('idle');
                      setFeatures(null);
                      setTestScore(null);
                      setAnalyzedSamples([]);
                      setArenaView('capture');
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-[#1B7890] dark:text-blue-300 font-bold cursor-pointer"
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
