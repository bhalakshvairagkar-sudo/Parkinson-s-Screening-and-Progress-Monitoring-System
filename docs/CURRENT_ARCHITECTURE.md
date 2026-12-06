# Current Architecture Audit (Baseline v1.1)

> **Audit Date:** 2026-12-06  
> **Repository:** `bhalakshvairagkar-sudo/Parkinson-s-Screening-and-Progress-Monitoring-System`  
> **Baseline Commit:** `9297072` (`main`)

---

## 1. Executive Summary

The checked-out codebase is a **client-side React 19 + TypeScript + Vite web application** paired with three standalone **Python CLI simulation/ablation scripts** in `research/`. It runs live in the browser (`http://localhost:5173/`) and builds to static assets (`./dist`) configured for Render deployment (`render.yaml`, `public/_redirects`).

All UI views are driven by local React component state inside `src/App.tsx`, and all session persistence resides in browser `localStorage` (`neuroscreen_sessions_v1`). There is currently **no backend API**, **no database**, **no runtime schema validator**, and **no automated test suite**.

---

## 2. Technology Stack & Constraints

| Component | Version / Configuration | Notes / Constraints |
| :--- | :--- | :--- |
| **Runtime UI** | `react@19.2.8`, `react-dom@19.2.8` | State-only navigation (`AppTab = 'test_battery' | 'dashboard' | 'report'`) |
| **Language** | `typescript@~6.0.2` (`tsconfig.app.json`) | `strict` mode omitted; `noUnusedLocals: false`, `noUnusedParameters: false`, `allowImportingTsExtensions: true` |
| **Bundler & CSS** | `vite@^8.3.0`, `@tailwindcss/vite@^4.3.3`, `tailwindcss@^4.3.3` | Production bundle builds (`tsc -b && vite build`), single JS chunk is `533.51 kB` (>500 kB warning) |
| **Computer Vision** | `@mediapipe/tasks-vision@^1.0.1` | Loads WASM & `.task` models from external CDNs (`cdn.jsdelivr.net`, `storage.googleapis.com`) |
| **Icons / PDF / FX** | `lucide-react@^1.47.0`, `jspdf@^4.2.1`, `canvas-confetti@^1.9.4` | `jspdf` is listed in `package.json` but unused (`window.print()` used instead) |
| **Linter** | `oxlint@^1.81.0` | Baseline passes with `0` errors and `32` warnings |
| **Research Runtime** | Python `3.14.4` (`fastapi`, `scikit-learn`, `xgboost`, `numpy`, `scipy`, `pandas`, `SQLAlchemy`, `pytest` available in env) | `shap` package not installed in system Python (`xgboost` supports native TreeSHAP via `pred_contribs=True`) |

---

## 3. Baseline Component & Signal Flow

```
[App.tsx]
  ├── ConsentModal.tsx (local React state `hasConsented` — resets on reload)
  ├── Navbar.tsx (`test_battery` | `dashboard` | `report`, `user` | `reviewer`)
  ├── Test Battery (5 Analyzers)
  │     ├── HandTremorAnalyzer.tsx  ──> getHandLandmarker() + dsp/fft.ts + modalityMLModels.ts
  │     ├── FingerTappingAnalyzer.tsx ──> getHandLandmarker() + dsp/kinematics.ts + modalityMLModels.ts
  │     ├── SpiralDrawingAnalyzer.tsx ──> HTML5 Pointer Canvas + dsp/kinematics.ts + modalityMLModels.ts
  │     ├── GaitAnalyzer.tsx ──────────> getPoseLandmarker() + dsp/gaitMetrics.ts + modalityMLModels.ts
  │     └── VoiceAnalyzer.tsx ─────────> Web Audio API (volume ring only) + dsp/yin.ts + modalityMLModels.ts
  ├── Confidence Gating & Fusion (`src/engine/confidenceGating.ts`, `src/engine/fusionEngine.ts`)
  │     ├── Equal: S = mean(S_i)
  │     ├── Linear: S = sum(S_i * C_i) / sum(C_i)
  │     └── Squared: w_i = (base_i * C_i^2) / sum(base_k * C_k^2)
  ├── Explainability (`src/engine/xaiEngine.ts`) — Z-score linear attribution
  ├── Storage (`src/engine/storage.ts`) — `localStorage` (`neuroscreen_sessions_v1`)
  ├── ProgressDashboard.tsx (User trend bars, 3-way table, noise simulator, telemetry table)
  └── ScreeningReportGenerator.tsx (Printable HTML report)
```

---

## 4. Verified Gaps & Technical Limitations (Code Inspection vs README)

1. **Voice Capture Disconnection (`src/modules/voice/VoiceAnalyzer.tsx`)**:
   - `recordedChunksRef` is declared and cleared on start, **but never populated during mic recording**.
   - `handleFinishRecording()` always analyzes `generateSyntheticVoiceBuffer(...)` unless a benchmark buffer is explicitly passed. Real microphone audio DSP analysis is effectively bypassed.
2. **Silent Synthetic Fallbacks in Vision Modules**:
   - `HandTremorAnalyzer.tsx`: When `!handFound && !hasCamera`, silently injects a 5.2 Hz sine signal and passes hardcoded `frameRateFps: 29.5`, `grossMotionSpikes: 1`, and `handLandmarkConfidence` (`0.95`/`0.88`) instead of measured frame-rate and tracking-loss metrics.
   - `FingerTappingAnalyzer.tsx`: Passes hardcoded `landmarkTrackingConfidence` (`0.94`/`0.88`) and uses unscaled pixel thresholds (`< 28px`, `> 50px`).
   - `GaitAnalyzer.tsx`: Silently falls back to `generateCalibratedBenchmarkGait()` when `< 10` pose samples are collected instead of returning an insufficient-data / invalid quality status. Live webcam mode checks `video.currentTime >= duration` against an infinite stream.
3. **Unlabeled Pre-Seeded Longitudinal Data (`src/engine/storage.ts`)**:
   - When `localStorage` is empty, `loadAllSessionAssessments()` silently inserts 3 fabricated longitudinal sessions (`SUBJ-RESEARCH-104`) without marking their `provenance` as `simulated`/`demo`, and `App.tsx` renders `SES-003-CURRENT` as if real user tests were completed.
   - Consent status is an ephemeral boolean inside `App.tsx`, not a `ConsentRecord` persisted or enforced by session workflows.
4. **Fusion & Uncertainty Gaps (`src/engine/fusionEngine.ts`, `src/engine/confidenceGating.ts`)**:
   - `INVALID` modalities (e.g., severe noise/occlusion) are clamped to `confidence >= 0.02` or `0.05` and **still folded into `patternScore`** instead of being excluded.
   - No `NaN`/`Infinity`/bounds validation, no cross-modality disagreement metric, no statistical uncertainty band, and no `INSUFFICIENT_DATA` abstention state when too few valid modalities exist.
   - `xaiEngine.ts` computes heuristic z-score linear decomposition (with an unused `overallPatternScore` parameter) rather than model-linked attributions separated from SHAP.
5. **Research Suite & API Absence (`research/`)**:
   - Stage B of `research/fusion_ablation_study.py` executes a real Monte Carlo loop (`N=500` synthetic subjects), whereas Stage A benchmarks, Stage C SHAP rankings, `research/models/voice_features_uci.py`, and `research/models/spiral_features.py` currently print hardcoded reference dictionaries instead of loading datasets, running participant-level splits, and training real models.
   - No FastAPI service (`python-service/`), no database schema/migrations, no RBAC/audit trail, and no automated TypeScript or Python tests exist.
6. **Repository Hygiene**:
   - Unused template artifacts remain (`src/App.css`, `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`).
