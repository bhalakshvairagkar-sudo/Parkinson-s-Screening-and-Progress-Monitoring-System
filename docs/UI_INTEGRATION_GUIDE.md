# UI Integration Guide (Connecting Future Google Stitch UI to V2 Logic)

All Phase 1 intelligence infrastructure lives in UI-agnostic TypeScript modules (`src/core/`, `src/services/`, `src/api/`, `src/adapters/`) so your upcoming Google Stitch UI can connect directly without rewriting DSP, fusion, consent, baseline, or longitudinal logic.

---

## 1. Quick Integration Pattern

```ts
import { createIntelligencePlatform } from '../adapters/futureUI/hooks';

// Initialize once at app root or via React Context
const platform = createIntelligencePlatform();
```

---

## 2. Connecting Role Workspaces

### Patient / Participant Flows
1. **Informed Consent (`platform.governance`)**:
   - Call `platform.governance.grantConsent({ participantId, purposes: ['local_screening_assessment', 'longitudinal_feature_storage'], scope: 'local_only' })`.
   - Note: `platform.sessions.startSession(...)` **throws** if no active consent exists.
2. **Guided Session Flow (`platform.sessions`)**:
   - Start: `const session = platform.sessions.startSession({ participantId, consentId: consent.id })`
   - Capture: Mount existing preserved analyzers (`HandTremorAnalyzer`, `FingerTappingAnalyzer`, `SpiralDrawingAnalyzer`, `GaitAnalyzer`, `VoiceAnalyzer`). Inside their `onComplete(result)` callback, forward directly to `platform.sessions.submitModality(session.id, result)`.
   - Skip: `platform.sessions.skipModality(session.id, 'gait', 'Insufficient room lighting')`
   - Resume: `platform.sessions.resumeSession(session.id)` returns `{ session, remainingModalities, canResume }`.
   - Finalize: `const completed = platform.sessions.finalizeSession(session.id)` populates `completed.fusionResult` (`equal`, `linear_confidence`, `squared_confidence`, or `insufficient_data` / `abstained: true`).
3. **Personal Baseline & Trends (`platform.baseline`, `platform.longitudinal`)**:
   - Baseline: `platform.baseline.compareCurrentSession(completed, history)` returns `BaselineComparison[]` (`insufficient_history` until `>= 2` prior non-simulated valid sessions exist).
   - Charts: `platform.longitudinal.getTrends(history, { granularity: 'weekly', includeSimulated: false })` returns clean `LongitudinalDataPoint[]` with explicit `null` for missing modalities.

### Research Workbench (`platform.research` & `platform.fusion`)
- Datasets & local models: `platform.research.getDatasetRegistry()`, `platform.research.getLocalModelRegistry()`.
- Optional Python service calls (`platform.research.checkPythonServiceHealth()`, `runRemoteEvaluation(...)`) always return `{ ok, data, error }` and never throw on offline backend.
- Explainability: `platform.fusion.explainSession(session)` separates local `heuristic_linear_zscore` attributions from Python `treeshap_xgboost_pred_contribs`.

### Clinician / Reviewer & Admin Governance (`platform.governance`, `platform.reports`)
- Reviewer read/notes require `clinician_review_sharing` consent (`platform.governance.addReviewerNote(...)`). Revoking consent immediately denies access on subsequent reads.
- Printable/PDF export: `platform.reports.generateReportBundle({ session, historicalSessions, actorId, actorRole })` compiles authorized metadata, missing-modality disclosures, and non-diagnostic statements.
- Audit log & deletion: `platform.governance.getAuditLog('admin')`, `platform.governance.deleteParticipantRecords(...)`.
