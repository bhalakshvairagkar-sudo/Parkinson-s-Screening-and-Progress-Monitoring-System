# API & Service Contracts — PARKINSON'S INTELLIGENCE V2

All intelligence services are UI-independent and exposed through typed TypeScript service facades (`src/services/*`) and an optional Python FastAPI service (`python-service/`).

---

## 1. Frontend TypeScript Service Layer (`src/services/`)

Instantiate via `createIntelligencePlatform()` in `src/adapters/futureUI/hooks.ts`:

| Service | Primary Methods | Input / Output Contracts |
| :--- | :--- | :--- |
| **`SessionService`** | `startSession`, `submitModality`, `skipModality`, `resumeSession`, `finalizeSession`, `getSession`, `listSessions`, `compareSessions` | Enforces active `ConsentRecord`, RBAC, duplicate-submission idempotency, and returns `AssessmentSession` |
| **`BiomarkerService`** | `getCatalog`, `getSessionBiomarkers`, `getSessionQualityIndicators` | Returns `BiomarkerCatalogEntry[]`, validated `DigitalBiomarker[]`, and quality eligibility summaries |
| **`FusionService`** | `computeFusion`, `explainSession` | Preserves `equal`, `linear_confidence`, `squared_confidence`; returns `MultimodalFusionBundle` (with `insufficient_data` / `abstained`) and `ExplainabilityBundle` |
| **`BaselineService`** | `compareCurrentSession` | Compares non-simulated current biomarkers against participant's valid historical baseline (`median`, `iqr`, `mean`, `std`), returning `BaselineComparison[]` |
| **`LongitudinalService`** | `getTrends`, `getBiomarkerTrend`, `compareTwoSessions` | Aggregates sessions across `session | daily | weekly | monthly`, preserves missing values as `null` |
| **`ResearchService`** | `getDatasetRegistry`, `getLocalModelRegistry`, `checkPythonServiceHealth`, `listRemoteModels`, `runRemoteEvaluation`, `getRemoteRun` | Returns structured `ServiceResponse<T>` with graceful non-crashing degradation if offline |
| **`ReportService`** | `generateReportBundle` | Enforces RBAC + active consent before compiling `StructuredReportDocument` with non-diagnostic disclosure and missing-modality audit |
| **`GovernanceEngine`** | `grantConsent`, `revokeConsent`, `getActiveConsent`, `authorize`, `addReviewerNote`, `getReviewerNotesForParticipant`, `deleteParticipantRecords`, `getAuditLog` | Consent verification, RBAC permissions, deletion workflow, and immutable audit trail |

---

## 2. Optional Python FastAPI Research Service (`python-service/`)

Configured via `VITE_RESEARCH_API_URL` (default `http://127.0.0.1:8000`) in `src/api/config.ts`. Every response sets `X-Request-ID`.

### `GET /health`
```json
{
  "status": "ok",
  "service": "parkinsons-intelligence-research-service",
  "version": "2.0.0",
  "timestamp": "2026-12-06T12:30:00Z"
}
```

### `GET /models`
Returns registered prototype research models (`synthetic_voice_xgb_v2`, `synthetic_voice_lr_v2`, `synthetic_voice_rf_v2`) with `validation_status`, `supports_shap`, `intended_use`, and `limitations`.

### `POST /evaluate`
- **Request**: `{ "dataset_id": "synthetic_voice_repeated_v1", "model_type": "xgboost", "split_strategy": "participant_grouped_kfold", "seed": 42, "corruption_scenario": "voice_low_snr" }`
- **Response**: `RunMetricsResponse` containing `run_id`, `metrics` (`accuracy`, `precision`, `recall`, `f1_score`, `sensitivity`, `specificity`, `roc_auc`, `pr_auc`, `brier_score`, `roc_auc_ci95_low`, `roc_auc_ci95_high`, optional `ablation_*_mae`), `is_simulated: true`, `leakage_check_passed: true`, and `config_checksum`.

### `GET /runs/{runId}`
Retrieves the stored immutable run metadata and metrics for `runId`. Returns `404` `{ "detail": { "code": "RUN_NOT_FOUND", ... } }` if missing.

### `POST /explain`
- **Request**: `{ "model_id": "synthetic_voice_xgb_v2", "features": { "jitter_local_pct": 1.15, "shimmer_local_pct": 3.4, "hnr_db": 18.2, "f0_std_hz": 6.5 } }`
- **Response**: Model-linked contributions (`treeshap_xgboost_pred_contribs` when `supports_shap=true`, or `logistic_standardized_coefficients` / `gini_global_feature_importance_only` when TreeSHAP does not apply).

### `POST /infer`
- **Request**: `{ "model_id": "synthetic_voice_xgb_v2", "features": { ... } }`
- **Response**: `{ "pattern_score": number | null, "raw_probability": number | null, "uncertainty": number, "abstained": boolean, "reason_codes": string[], "disclaimer": string }`. Out-of-bounds or missing features return `abstained: true` with `pattern_score: null`.
