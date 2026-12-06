"""Pydantic v2 Request & Response Schemas for FastAPI Research Service."""

from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator
import math


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    timestamp: str


class ModelMetadata(BaseModel):
    model_id: str
    name: str
    modality: str
    version: str
    validation_status: str
    supports_shap: bool
    intended_use: str
    limitations: str


class ModelsListResponse(BaseModel):
    models: List[ModelMetadata]


class EvaluateRequest(BaseModel):
    dataset_id: str = Field(default="synthetic_voice_repeated_v1")
    model_type: Literal["random_forest", "logistic_regression", "xgboost"] = "xgboost"
    split_strategy: Literal["participant_grouped_kfold", "nested_participant_cv"] = (
        "participant_grouped_kfold"
    )
    seed: int = Field(default=42, ge=0, le=999999)
    corruption_scenario: Optional[str] = None


class RunMetricsResponse(BaseModel):
    run_id: str
    status: Literal["completed", "failed"]
    dataset_id: str
    dataset_version: str
    model_type: str
    model_version: str
    split_strategy: str
    split_ids: List[Dict[str, int]]
    seed: int
    corruption_scenario: Optional[str] = None
    metrics: Dict[str, Optional[float]]
    is_simulated: bool
    leakage_check_passed: bool
    config_checksum: str
    created_at: str


class ExplainRequest(BaseModel):
    model_id: str = Field(default="synthetic_voice_xgb_v2")
    features: Dict[str, float]

    @field_validator("features")
    @classmethod
    def check_finite_features(cls, v: Dict[str, float]) -> Dict[str, float]:
        if not v:
            raise ValueError("features dictionary cannot be empty.")
        for k, val in v.items():
            if not isinstance(val, (int, float)) or not math.isfinite(float(val)):
                raise ValueError(f"Non-finite feature value for '{k}'.")
        return v


class ExplainResponse(BaseModel):
    model_id: str
    model_version: str
    method: str
    supports_shap: bool
    base_value_logit: Optional[float]
    feature_contributions: Dict[str, float]
    caveat: str


class InferRequest(BaseModel):
    model_id: str = Field(default="synthetic_voice_xgb_v2")
    features: Dict[str, float]

    @field_validator("features")
    @classmethod
    def check_finite_features(cls, v: Dict[str, float]) -> Dict[str, float]:
        if not v:
            raise ValueError("features dictionary cannot be empty.")
        for k, val in v.items():
            if not isinstance(val, (int, float)) or not math.isfinite(float(val)):
                raise ValueError(f"Non-finite feature value for '{k}'.")
        return v


class InferResponse(BaseModel):
    model_id: str
    model_version: str
    pattern_score: Optional[float]
    raw_probability: Optional[float]
    uncertainty: float
    abstained: bool
    reason_codes: List[str]
    disclaimer: str
