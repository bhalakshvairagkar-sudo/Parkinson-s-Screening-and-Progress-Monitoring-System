# Database & Persistence Architecture

## Persistence Strategy

1. **Client-First Mode (Default on Static Render Deployment)**:
   - Derived biomarkers and screening sessions run in-browser and persist via `BrowserLocalStorageSessionStore` / `BrowserGovernanceStore`.
   - Raw webcam frames and microphone buffers remain ephemeral in memory during test execution and are discarded immediately after feature extraction.

2. **Server Persistence Mode (Optional PostgreSQL)**:
   - Intended for multi-session cohorts, clinician review notes, reproducible experiment tracking, and centralized audit compliance.
   - Configured via `DATABASE_URL` environment variable in backend/research services (never exposed to browser `VITE_*` variables).

## Privacy & Data Minimization Guarantees

- **Pseudonymous Identities**: `participant_profiles.participant_id` uses opaque IDs (`PT-...`); direct clinical PII is omitted.
- **No Default Raw Media Retention**: `consent_records.retain_raw_media` defaults to `FALSE`. Object storage should only be provisioned if a separate IRB/research protocol explicitly captures `consented_media_retention` with encryption at rest and expiry policies.
- **Deletion & Consent Revocation**: Deleting a `participant_profiles` row cascades across `consent_records`, `assessment_sessions`, `modality_results`, `fusion_results`, and `reviewer_notes`, while preserving minimal pseudonymous `audit_events` compliance entries.

## Running Migrations

```bash
psql "$DATABASE_URL" -f database/migrations/001_initial_schema.sql
```
