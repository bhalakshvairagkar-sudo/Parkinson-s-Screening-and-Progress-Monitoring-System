# PARKINSON'S INTELLIGENCE V2 — Logic-First Implementation Plan

> **Scope:** Phase 1 Logic Infrastructure Only (No UI redesign, no new visual themes, no page rewrites).  
> **Strategy:** Keep all existing React components and routes working while building a cleanly decoupled intelligence, biomarker, session, fusion, baseline, monitoring, governance, Python FastAPI research service, database schema, and automated test layer.

---

## 1. Preserved Existing Modules (Backward-Compatible)

- `src/App.tsx`, `src/components/navigation/Navbar.tsx`, `src/components/consent/ConsentModal.tsx`, `src/components/dashboard/ProgressDashboard.tsx`, `src/components/report/ScreeningReportGenerator.tsx` — layouts and visual appearance remain untouched.
- `src/engine/mediapipe/visionService.ts` — preserved singleton WASM landmarker loader.
- `src/engine/models/modalityMLModels.ts`, `src/engine/confidenceGating.ts`, `src/engine/fusionEngine.ts`, `src/engine/xaiEngine.ts`, `src/engine/storage.ts` — public API signatures preserved; hardened internally or via V2 `src/core/` delegation.
- `render.yaml`, `public/_redirects`, `vite.config.ts` — static deployment on Render preserved.

---

## 2. Targeted Fixes in Existing Sensing Engines (Part 2)

1. **`src/engine/dsp/*` (`fft.ts`, `kinematics.ts`, `gaitMetrics.ts`, `yin.ts`)**:
   - Preserve exact mathematical algorithms; add explicit validation guards (`NaN`/`Infinity` rejection, minimum valid sample checks) and real quality metrics (captured FPS, tracked-landmark ratio, distance normalization, clipping/silence detection).
2. **`src/modules/voice/VoiceAnalyzer.tsx` (capture fix without UI redesign)**:
   - Record real microphone PCM frames via Web Audio `AudioContext` + time-domain sampling during `phase === 'recording'`; stop analyzing synthetic tone buffers when mic recording runs (keep explicit benchmark/noise-simulation buttons).
3. **`src/modules/tremor/HandTremorAnalyzer.tsx`, `FingerTappingAnalyzer.tsx`, `GaitAnalyzer.tsx`**:
   - Compute real measured FPS, real landmark visibility/presence ratio, and real sample counts rather than hardcoded constants (`29.5`, `0.95`, `0.94`).
   - Stop silently masking failed live captures (<10 gait frames or inactive camera during live test) as valid measured output—record accurate `INVALID`/`LOW_CONFIDENCE` flags while keeping explicit `Load Benchmark` triggers labeled `simulated`.

---

## 3. New Modular V2 Logic Layer (`src/`)

### A. Core Domain & Validation
- `src/core/types/index.ts` — Canonical V2 types: `Modality`, `MeasurementStatus`, `DigitalBiomarker`, `AssessmentSession`, `SessionStatus`, `ModalityCaptureResult`, `V2FusionResult`, `BaselineComparison`, `LongitudinalSeries`, `ExplanationBundle`, `ReliabilityAssessment`, `UserRole`, `ConsentRecord`, `ReviewerNote`, `AuditEvent`, `ModelArtifact`, `ExperimentRun`, `ApiError`.
- `src/core/validation/schemas.ts` — Zero-dependency runtime schema validators (`validateBiomarker`, `validateModalityResult`, `validateFusionInputs`, `validateSessionRecord`, `validateConsentRecord`, `assertFiniteRange`) returning structured `ValidationResult<T>`.
- `src/core/biomarkers/catalog.ts` & `src/core/biomarkers/builder.ts` — Standardized 21-biomarker + 4-quality-indicator factory mapping raw analyzer features to validated `DigitalBiomarker[]` with units, provenance (`measured | derived | simulated`), version metadata, and explicit missing/low-quality states.

### B. Intelligence Engines
- `src/core/reliability/reliabilityEngine.ts` — Separates **measurement quality** (`qualityScore`, quality flags), **model confidence** (`confidence`, explicitly heuristic vs calibrated label), and **statistical uncertainty** (missing modality count, model disagreement spread, out-of-range OOD bounds, abstention & reason codes).
- `src/core/fusion/fusionEngineV2.ts` — Preserves Equal, Linear Confidence, and Squared Confidence (`w_i = base_i * C_i^2 / sum`) while strictly validating inputs, excluding `INVALID`/`missing` modalities, renormalizing weights over eligible modalities, enforcing minimum evidence (`>= 2` valid modalities by default or explicit partial mode), computing disagreement/uncertainty, returning `INSUFFICIENT_DATA` cleanly instead of fabricating a score, and producing human-readable fusion explanations.
- `src/core/explainability/explainabilityEngine.ts` — Model-linked explanation bundle: modality weights, fusion strategy delta explanations, feature-level heuristic linear decomposition (explicitly typed as `heuristic_linear_zscore`, never fake SHAP), model disagreement notes, and abstention caveats.
- `src/core/sessions/sessionEngine.ts` — Pure session lifecycle state machine (`CREATED`, `IN_PROGRESS`, `PARTIALLY_COMPLETED`, `COMPLETED`, `FAILED`, `CANCELLED`), duplicate submission idempotency key guard, skip-with-reason tracking, retake replacement, and storage adapter persistence.
- `src/core/baseline/baselineEngine.ts` — Personal baseline builder using repeated valid real sessions (never mixing `[simulated]` demo runs), computing robust median, IQR, mean, SD, variability, baseline version, and `BaselineComparison` (`available`, `insufficient_history`, `low_quality`) without disease-progression claims.
- `src/core/longitudinal/longitudinalEngine.ts` — Daily/weekly/monthly aggregation, modality & biomarker time-series with missingness gaps, date-range filtering, session-to-session delta comparison, and quality history.
- `src/core/governance/privacyAndAuth.ts` — RBAC permission matrix (`patient`, `researcher`, `clinician`, `admin`), consent verification, data minimization checks (derived-features-only enforcement), audit event logger, retention policy & participant deletion/revocation workflow.

### C. Service Layer, API Client & Adapters
- `src/api/config.ts`, `src/api/client.ts`, `src/api/schemas/pythonService.ts`, `src/api/endpoints/researchApi.ts` — Centralized `VITE_API_BASE_URL` & `VITE_RESEARCH_API_URL`, request IDs, `AbortController` timeouts, safe GET retries, runtime validation, and graceful offline fallback.
- `src/services/` — `sessionService.ts`, `biomarkerService.ts`, `fusionService.ts`, `baselineService.ts`, `longitudinalService.ts`, `researchService.ts`, `reportService.ts`, `governanceService.ts`.
- `src/adapters/existingAnalyzers/analyzerAdapter.ts` — Adapts legacy `TestResult` objects seamlessly into V2 `DigitalBiomarker[]` + `AssessmentSession` inputs, plus bridges existing `src/engine/fusionEngine.ts` and `src/engine/storage.ts`.
- `src/adapters/futureUI/hooks.ts` — Clean UI-agnostic headless hooks/facade exports documented in `docs/UI_INTEGRATION_GUIDE.md`.

---

## 4. Python FastAPI Research Service (`python-service/`) & Research Suite (`research/`)

- `python-service/app/`:
  - `main.py`, `core/config.py`, `core/logging.py`, `schemas/research.py`
  - `api/routes.py` exposing `GET /health`, `GET /models`, `POST /evaluate`, `GET /runs/{runId}`, `POST /explain`, `POST /infer`
  - `services/model_registry.py`, `services/evaluation_service.py`, `services/inference_service.py`, `explainability/shap_service.py` (real `scikit-learn` / `xgboost` training with `GroupKFold` / `StratifiedGroupKFold` participant-level splits, in-fold scaling to block data leakage, Brier calibration, bootstrap CI, and model-linked TreeSHAP / coefficient contributions with honest unsupported-model handling).
- `research/` modular structure (`datasets/`, `experiments/`, `evaluation/`, `fusion/`, `robustness/`, `explainability/`) preserving `fusion_ablation_study.py`, `voice_features_uci.py`, and `spiral_features.py` while adding dataset registry metadata, reproducible JSON experiment artifacts, participant-level leakage checks, and missingness/corruption ablation tests.

---

## 5. Database Models & Migrations (`database/`)

- `database/schema.sql`, `database/migrations/001_initial_schema.sql`, `database/models.py` (SQLAlchemy 2.x models for `User`, `ParticipantProfile`, `ConsentRecord`, `AssessmentSession`, `ModalityResult`, `FusionResult`, `ModelArtifact`, `ExperimentRun`, `ReviewerNote`, `AuditEvent`), `database/README.md` with pseudonymous IDs, no raw biometric media retention by default, and deletion procedures.

---

## 6. Verification & Documentation

- **TypeScript Unit & Integration Tests (`tests/ts/`)**: Executed via `node --test` (`npm test`) covering DSP edge cases, biomarker validation, fusion invariants, `INSUFFICIENT_DATA`, session idempotency, personal baseline robust stats, longitudinal missingness, governance RBAC/consent, and offline API fallback.
- **Python Tests (`python-service/tests/`, `research/tests/`)**: Executed via `pytest` covering FastAPI endpoints, schema validation, participant-level split anti-leakage verification, calibration/Brier/bootstrap CI, and ablation reproducibility.
- **Documentation (`docs/`)**: `API_CONTRACTS.md`, `DATA_DICTIONARY.md`, `UI_INTEGRATION_GUIDE.md`, `TEST_REPORT.md`, updated `README.md`, `.env.example`, and `CHANGELOG.md`.
