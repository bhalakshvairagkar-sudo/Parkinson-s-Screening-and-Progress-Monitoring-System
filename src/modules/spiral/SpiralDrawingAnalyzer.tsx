import React, { useState, useRef, useEffect, useCallback } from 'react';
import { PenTool, RefreshCw, CheckCircle2, AlertTriangle, BarChart2, HelpCircle, Cpu, BookOpen } from 'lucide-react';
import { TestResult } from '../../types';
import { extractSpiralFeatures, SpiralFeatures, SpiralTrajectoryPoint } from '../../engine/dsp/kinematics';
import { evaluateSpiralQuality } from '../../engine/confidenceGating';
import { ALGORITHM_VERSION, FEATURE_VERSION } from '../../engine/fusionEngine';
import { predictSpiralScore } from '../../engine/models/modalityMLModels';
import type { ThemeMode } from '../../core/theme/theme';
import { TaskDirectionGuide } from '../../components/shared/TaskDirectionGuide';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceCommandHandler } from '../../core/speech/useVoiceAssistant';
import type { VoiceCommandIntent } from '../../core/speech/commands';

interface SpiralDrawingAnalyzerProps {
  onComplete: (result: TestResult) => void;
  onCancel?: () => void;
  themeMode?: ThemeMode;
  screenLayer?: 'guide' | 'workspace';
  onScreenLayerChange?: (layer: 'guide' | 'workspace') => void;
  showTechnicalDetails?: boolean;
}

export const SpiralDrawingAnalyzer: React.FC<SpiralDrawingAnalyzerProps> = ({
  onComplete,
  themeMode = 'dark',
  screenLayer: controlledLayer,
  onScreenLayerChange,
  showTechnicalDetails = false,
}) => {
  const { t } = useTranslation();
  const modCopy = t.modalities.spiral;
  const [internalLayer, setInternalLayer] = useState<'guide' | 'workspace'>('guide');
  const screenLayer = controlledLayer ?? internalLayer;
  const setScreenLayer = (layer: 'guide' | 'workspace') => {
    setInternalLayer(layer);
    onScreenLayerChange?.(layer);
  };
  const [phase, setPhase] = useState<'idle' | 'drawing' | 'completed'>('idle');
  const [enableLdlj, setEnableLdlj] = useState(true);
  const [modelType, setModelType] = useState<'ml_calibrated' | 'heuristic_baseline'>('ml_calibrated');
  const [features, setFeatures] = useState<SpiralFeatures | null>(null);
  const [testScore, setTestScore] = useState<number | null>(null);
  const [qualityFlags, setQualityFlags] = useState<string[]>([]);
  const [confidence, setConfidence] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<SpiralTrajectoryPoint[]>([]);
  const isMouseDownRef = useRef(false);

  const CANVAS_WIDTH = 380;
  const CANVAS_HEIGHT = 380;
  const CENTER_X = CANVAS_WIDTH / 2;
  const CENTER_Y = CANVAS_HEIGHT / 2;
  const SPIRAL_COEFF_A = 7.5; // Archimedean pitch r = a * theta

  const isLight = themeMode === 'light';

  // Draw background guideline spiral
  const drawGuideSpiral = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Background fill
    ctx.fillStyle = isLight ? '#F8FAFC' : '#020617';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Coordinate grid lines
    ctx.strokeStyle = isLight ? '#E2E8F0' : '#0f172a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CENTER_X, 0);
    ctx.lineTo(CENTER_X, CANVAS_HEIGHT);
    ctx.moveTo(0, CENTER_Y);
    ctx.lineTo(CANVAS_WIDTH, CENTER_Y);
    ctx.stroke();

    // Archimedean guide spiral (3 full revolutions)
    ctx.beginPath();
    ctx.strokeStyle = isLight ? '#94A3B8' : '#334155';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);

    const maxTheta = 6 * Math.PI; // 3 full turns
    for (let theta = 0.2; theta <= maxTheta; theta += 0.05) {
      const r = SPIRAL_COEFF_A * theta;
      const x = CENTER_X + r * Math.cos(theta);
      const y = CENTER_Y + r * Math.sin(theta);
      if (theta === 0.2) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]); // Reset dash

    // Draw center start marker
    ctx.fillStyle = isLight ? '#1B7890' : '#20A6A0';
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, 5, 0, 2 * Math.PI);
    ctx.fill();
  }, [CENTER_X, CENTER_Y, isLight]);

  useEffect(() => {
    if (screenLayer === 'workspace' && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        drawGuideSpiral(ctx);
        if (pointsRef.current.length > 1) {
          ctx.beginPath();
          ctx.strokeStyle = isLight ? '#1B7890' : '#38bdf8';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          pointsRef.current.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();
        }
      }
    }
  }, [drawGuideSpiral, screenLayer, isLight]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / (rect.width || canvas.width);
    const scaleY = canvas.height / (rect.height || canvas.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase === 'completed') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { x, y } = toCanvasCoords(e, canvas);

    isMouseDownRef.current = true;
    pointsRef.current = [{ x, y, timestampMs: performance.now() }];
    setPhase('drawing');

    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawGuideSpiral(ctx);
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMouseDownRef.current || phase !== 'drawing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { x, y } = toCanvasCoords(e, canvas);

    pointsRef.current.push({ x, y, timestampMs: performance.now() });

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const handlePointerUp = () => {
    if (!isMouseDownRef.current) return;
    isMouseDownRef.current = false;
    processDrawnSpiral();
  };

  const processDrawnSpiral = (pointsToProcess?: SpiralTrajectoryPoint[], isSimulatedBenchmark = false) => {
    const points = pointsToProcess || pointsRef.current;
    setPhase('completed');

    const extracted = extractSpiralFeatures(
      points,
      CENTER_X,
      CENTER_Y,
      SPIRAL_COEFF_A,
      enableLdlj
    );
    setFeatures(extracted);

    // Evaluate Quality & Confidence Gating
    const quality = evaluateSpiralQuality({
      pointCount: extracted.pointCount,
      durationSeconds: extracted.drawingDurationSeconds,
      pathLengthRatio: extracted.pathLengthRatio,
      prematureStop: extracted.pointCount < 50,
    });

    const flags = isSimulatedBenchmark
      ? [...quality.flags, 'Simulated benchmark spiral (not manual canvas drawing)']
      : quality.flags;

    setQualityFlags(flags);
    setConfidence(quality.confidence);

    const rawFeatures = {
      radialErrorMeanPx: extracted.radialErrorMeanPx,
      radialErrorRmsPx: extracted.radialErrorRmsPx,
      pathLengthRatio: extracted.pathLengthRatio,
      velocityVariability: extracted.velocityVariability,
      highFreqPerturbationScore: extracted.highFreqPerturbationScore,
      drawingDurationSeconds: extracted.drawingDurationSeconds,
      ...(extracted.logDimensionlessJerkLDLJ !== undefined
        ? { logDimensionlessJerkLDLJ: extracted.logDimensionlessJerkLDLJ }
        : {}),
    };

    // ML Model Scoring vs Heuristic Baseline
    const finalScore = predictSpiralScore(rawFeatures, modelType);
    setTestScore(finalScore);

    const result: TestResult = {
      testId: 'spiral',
      testName: 'Spiral Drawing Test',
      score: finalScore,
      confidence: quality.confidence,
      quality_status: quality.status,
      quality_flags: flags,
      features: rawFeatures,
      algorithm_version: ALGORITHM_VERSION,
      feature_version: FEATURE_VERSION,
      timestamp: new Date().toISOString(),
      summaryNote: `RMS Radial Error: ${extracted.radialErrorRmsPx} px, Micro-Jitter: ${extracted.highFreqPerturbationScore} (Model: ${modelType}${isSimulatedBenchmark ? ', simulated' : ''})`,
    };

    onComplete(result);
  };

  const handleReset = useCallback(() => {
    pointsRef.current = [];
    setPhase('idle');
    setFeatures(null);
    setTestScore(null);
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) drawGuideSpiral(ctx);
    }
  }, [drawGuideSpiral]);

  const handleVoiceCommand = useCallback(
    (intent: VoiceCommandIntent) => {
      if (screenLayer !== 'workspace') return;
      if (intent === 'start' && phase === 'completed') {
        handleReset();
      }
    },
    [handleReset, phase, screenLayer]
  );

  useVoiceCommandHandler(handleVoiceCommand);

  const handleLoadBenchmark = () => {
    // Generates benchmark Archimedean spiral with subtle high-frequency tremor ripple
    const benchmark: SpiralTrajectoryPoint[] = [];
    const baseTime = performance.now() - 5000;
    const maxTheta = 5.2 * Math.PI;

    for (let theta = 0.3; theta <= maxTheta; theta += 0.08) {
      const rIdeal = SPIRAL_COEFF_A * theta;
      // Add candidate tremor ripple (6 Hz oscillatory deviation)
      const ripple = 4.2 * Math.sin(theta * 14);
      const r = rIdeal + ripple + (Math.random() - 0.5) * 1.5;
      const x = CENTER_X + r * Math.cos(theta);
      const y = CENTER_Y + r * Math.sin(theta);
      benchmark.push({ x, y, timestampMs: baseTime + theta * 300 });
    }

    // Render benchmark on canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        drawGuideSpiral(ctx);
        ctx.beginPath();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3;
        benchmark.forEach((pt, i) => {
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
      }
    }

    pointsRef.current = benchmark;
    processDrawnSpiral(benchmark, true);
  };

  if (screenLayer === 'guide') {
    return (
      <TaskDirectionGuide
        modality="spiral"
        icon={<PenTool className="w-6 h-6" />}
        versionLabel={`Spiral Kinematics v${ALGORITHM_VERSION}`}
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
                ? 'bg-sky-50 dark:bg-pink-600/20 text-sky-800 dark:text-pink-300 border-sky-300 dark:border-pink-500/40'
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
          <div className="p-2 bg-sky-50 dark:bg-pink-500/10 border border-sky-200 dark:border-pink-500/30 rounded-xl text-sky-700 dark:text-pink-400">
            <PenTool className="w-4 h-4 sm:w-5 sm:h-5" />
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
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#1B7890] dark:text-pink-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.actions.viewGuideAgain}</span>
          </button>

          {showTechnicalDetails && (
            <button
              onClick={() => setModelType(m => m === 'ml_calibrated' ? 'heuristic_baseline' : 'ml_calibrated')}
              className={`min-h-[40px] text-xs px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all ${
                modelType === 'ml_calibrated'
                  ? 'bg-sky-50 dark:bg-pink-600/20 text-sky-800 dark:text-pink-300 border-sky-300 dark:border-pink-500/40'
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
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BarChart2 className="w-4 h-4 text-sky-700 dark:text-pink-400" />
            <span>{t.actions.trySample}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center my-auto">
        {/* Left: Canvas */}
        <div className="flex flex-col items-center w-full">
          <div className="relative w-full max-w-[clamp(220px,36dvh,380px)] aspect-square mx-auto rounded-2xl border-2 border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950 shadow-inner">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="w-full aspect-square h-auto block touch-none cursor-crosshair"
            />
            {phase === 'idle' && (
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-end pb-4">
                <span className="text-xs text-[#102438] dark:text-slate-300 bg-white/95 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 px-3 py-1.5 rounded-lg backdrop-blur shadow-sm">
                  Click and drag from the center dot outward
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Metrics & Settings */}
        <div className="flex flex-col justify-between space-y-2.5">
          <div className="space-y-2.5">
            {/* Feature Extraction Table */}
            <div className="bg-[#F4F7FA] dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Extracted Trajectory Features
                </h3>
                {/* Advanced LDLJ Toggle */}
                <label className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableLdlj}
                    onChange={(e) => setEnableLdlj(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700 accent-[#1B7890]"
                  />
                  <span>Advanced LDLJ</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">RMS Radial Error</div>
                  <div className="text-sm font-semibold text-[#102438] dark:text-slate-200 mt-0.5">
                    {features ? `${features.radialErrorRmsPx} px` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Micro-Jitter Perturbation</div>
                  <div className="text-sm font-semibold text-[#102438] dark:text-slate-200 mt-0.5">
                    {features ? `${features.highFreqPerturbationScore}` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Velocity Variability</div>
                  <div className="text-sm font-semibold text-[#102438] dark:text-slate-200 mt-0.5">
                    {features ? `${features.velocityVariability}` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Path Length Ratio</div>
                  <div className="text-sm font-semibold text-[#102438] dark:text-slate-200 mt-0.5">
                    {features ? `${features.pathLengthRatio}x` : '—'}
                  </div>
                </div>
              </div>

              {features?.logDimensionlessJerkLDLJ !== undefined && (
                <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900/40 p-2 rounded border border-slate-200 dark:border-slate-800/80">
                  <span className="text-[#1B7890] dark:text-pink-400 font-medium">Log Dimensionless Jerk (LDLJ):</span>{' '}
                  {features.logDimensionlessJerkLDLJ} (smoothness index)
                </div>
              )}
            </div>

            {/* Protocol Advice */}
            <div className="bg-[#F4F7FA] dark:bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#1B7890] dark:text-pink-400" />
              <p className="leading-snug truncate">
                Trace smoothly outward from center dot along dashed spiral without lifting cursor.
              </p>
            </div>
          </div>

          {/* Action Area */}
          <div className="pt-1">
            {phase === 'completed' ? (
              <div className="space-y-3">
                <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-3.5 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300">{modCopy.completeTitle}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {t.status.scoreLabel}: <span className="font-bold text-[#102438] dark:text-slate-200">{testScore}</span> / 100 • {t.status.confidenceLabel}: {confidence}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleReset}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-[#1B7890] dark:text-pink-400 font-bold cursor-pointer"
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
            ) : (
              <button
                onClick={handleReset}
                className="w-full min-h-[48px] py-3 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-300 text-sm font-bold rounded-2xl flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>{t.actions.clearCanvas}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
