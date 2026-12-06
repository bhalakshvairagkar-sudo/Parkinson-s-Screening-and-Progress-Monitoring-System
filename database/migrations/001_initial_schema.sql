-- PARKINSON'S INTELLIGENCE V2 — Initial PostgreSQL Schema
-- Migration: 001_initial_schema.sql
-- Privacy by Design:
--   * Pseudonymous participant identifiers only (no names, SSNs, addresses)
--   * Derived feature vectors stored by default; raw audio/video NOT retained by default
--   * Explicit consent versioning, revocation, and audit logging

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('patient', 'researcher', 'clinician', 'admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS participant_profiles (
    participant_id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    consented_context_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    baseline_min_sessions INTEGER NOT NULL DEFAULT 2,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS consent_records (
    id TEXT PRIMARY KEY,
    participant_id TEXT NOT NULL REFERENCES participant_profiles(participant_id) ON DELETE CASCADE,
    consent_version TEXT NOT NULL,
    purposes_json JSONB NOT NULL,
    scope TEXT NOT NULL CHECK (scope IN ('local_only', 'research_derived', 'clinician_shared')),
    retain_raw_media BOOLEAN NOT NULL DEFAULT FALSE,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_consent_participant_active
    ON consent_records (participant_id, revoked_at);

CREATE TABLE IF NOT EXISTS assessment_sessions (
    id TEXT PRIMARY KEY,
    participant_id TEXT NOT NULL REFERENCES participant_profiles(participant_id) ON DELETE CASCADE,
    consent_id TEXT REFERENCES consent_records(id) ON DELETE SET NULL,
    status TEXT NOT NULL CHECK (status IN ('CREATED', 'IN_PROGRESS', 'PARTIALLY_COMPLETED', 'COMPLETED', 'FAILED', 'CANCELLED')),
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ NULL,
    app_version TEXT NOT NULL,
    algorithm_versions_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    context_metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    provenance TEXT NOT NULL CHECK (provenance IN ('measured', 'derived', 'simulated')),
    failure_reason TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_participant_started
    ON assessment_sessions (participant_id, started_at DESC);

CREATE TABLE IF NOT EXISTS modality_results (
    id BIGSERIAL PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    modality TEXT NOT NULL CHECK (modality IN ('tremor', 'tapping', 'spiral', 'gait', 'voice')),
    submission_id TEXT NOT NULL,
    score DOUBLE PRECISION,
    confidence DOUBLE PRECISION,
    measurement_quality DOUBLE PRECISION,
    quality_status TEXT NOT NULL,
    quality_flags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    feature_vector_json JSONB NOT NULL,
    biomarkers_json JSONB NOT NULL,
    analyzer_version TEXT NOT NULL,
    provenance TEXT NOT NULL CHECK (provenance IN ('measured', 'derived', 'simulated')),
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (session_id, modality),
    UNIQUE (session_id, submission_id)
);

CREATE TABLE IF NOT EXISTS fusion_results (
    id BIGSERIAL PRIMARY KEY,
    session_id TEXT UNIQUE NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    strategy TEXT NOT NULL,
    combined_score DOUBLE PRECISION NULL,
    modality_weights_json JSONB NOT NULL,
    included_modalities_json JSONB NOT NULL,
    excluded_modalities_json JSONB NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('complete', 'partial', 'insufficient_data')),
    uncertainty DOUBLE PRECISION NULL,
    abstained BOOLEAN NOT NULL DEFAULT FALSE,
    explanation_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    fusion_version TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS model_artifacts (
    model_id TEXT PRIMARY KEY,
    version TEXT NOT NULL,
    modality TEXT NOT NULL,
    algorithm TEXT NOT NULL,
    dataset_lineage TEXT NOT NULL,
    training_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    validation_status TEXT NOT NULL,
    supports_shap BOOLEAN NOT NULL DEFAULT FALSE,
    checksum TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS experiment_runs (
    run_id TEXT PRIMARY KEY,
    dataset_id TEXT NOT NULL,
    dataset_version TEXT NOT NULL,
    split_strategy TEXT NOT NULL,
    split_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    seed INTEGER NOT NULL,
    code_commit TEXT NULL,
    model_id TEXT REFERENCES model_artifacts(model_id) ON DELETE SET NULL,
    config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
    artifact_refs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviewer_notes (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    participant_id TEXT NOT NULL REFERENCES participant_profiles(participant_id) ON DELETE CASCADE,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'reviewer_only' CHECK (visibility IN ('reviewer_only', 'shared_with_participant')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    actor_id TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    resource TEXT NOT NULL,
    outcome TEXT NOT NULL CHECK (outcome IN ('allowed', 'denied', 'error')),
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_occurred_at
    ON audit_events (occurred_at DESC);
