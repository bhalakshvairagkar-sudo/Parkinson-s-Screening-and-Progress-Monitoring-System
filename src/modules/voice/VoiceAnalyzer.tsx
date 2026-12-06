import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, CheckCircle2, AlertTriangle, BarChart2, Play, HelpCircle, Volume2, Cpu, BookOpen } from 'lucide-react';
import { TestResult } from '../../types';
import { extractAcousticFeatures, VoiceFeatures } from '../../engine/dsp/yin';
import { evaluateVoiceQuality } from '../../engine/confidenceGating';
import { ALGORITHM_VERSION, FEATURE_VERSION } from '../../engine/fusionEngine';
import { predictVoiceScore } from '../../engine/models/modalityMLModels';
import { TaskDirectionGuide } from '../../components/shared/TaskDirectionGuide';
import { useTranslation } from '../../core/i18n/useTranslation';
import { useVoiceAssistant, useVoiceCommandHandler } from '../../core/speech/useVoiceAssistant';
import type { VoiceCommandIntent } from '../../core/speech/commands';

interface VoiceAnalyzerProps {
  onComplete: (result: TestResult) => void;
  onCancel?: () => void;
  screenLayer?: 'guide' | 'workspace';
  onScreenLayerChange?: (layer: 'guide' | 'workspace') => void;
  showTechnicalDetails?: boolean;
}

export const VoiceAnalyzer: React.FC<VoiceAnalyzerProps> = ({
  onComplete,
  screenLayer: controlledLayer,
  onScreenLayerChange,
  showTechnicalDetails = false,
}) => {
  const { t } = useTranslation();
  const { preferences: voicePrefs, setSpeechSuspended, stopSpeaking } = useVoiceAssistant();
  const modCopy = t.modalities.voice;
  const [internalLayer, setInternalLayer] = useState<'guide' | 'workspace'>('guide');
  const screenLayer = controlledLayer ?? internalLayer;
  const setScreenLayer = (layer: 'guide' | 'workspace') => {
    setInternalLayer(layer);
    onScreenLayerChange?.(layer);
  };
  const [phase, setPhase] = useState<'idle' | 'recording' | 'completed'>('idle');
  const [secondsRemaining, setSecondsRemaining] = useState(5);
  const [hasMic, setHasMic] = useState(false);
  const [liveVolume, setLiveVolume] = useState(0);
  const [modelType, setModelType] = useState<'ml_calibrated' | 'heuristic_baseline'>('ml_calibrated');

  const [features, setFeatures] = useState<VoiceFeatures | null>(null);
  const [testScore, setTestScore] = useState<number | null>(null);
  const [qualityFlags, setQualityFlags] = useState<string[]>([]);
  const [confidence, setConfidence] = useState<number | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Float32Array[]>([]);
  const isRecordingRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);

  // Initialize mic and real PCM sample capture only when entering Step 2 Workspace
  useEffect(() => {
    if (screenLayer !== 'workspace') return;
    let isMounted = true;

    async function initMic() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!isMounted) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        micStreamRef.current = stream;

        const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioContextClass();
        audioContextRef.current = ctx;

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        analyserRef.current = analyser;

        // Real-time PCM collector node (muted via 0-gain sink to avoid speaker feedback)
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        const zeroGain = ctx.createGain();
        zeroGain.gain.value = 0;

        processor.onaudioprocess = (event) => {
          if (!isRecordingRef.current) return;
          const channelData = event.inputBuffer.getChannelData(0);
          recordedChunksRef.current.push(new Float32Array(channelData));
        };

        source.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(ctx.destination);

        processorRef.current = processor;
        gainRef.current = zeroGain;

        setHasMic(true);
      } catch (err) {
        console.warn('Microphone permission not granted; live capture unavailable until authorized:', err);
        if (isMounted) setHasMic(false);
      }
    }

    initMic();

    return () => {
      isMounted = false;
      isRecordingRef.current = false;
      if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
      }
      if (gainRef.current) {
        gainRef.current.disconnect();
        gainRef.current = null;
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((track) => track.stop());
        micStreamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [screenLayer]);

  // Live volume meter loop
  useEffect(() => {
    const updateMeter = () => {
      if (analyserRef.current) {
        const buffer = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) sum += buffer[i];
        const avg = sum / buffer.length;
        setLiveVolume(avg / 255);
      }
      animFrameRef.current = requestAnimationFrame(updateMeter);
    };

    animFrameRef.current = requestAnimationFrame(updateMeter);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [hasMic]);

  const handleFinishRecording = useCallback((syntheticBuffer?: Float32Array, isSimulatedBenchmark = false) => {
    isRecordingRef.current = false;
    setPhase('completed');

    let sampleRate = 44100;
    let buffer: Float32Array;
    const isSynthetic = Boolean(syntheticBuffer);

    if (syntheticBuffer) {
      buffer = syntheticBuffer;
    } else {
      sampleRate = audioContextRef.current?.sampleRate || 44100;
      const chunks = recordedChunksRef.current;
      const totalLength = chunks.reduce((acc, c) => acc + c.length, 0);
      if (totalLength > 0) {
        buffer = new Float32Array(totalLength);
        let offset = 0;
        for (const chunk of chunks) {
          buffer.set(chunk, offset);
          offset += chunk.length;
        }
      } else {
        // Empty capture (mic unavailable or blocked) - report zero buffer honestly so quality gates invalidate
        buffer = new Float32Array(0);
      }
    }

    const extracted = extractAcousticFeatures(buffer, sampleRate);
    setFeatures(extracted);

    // Evaluate Quality & Confidence Gating (Audio quality features: SNR, clipping, voiced ratio)
    const quality = evaluateVoiceQuality({
      snrDb: extracted.snrDb,
      clippingRatio: extracted.clippingRatio,
      voicedFrameRatio: extracted.voicedFrameRatio,
      durationSeconds: extracted.recordingDurationSeconds,
    });

    const flags = isSimulatedBenchmark
      ? [...quality.flags, 'Simulated acoustic buffer (not live microphone capture)']
      : !isSynthetic && buffer.length === 0
      ? [...quality.flags, 'No microphone PCM audio captured']
      : quality.flags;

    setQualityFlags(flags);
    setConfidence(quality.confidence);

    const rawFeatures = {
      f0MeanHz: extracted.f0MeanHz,
      f0StdDevHz: extracted.f0StdDevHz,
      jitterLocalPercent: extracted.jitterLocalPercent,
      jitterRapPercent: extracted.jitterRapPercent,
      shimmerLocalPercent: extracted.shimmerLocalPercent,
      shimmerApq3Percent: extracted.shimmerApq3Percent,
      hnrDb: extracted.hnrDb,
      // Crucial Audio Quality Metrics
      snrDb: extracted.snrDb,
      clippingRatio: extracted.clippingRatio,
      voicedFrameRatio: extracted.voicedFrameRatio,
      silenceRatio: extracted.silenceRatio,
    };

    // ML Model Scoring vs Heuristic Baseline
    const finalScore = predictVoiceScore(rawFeatures, modelType);
    setTestScore(finalScore);

    const result: TestResult = {
      testId: 'voice',
      testName: 'Voice Analysis',
      score: finalScore,
      confidence: quality.confidence,
      quality_status: quality.status,
      quality_flags: flags,
      features: rawFeatures,
      algorithm_version: ALGORITHM_VERSION,
      feature_version: FEATURE_VERSION,
      timestamp: new Date().toISOString(),
      summaryNote: `Jitter: ${extracted.jitterLocalPercent}%, Shimmer: ${extracted.shimmerLocalPercent}%, HNR: ${extracted.hnrDb} dB, SNR: ${extracted.snrDb} dB (Model: ${modelType}${isSimulatedBenchmark ? ', simulated' : ''})`,
    };

    onComplete(result);
  }, [modelType, onComplete]);

  // Recording countdown
  useEffect(() => {
    if (phase === 'recording') {
      if (secondsRemaining > 0) {
        const timer = setTimeout(() => setSecondsRemaining((s) => s - 1), 1000);
        return () => clearTimeout(timer);
      } else {
        handleFinishRecording(undefined, false);
      }
    }
  }, [phase, secondsRemaining, handleFinishRecording]);

  // Suspend command SpeechRecognition cleanly while capturing the 5s vowel recording
  useEffect(() => {
    setSpeechSuspended(phase === 'recording');
    return () => {
      setSpeechSuspended(false);
    };
  }, [phase, setSpeechSuspended]);

  const handleStartRecording = useCallback(async () => {
    stopSpeaking();
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      try {
        await audioContextRef.current.resume();
      } catch (e) {
        console.warn('AudioContext resume error:', e);
      }
    }
    recordedChunksRef.current = [];
    isRecordingRef.current = true;
    setPhase('recording');
    setSecondsRemaining(5);
  }, [stopSpeaking]);

  const handleVoiceCommand = useCallback(
    (intent: VoiceCommandIntent) => {
      if (screenLayer !== 'workspace') return;
      if (intent === 'start' && (phase === 'idle' || phase === 'completed')) {
        handleStartRecording();
      }
    },
    [handleStartRecording, phase, screenLayer]
  );

  useVoiceCommandHandler(handleVoiceCommand);

  // Use voicePrefs quietly for future extensions if needed
  void voicePrefs;

  /**
   * Generates synthetic vowel phonation buffer with optional background noise injection
   */
  const generateSyntheticVoiceBuffer = (
    sampleRate: number,
    durationSec: number,
    injectNoise: boolean = false
  ): Float32Array => {
    const totalSamples = sampleRate * durationSec;
    const buffer = new Float32Array(totalSamples);
    let phase = 0;
    const baseF0 = 155; // Hz

    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      // Add slight cycle-to-cycle perturbation
      const jitterMod = 0.012 * Math.sin(2 * Math.PI * 4.5 * t);
      const instantF0 = baseF0 * (1 + jitterMod);
      phase += (2 * Math.PI * instantF0) / sampleRate;

      // Harmonic vowel synthesis: fundamental + harmonics
      let sample =
        0.55 * Math.sin(phase) +
        0.25 * Math.sin(2 * phase) +
        0.12 * Math.sin(3 * phase);

      // Shimmer amplitude modulation
      const shimmerMod = 1 + 0.04 * Math.sin(2 * Math.PI * 18 * t);
      sample *= shimmerMod;

      // Noise injection
      const noise = (Math.random() - 0.5) * (injectNoise ? 0.35 : 0.015);
      sample += noise;

      buffer[i] = Math.max(-0.95, Math.min(0.95, sample));
    }

    return buffer;
  };

  const handleLoadBenchmark = () => {
    const cleanBuffer = generateSyntheticVoiceBuffer(44100, 5, false);
    handleFinishRecording(cleanBuffer, true);
  };

  const handleSimulateDegradedAudio = () => {
    // Generates noisy audio (low SNR < 12dB) to test confidence gating
    const noisyBuffer = generateSyntheticVoiceBuffer(44100, 5, true);
    handleFinishRecording(noisyBuffer, true);
  };

  if (screenLayer === 'guide') {
    return (
      <TaskDirectionGuide
        modality="voice"
        icon={<Mic className="w-6 h-6" />}
        versionLabel={`YIN Acoustic v${ALGORITHM_VERSION}`}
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
                ? 'bg-emerald-50 dark:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40'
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
          <div className="p-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-emerald-600 dark:text-emerald-400">
            <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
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
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-[#F4F7FA] dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-[#1B7890] dark:text-emerald-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.actions.viewGuideAgain}</span>
          </button>

          {showTechnicalDetails && (
            <>
              <button
                onClick={() => setModelType(m => m === 'ml_calibrated' ? 'heuristic_baseline' : 'ml_calibrated')}
                className={`min-h-[40px] text-xs px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all ${
                  modelType === 'ml_calibrated'
                    ? 'bg-emerald-50 dark:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
                title="Toggle between Trained ML Model and Heuristic Baseline"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>{modelType === 'ml_calibrated' ? 'Trained ML Model' : 'Heuristic Baseline'}</span>
              </button>

              <button
                onClick={handleSimulateDegradedAudio}
                title="Injects background noise to verify low-confidence gating"
                className="min-h-[40px] text-xs px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 flex items-center gap-1.5 transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Test Noisy Audio Gating
              </button>
            </>
          )}

          <button
            onClick={handleLoadBenchmark}
            className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#102438] dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer"
          >
            <BarChart2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t.actions.trySample}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-center my-auto">
        {/* Left: Audio Recording Arena */}
        <div className="bg-[#F4F7FA] dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col items-center justify-center min-h-[clamp(175px,32dvh,360px)] text-center">
          <div className="relative mb-6">
            <div
              className={`w-24 h-24 rounded-full flex items-center justify-center transition-all ${
                phase === 'recording'
                  ? 'bg-red-50 dark:bg-red-500/20 text-red-600 dark:text-red-400 border-2 border-red-400 dark:border-red-500/50 scale-110 shadow-lg shadow-red-500/20 animate-pulse'
                  : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
              }`}
            >
              {phase === 'recording' ? <Mic className="w-10 h-10" /> : <Volume2 className="w-10 h-10" />}
            </div>

            {/* Audio level ring */}
            <div
              className="absolute inset-0 rounded-full border border-emerald-500/40 dark:border-emerald-400/40 pointer-events-none transition-transform"
              style={{ transform: `scale(${1 + liveVolume * 0.4})` }}
            />
          </div>

          {phase === 'idle' && (
            <div className="space-y-2">
              <h3 className="text-base font-semibold text-[#102438] dark:text-slate-200">Sustained Vowel "Ahhh"</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xs">
                Take a deep breath and vocalize a continuous, steady "ahhh" at a natural conversational pitch.
              </p>
            </div>
          )}

          {phase === 'recording' && (
            <div className="space-y-2">
              <div className="text-3xl font-bold text-red-600 dark:text-red-400">{secondsRemaining}s</div>
              <p className="text-xs text-slate-600 dark:text-slate-300">Keep holding steady phonation...</p>
            </div>
          )}

          {phase === 'completed' && (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Acoustic Signal Extracted</p>
              <p className="text-xs text-slate-600 dark:text-slate-400">YIN Pitch & Perturbation analysis complete</p>
            </div>
          )}
        </div>

        {/* Right: Audio Quality & Features */}
        <div className="flex flex-col justify-between space-y-2.5">
          <div className="space-y-2.5">
            <div className="bg-[#F4F7FA] dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Acoustic Biomarkers & Quality Telemetry
              </h3>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Local Jitter (%)</div>
                  <div className="text-sm font-semibold text-[#102438] dark:text-slate-200 mt-0.5">
                    {features ? `${features.jitterLocalPercent}%` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Local Shimmer (%)</div>
                  <div className="text-sm font-semibold text-[#102438] dark:text-slate-200 mt-0.5">
                    {features ? `${features.shimmerLocalPercent}%` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Harmonics-to-Noise (HNR)</div>
                  <div className="text-sm font-semibold text-[#102438] dark:text-slate-200 mt-0.5">
                    {features ? `${features.hnrDb} dB` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Signal-to-Noise (SNR)</div>
                  <div className="text-sm font-semibold text-[#102438] dark:text-slate-200 mt-0.5">
                    {features ? `${features.snrDb} dB` : '—'}
                  </div>
                </div>
              </div>

              {features && (
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900/40 p-2 rounded border border-slate-200 dark:border-slate-800/80">
                  <span>Voiced frames: {(features.voicedFrameRatio * 100).toFixed(0)}%</span>
                  <span>Clipping: {(features.clippingRatio * 100).toFixed(2)}%</span>
                  <span>Pitch F0: {features.f0MeanHz} Hz</span>
                </div>
              )}
            </div>

            {/* Quality Rationale */}
            <div className="bg-[#F4F7FA] dark:bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#1B7890] dark:text-emerald-400" />
              <p className="truncate">
                Low SNR (&lt; 15 dB) or vocal clipping automatically reduces voice fusion weight.
              </p>
            </div>
          </div>

          {/* Action Button */}
          <div className="pt-1">
            {phase === 'idle' && (
              <button
                onClick={handleStartRecording}
                className="w-full min-h-[44px] py-2.5 px-5 bg-[#1B7890] hover:bg-[#20A6A0] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{modCopy.startButton}</span>
              </button>
            )}

            {phase === 'recording' && (
              <button
                disabled
                className="w-full min-h-[52px] py-3.5 px-5 bg-red-600/90 text-white text-sm font-bold rounded-2xl flex items-center justify-center gap-2 cursor-not-allowed animate-pulse"
              >
                <span>{modCopy.runningButton} ({secondsRemaining}s)</span>
              </button>
            )}

            {phase === 'completed' && (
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
                    onClick={() => {
                      setPhase('idle');
                      setFeatures(null);
                      setTestScore(null);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-[#1B7890] dark:text-emerald-400 font-bold cursor-pointer"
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
