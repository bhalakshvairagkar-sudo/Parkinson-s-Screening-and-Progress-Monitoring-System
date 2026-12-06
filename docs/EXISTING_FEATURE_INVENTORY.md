# Existing Feature & File Inventory (Baseline v1.1)

Every file verified in `C:\Users\BHALAKSH VAIRAGKAR\.gemini\antigravity\scratch\parkinsons-multimodal-screening` on branch `main`.

---

## 1. Frontend Source Files (`src/`)

| File | Current Responsibility | Status | Phase 1 Disposition |
| :--- | :--- | :--- | :--- |
| `src/main.tsx` | React 19 `createRoot` entry point | Working | **Preserve** |
| `src/App.tsx` | Root state (`activeTab`, `viewMode`, `hasConsented`, `activeTest`, `modalityResults`, `currentAssessment`, `historySummaries`) | Working | **Preserve** (minor non-visual adapter wiring only if backward compatible) |
| `src/index.css` | Tailwind v4 import + dark scrollbar CSS | Working | **Preserve** |
| `src/App.css` | Unused Vite starter styles | Unused | **Preserve** (do not delete) |
| `src/types/index.ts` | Core v1 types (`TestId`, `QualityStatus`, `PatternBand`, `FusionMethod`, `TestResult`, `FeatureAttribution`, `FusionComparison`, `FusedSessionAssessment`, `LongitudinalSessionSummary`, `NoiseInjectionConfig`) | Working | **Preserve** & extend additively via `src/core/types/` |
| `src/engine/mediapipe/visionService.ts` | Singleton `HandLandmarker` & `PoseLandmarker` (`@mediapipe/tasks-vision`) with GPU/CPU fallback | Working | **Preserve** |
| `src/engine/dsp/fft.ts` | Linear detrending + Cooley-Tukey FFT (`computeFFT`, `extractTremorSpectralFeatures`) | Working | **Preserve & harden edge cases** |
| `src/engine/dsp/kinematics.ts` | Polar spiral unrolling + optional `LDLJ` (`extractSpiralFeatures`) and tapping peak/decrement (`extractFingerTappingFeatures`) | Working | **Preserve & harden edge cases** |
| `src/engine/dsp/gaitMetrics.ts` | Bilateral arm swing `AI%`, forward stoop angle, ankle separation step cadence & symmetry (`extractGaitFeatures`) | Working | **Preserve & harden edge cases** |
| `src/engine/dsp/yin.ts` | Frame YIN $F_0$, Jitter (local, RAP), Shimmer (local, APQ3), autocorrelation HNR, SNR, clipping, voiced ratio (`extractAcousticFeatures`) | Working (real DSP) | **Preserve & harden edge cases** |
| `src/engine/models/modalityMLModels.ts` | Standardized `POPULATION_NORMS` (`z = (x - mu)/sigma`), heuristic baseline vs logistic sigmoid Model 1 (`predict*Score`) | Working | **Preserve** (add adapter / metadata clarifying Model 0 vs heuristic logistic Model 1) |
| `src/engine/confidenceGating.ts` | Per-modality `evaluate*Quality` + `computeFusionWeights` (`equal`, `linear_confidence`, `squared_confidence`) | Working | **Preserve** & back with V2 `src/core/fusion/` & `src/core/reliability/` |
| `src/engine/fusionEngine.ts` | `getPatternBand`, `formatPatternBandLabel`, `fuseAssessments` (runs 3 fusion comparators + harmonic confidence) | Working | **Preserve** signature & upgrade safely via `src/core/fusion/` |
| `src/engine/xaiEngine.ts` | `generateFeatureAttributions` (14-entry `FEATURE_CATALOG` z-score decomposition) | Working | **Preserve** & link to `src/core/explainability/` |
| `src/engine/storage.ts` | `localStorage` session persistence (`neuroscreen_sessions_v1`) + pre-seeded 3-session demo cohort | Working (auto-seeds unmarked demo data) | **Preserve** API; add explicit `provenance: 'simulated'` metadata helper and central session bridge |
| `src/modules/tremor/HandTremorAnalyzer.tsx` | Live camera hand tracking + benchmark button + FFT scoring | Working (hardcodes FPS/conf; silent fallback if no hand) | **Preserve UI**, harden measurement telemetry & adapter output |
| `src/modules/tapping/FingerTappingAnalyzer.tsx` | Thumb-index tracking + manual tap fallback + benchmark button | Working (hardcodes tracking conf) | **Preserve UI**, harden tracking-loss telemetry & adapter output |
| `src/modules/spiral/SpiralDrawingAnalyzer.tsx` | Canvas Archimedean spiral + pointer capture + LDLJ toggle + benchmark button | Working | **Preserve UI**, harden pointer coordinate scaling & adapter output |
| `src/modules/gait/GaitAnalyzer.tsx` | Video upload + webcam mode + MediaPipe Pose + benchmark button | Partial live webcam bug; silent benchmark fallback | **Preserve UI**, fix live webcam duration/timer & avoid silent fake fallback on failed capture |
| `src/modules/voice/VoiceAnalyzer.tsx` | Mic volume meter + noisy gating test + benchmark button | **Bug**: real mic PCM audio never captured into DSP buffer | **Preserve UI**, capture real mic PCM frames into `Float32Array` during recording |
| `src/components/navigation/Navbar.tsx` | Top bar + `user`/`reviewer` toggle + non-diagnostic banner | Working | **Preserve** |
| `src/components/consent/ConsentModal.tsx` | Onboarding disclaimer & protocol outline modal | Working (not persisted) | **Preserve** |
| `src/components/dashboard/ProgressDashboard.tsx` | User trend chart + Reviewer 3-way fusion table, noise sliders, telemetry table | Working | **Preserve** |
| `src/components/report/ScreeningReportGenerator.tsx` | Printable HTML screening summary (`window.print()`) | Working | **Preserve** |

---

## 2. Research, Deployment & Config Files

| File | Current Responsibility | Status | Phase 1 Disposition |
| :--- | :--- | :--- | :--- |
| `package.json` / `package-lock.json` | Dependencies & npm scripts (`dev`, `build`, `lint`, `preview`) | Missing `test` script | **Modify**: add `test` script (`node --test`) |
| `render.yaml` & `public/_redirects` | Render Static Site blueprint + SPA fallback | Working | **Preserve** |
| `tsconfig*.json`, `vite.config.ts`, `.oxlintrc.json` | Build, TypeScript, and lint config | Working | **Preserve** (`allowImportingTsExtensions: true` supports Node 24 TS tests) |
| `research/fusion_ablation_study.py` | Stage A summary, Stage B `N=500` corruption simulation, Stage C summary | Stage B simulates; A & C static prints | **Preserve** & integrate into upgraded `research/` suite |
| `research/models/voice_features_uci.py` | Prints UCI Oxford Voice reference stats (`simulate_uci_benchmark`) | Static print | **Preserve** & add real reproducible UCI-compatible CV script |
| `research/models/spiral_features.py` | Prints Kaggle Spiral reference stats (`simulate_spiral_benchmark`) | Static print | **Preserve** & add real reproducible kinematic CV script |
| `research/requirements.txt` | Lists numpy, scipy, scikit-learn, pandas, shap, matplotlib | Minimal | **Preserve** & update with FastAPI/Pytest/Pydantic/XGBoost/SQLAlchemy notes |

---

## 3. Extracted Feature Set Summary (21 Features + 4 Quality Metrics)

- **Tremor (`dsp/fft.ts`)**: `dominantFrequencyHz`, `dominantAmplitude`, `candidateBandPower4to7Hz`, `physioBandPower8to12Hz`, `totalPower`, `spectralPurity`.
- **Tapping (`dsp/kinematics.ts`)**: `cadenceTapsPerSec`, `interTapIntervalCv`, `amplitudeDecrementSlopePercent`, `meanSeparationPx`, `freezingHesitationsCount`, `totalTapsDetected`, `durationSeconds`.
- **Spiral (`dsp/kinematics.ts`)**: `radialErrorMeanPx`, `radialErrorRmsPx`, `pathLengthRatio`, `velocityVariability`, `highFreqPerturbationScore`, `drawingDurationSeconds`, `pointCount`, optional `logDimensionlessJerkLDLJ`.
- **Gait (`dsp/gaitMetrics.ts`)**: `cadenceStepsPerMin`, `strideTimeVariabilityPercent`, `bilateralStepSymmetryRatio`, `postureStoopAngleDeg`, `armSwingAsymmetryIndexPercent`, `leftArmSwingAmplitude`, `rightArmSwingAmplitude`, `landmarkVisibilityRatio`, `gaitCyclesDetected`, `analysisDurationSeconds`.
- **Voice (`dsp/yin.ts`)**: `f0MeanHz`, `f0StdDevHz`, `jitterLocalPercent`, `jitterRapPercent`, `shimmerLocalPercent`, `shimmerApq3Percent`, `hnrDb`, plus quality metrics `snrDb`, `clippingRatio`, `voicedFrameRatio`, `silenceRatio`, `recordingDurationSeconds`.
