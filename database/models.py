"""
SQLAlchemy 2.x Relational Models — PARKINSON'S INTELLIGENCE V2
Matches `database/migrations/001_initial_schema.sql`.
Supports PostgreSQL for optional server persistence while keeping browser localStorage functional.
"""

from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="active", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ParticipantProfile(Base):
    __tablename__ = "participant_profiles"

    participant_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    consented_context_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    baseline_min_sessions: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ConsentRecord(Base):
    __tablename__ = "consent_records"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    participant_id: Mapped[str] = mapped_column(
        ForeignKey("participant_profiles.participant_id", ondelete="CASCADE"), nullable=False
    )
    consent_version: Mapped[str] = mapped_column(String(32), nullable=False)
    purposes_json: Mapped[list] = mapped_column(JSON, nullable=False)
    scope: Mapped[str] = mapped_column(String(32), nullable=False)
    retain_raw_media: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class AssessmentSession(Base):
    __tablename__ = "assessment_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    participant_id: Mapped[str] = mapped_column(
        ForeignKey("participant_profiles.participant_id", ondelete="CASCADE"), nullable=False
    )
    consent_id: Mapped[Optional[str]] = mapped_column(ForeignKey("consent_records.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    app_version: Mapped[str] = mapped_column(String(32), nullable=False)
    algorithm_versions_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    context_metadata_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    provenance: Mapped[str] = mapped_column(String(32), nullable=False)
    failure_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class ModalityResult(Base):
    __tablename__ = "modality_results"
    __table_args__ = (
        UniqueConstraint("session_id", "modality", name="uq_session_modality"),
        UniqueConstraint("session_id", "submission_id", name="uq_session_submission"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(
        ForeignKey("assessment_sessions.id", ondelete="CASCADE"), nullable=False
    )
    modality: Mapped[str] = mapped_column(String(24), nullable=False)
    submission_id: Mapped[str] = mapped_column(String(128), nullable=False)
    score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    measurement_quality: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    quality_status: Mapped[str] = mapped_column(String(32), nullable=False)
    quality_flags_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    feature_vector_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    biomarkers_json: Mapped[list] = mapped_column(JSON, nullable=False)
    analyzer_version: Mapped[str] = mapped_column(String(32), nullable=False)
    provenance: Mapped[str] = mapped_column(String(32), nullable=False)
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class FusionResult(Base):
    __tablename__ = "fusion_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(
        ForeignKey("assessment_sessions.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    strategy: Mapped[str] = mapped_column(String(48), nullable=False)
    combined_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    modality_weights_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    included_modalities_json: Mapped[list] = mapped_column(JSON, nullable=False)
    excluded_modalities_json: Mapped[list] = mapped_column(JSON, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    uncertainty: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    abstained: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    explanation_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    fusion_version: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ModelArtifact(Base):
    __tablename__ = "model_artifacts"

    model_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    modality: Mapped[str] = mapped_column(String(32), nullable=False)
    algorithm: Mapped[str] = mapped_column(String(128), nullable=False)
    dataset_lineage: Mapped[str] = mapped_column(Text, nullable=False)
    training_config_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    validation_status: Mapped[str] = mapped_column(String(32), nullable=False)
    supports_shap: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    checksum: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ExperimentRun(Base):
    __tablename__ = "experiment_runs"

    run_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    dataset_id: Mapped[str] = mapped_column(String(64), nullable=False)
    dataset_version: Mapped[str] = mapped_column(String(32), nullable=False)
    split_strategy: Mapped[str] = mapped_column(String(64), nullable=False)
    split_ids_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    seed: Mapped[int] = mapped_column(Integer, nullable=False)
    code_commit: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    model_id: Mapped[Optional[str]] = mapped_column(ForeignKey("model_artifacts.model_id", ondelete="SET NULL"))
    config_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    metrics_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    artifact_refs_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ReviewerNote(Base):
    __tablename__ = "reviewer_notes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    session_id: Mapped[str] = mapped_column(
        ForeignKey("assessment_sessions.id", ondelete="CASCADE"), nullable=False
    )
    participant_id: Mapped[str] = mapped_column(
        ForeignKey("participant_profiles.participant_id", ondelete="CASCADE"), nullable=False
    )
    author_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    visibility: Mapped[str] = mapped_column(String(32), default="reviewer_only", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    actor_id: Mapped[str] = mapped_column(String(64), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(128), nullable=False)
    resource: Mapped[str] = mapped_column(String(128), nullable=False)
    outcome: Mapped[str] = mapped_column(String(16), nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
