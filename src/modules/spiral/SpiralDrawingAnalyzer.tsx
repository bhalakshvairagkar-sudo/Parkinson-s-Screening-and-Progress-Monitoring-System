import React, { useState, useRef, useEffect } from 'react';
import { PenTool, RefreshCw, CheckCircle2, AlertTriangle, BarChart2, Play, HelpCircle, Cpu } from 'lucide-react';
import { TestResult } from '../../types';
import { extractSpiralFeatures, SpiralFeatures, SpiralTrajectoryPoint } from '../../engine/dsp/kinematics';
import { evaluateSpiralQuality } from '../../engine/confidenceGating';
import { ALGORITHM_VERSION, FEATURE_VERSION } from '../../engine/fusionEngine';
import { predictSpiralScore } from '../../engine/models/modalityMLModels';

interface SpiralDrawingAnalyzerProps {
  onComplete: (result: TestResult) => void;
  onCancel?: () => void;
}

export const SpiralDrawingAnalyzer: React.FC<SpiralDrawingAnalyzerProps> = ({ onComplete }) => {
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

  // Draw background guideline spiral
  const drawGuideSpiral = (ctx: CanvasRenderingContext2D) => {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Background fill
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Coordinate grid lines
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CENTER_X, 0);
    ctx.lineTo(CENTER_X, CANVAS_HEIGHT);
    ctx.moveTo(0, CENTER_Y);
    ctx.lineTo(CANVAS_WIDTH, CENTER_Y);
    ctx.stroke();

    // Archimedean guide spiral (3 full revolutions)
    ctx.beginPath();
    ctx.strokeStyle = '#334155';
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
    ctx.fillStyle = '#6366f1';
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, 5, 0, 2 * Math.PI);
    ctx.fill();
  };

  useEffect(() => {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) drawGuideSpiral(ctx);
    }
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase === 'completed') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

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

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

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

  const processDrawnSpiral = (pointsToProcess?: SpiralTrajectoryPoint[]) => {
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

    setQualityFlags(quality.flags);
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
      quality_flags: quality.flags,
      features: rawFeatures,
      algorithm_version: ALGORITHM_VERSION,
      feature_version: FEATURE_VERSION,
      timestamp: new Date().toISOString(),
      summaryNote: `RMS Radial Error: ${extracted.radialErrorRmsPx} px, Micro-Jitter: ${extracted.highFreqPerturbationScore} (Model: ${modelType})`,
    };

    onComplete(result);
  };

  const handleReset = () => {
    pointsRef.current = [];
    setPhase('idle');
    setFeatures(null);
    setTestScore(null);
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) drawGuideSpiral(ctx);
    }
  };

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
    processDrawnSpiral(benchmark);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-pink-500/10 border border-pink-500/30 rounded-xl text-pink-400">
            <PenTool className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              Spiral Drawing Test
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 font-normal">
                v{ALGORITHM_VERSION}
              </span>
            </h2>
            <p className="text-sm text-slate-400">
              Evaluates radial deviation, velocity variability, and high-frequency trajectory perturbations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Model Toggle */}
          <button
            onClick={() => setModelType(m => m === 'ml_calibrated' ? 'heuristic_baseline' : 'ml_calibrated')}
            className={`text-xs px-2.5 py-1 rounded-lg border flex items-center gap-1.5 transition-all ${
              modelType === 'ml_calibrated'
                ? 'bg-pink-600/20 text-pink-300 border-pink-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
            title="Toggle between Trained ML Model and Heuristic Baseline"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{modelType === 'ml_calibrated' ? 'Trained ML Model' : 'Heuristic Baseline'}</span>
          </button>

          <button
            onClick={handleLoadBenchmark}
            className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center gap-1.5 transition-colors"
          >
            <BarChart2 className="w-3.5 h-3.5 text-pink-400" />
            Load Benchmark
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        {/* Left: Canvas */}
        <div className="flex flex-col items-center">
          <div className="relative rounded-2xl border-2 border-slate-800 overflow-hidden bg-slate-950 shadow-inner">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="touch-none cursor-crosshair"
            />
            {phase === 'idle' && (
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-end pb-4 bg-slate-950/20">
                <span className="text-xs text-slate-300 bg-slate-900/90 border border-slate-700 px-3 py-1.5 rounded-lg backdrop-blur">
                  Click and drag from the blue center dot outward
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Metrics & Settings */}
        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            {/* Feature Extraction Table */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Extracted Trajectory Features
                </h3>
                {/* Advanced LDLJ Toggle */}
                <label className="text-[11px] text-slate-400 flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableLdlj}
                    onChange={(e) => setEnableLdlj(e.target.checked)}
                    className="rounded border-slate-700 text-indigo-600 focus:ring-0"
                  />
                  <span>Advanced LDLJ</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-900/70 p-2.5 rounded-lg border border-slate-800">
                  <div className="text-slate-500 text-[11px]">RMS Radial Error</div>
                  <div className="text-sm font-semibold text-slate-200 mt-0.5">
                    {features ? `${features.radialErrorRmsPx} px` : '—'}
                  </div>
                </div>
                <div className="bg-slate-900/70 p-2.5 rounded-lg border border-slate-800">
                  <div className="text-slate-500 text-[11px]">Micro-Jitter Perturbation</div>
                  <div className="text-sm font-semibold text-slate-200 mt-0.5">
                    {features ? `${features.highFreqPerturbationScore}` : '—'}
                  </div>
                </div>
                <div className="bg-slate-900/70 p-2.5 rounded-lg border border-slate-800">
                  <div className="text-slate-500 text-[11px]">Velocity Variability</div>
                  <div className="text-sm font-semibold text-slate-200 mt-0.5">
                    {features ? `${features.velocityVariability}` : '—'}
                  </div>
                </div>
                <div className="bg-slate-900/70 p-2.5 rounded-lg border border-slate-800">
                  <div className="text-slate-500 text-[11px]">Path Length Ratio</div>
                  <div className="text-sm font-semibold text-slate-200 mt-0.5">
                    {features ? `${features.pathLengthRatio}x` : '—'}
                  </div>
                </div>
              </div>

              {features?.logDimensionlessJerkLDLJ !== undefined && (
                <div className="text-[11px] text-slate-400 bg-slate-900/40 p-2 rounded border border-slate-800/80">
                  <span className="text-pink-400 font-medium">Log Dimensionless Jerk (LDLJ):</span>{' '}
                  {features.logDimensionlessJerkLDLJ} (smoothness index)
                </div>
              )}
            </div>

            {/* Protocol Advice */}
            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 text-xs text-slate-400 space-y-2">
              <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                <HelpCircle className="w-4 h-4 text-pink-400" />
                Guideline
              </div>
              <p className="text-slate-400 leading-relaxed">
                Trace continuously outward along the spiral dashed line without resting or lifting the cursor until reaching the outer perimeter.
              </p>
            </div>
          </div>

          {/* Action Area */}
          <div className="pt-2">
            {phase === 'completed' ? (
              <div className="space-y-3">
                <div className="bg-emerald-500/10 border border-emerald-500/30 p-3 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <div>
                      <p className="text-xs font-semibold text-emerald-300">Spiral Analysis Complete</p>
                      <p className="text-[11px] text-slate-400">
                        Score: <span className="font-semibold text-slate-200">{testScore}</span> / 100 • Confidence: {confidence}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleReset}
                    className="text-xs text-pink-400 hover:text-pink-300 underline"
                  >
                    Clear & Redraw
                  </button>
                </div>

                {qualityFlags.length > 0 && (
                  <div className="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg text-xs text-amber-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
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
                className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl flex items-center justify-center gap-2 border border-slate-700 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                Clear Canvas
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
