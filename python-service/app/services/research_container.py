"""
Research Service Runtime Container (Model Registry, Evaluation, Explanation, Optional Inference)
Connects FastAPI routes directly to `research/` anti-leakage pipelines.
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Dict, List
import numpy as np

# Ensure repository root is importable when running inside `python-service/`
REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from research.datasets.registry import generate_synthetic_participant_cohort
from research.evaluation.participant_cv import build_estimator
from research.explainability.shap_runner import compute_model_explanation
from research.experiments.runner import ExperimentStore, execute_reproducible_experiment


class ResearchServiceContainer:
    def __init__(self) -> None:
        self.store = ExperimentStore()
        self.models: Dict[str, Dict[str, Any]] = {}
        self._bootstrap_default_models()

    def _bootstrap_default_models(self) -> None:
        """Fit baseline research models strictly on synthetic participant cohorts."""
        X_v, y_v, _, voice_feats = generate_synthetic_participant_cohort(
            "synthetic_voice_repeated_v1", seed=42
        )
        xgb_pipe = build_estimator("xgboost", seed=42).fit(X_v, y_v)
        lr_pipe = build_estimator("logistic_regression", seed=42).fit(X_v, y_v)
        rf_pipe = build_estimator("random_forest", seed=42).fit(X_v, y_v)

        self.models = {
            "synthetic_voice_xgb_v2": {
                "model_id": "synthetic_voice_xgb_v2",
                "name": "XGBoost Vocal Pattern Model (Synthetic CV)",
                "modality": "voice",
                "version": "2.0.0-synth",
                "validation_status": "research_prototype",
                "supports_shap": True,
                "intended_use": "Research evaluation & native TreeSHAP explainability benchmarking.",
                "limitations": "Trained only on synthetic distribution; NOT validated for clinical diagnosis.",
                "pipeline": xgb_pipe,
                "feature_names": voice_feats,
                "feature_bounds": {
                    "jitter_local_pct": (0.0, 25.0),
                    "shimmer_local_pct": (0.0, 30.0),
                    "hnr_db": (0.0, 40.0),
                    "f0_std_hz": (0.0, 150.0),
                },
            },
            "synthetic_voice_lr_v2": {
                "model_id": "synthetic_voice_lr_v2",
                "name": "Logistic Regression Vocal Baseline (Synthetic CV)",
                "modality": "voice",
                "version": "2.0.0-synth",
                "validation_status": "research_prototype",
                "supports_shap": False,
                "intended_use": "Interpretable linear baseline comparator.",
                "limitations": "Linear boundary on synthetic distribution; NOT validated clinically.",
                "pipeline": lr_pipe,
                "feature_names": voice_feats,
                "feature_bounds": {
                    "jitter_local_pct": (0.0, 25.0),
                    "shimmer_local_pct": (0.0, 30.0),
                    "hnr_db": (0.0, 40.0),
                    "f0_std_hz": (0.0, 150.0),
                },
            },
            "synthetic_voice_rf_v2": {
                "model_id": "synthetic_voice_rf_v2",
                "name": "Random Forest Vocal Model (Synthetic CV)",
                "modality": "voice",
                "version": "2.0.0-synth",
                "validation_status": "research_prototype",
                "supports_shap": False,
                "intended_use": "Bagged tree baseline comparator.",
                "limitations": "Trained on synthetic distribution; per-case TreeSHAP disabled without external shap lib.",
                "pipeline": rf_pipe,
                "feature_names": voice_feats,
                "feature_bounds": {
                    "jitter_local_pct": (0.0, 25.0),
                    "shimmer_local_pct": (0.0, 30.0),
                    "hnr_db": (0.0, 40.0),
                    "f0_std_hz": (0.0, 150.0),
                },
            },
        }

    def list_models(self) -> List[Dict[str, Any]]:
        return [
            {
                "model_id": m["model_id"],
                "name": m["name"],
                "modality": m["modality"],
                "version": m["version"],
                "validation_status": m["validation_status"],
                "supports_shap": m["supports_shap"],
                "intended_use": m["intended_use"],
                "limitations": m["limitations"],
            }
            for m in self.models.values()
        ]

    def evaluate(
        self,
        dataset_id: str,
        model_type: str,
        split_strategy: str,
        seed: int,
        corruption_scenario: str | None = None,
    ) -> Dict[str, Any]:
        return execute_reproducible_experiment(
            store=self.store,
            dataset_id=dataset_id,
            model_type=model_type,
            split_strategy=split_strategy,
            seed=seed,
            corruption_scenario=corruption_scenario,
        )

    def get_run(self, run_id: str) -> Dict[str, Any] | None:
        return self.store.get_run(run_id)

    def explain(self, model_id: str, features: Dict[str, float]) -> Dict[str, Any]:
        meta = self.models.get(model_id)
        if not meta:
            raise KeyError(f"Unknown model_id '{model_id}'")

        feature_names: List[str] = meta["feature_names"]
        missing = [f for f in feature_names if f not in features]
        if missing:
            raise ValueError(f"Missing required features for {model_id}: {missing}")

        vec = np.array([float(features[f]) for f in feature_names], dtype=float)
        result = compute_model_explanation(
            fitted_pipeline=meta["pipeline"],
            feature_names=feature_names,
            sample_vector=vec,
            model_version=meta["version"],
        )
        result["model_id"] = model_id
        return result

    def infer(self, model_id: str, features: Dict[str, float]) -> Dict[str, Any]:
        meta = self.models.get(model_id)
        if not meta:
            raise KeyError(f"Unknown model_id '{model_id}'")

        feature_names: List[str] = meta["feature_names"]
        bounds: Dict[str, tuple[float, float]] = meta["feature_bounds"]

        missing = [f for f in feature_names if f not in features]
        if missing:
            return {
                "model_id": model_id,
                "model_version": meta["version"],
                "pattern_score": None,
                "raw_probability": None,
                "uncertainty": 1.0,
                "abstained": True,
                "reason_codes": [f"MISSING_FEATURE_{m.upper()}" for m in missing],
                "disclaimer": "Abstained due to missing required input features. Not a clinical diagnosis.",
            }

        ood_reasons = []
        for f in feature_names:
            lo, hi = bounds[f]
            val = float(features[f])
            if val < lo or val > hi:
                ood_reasons.append(f"OOD_FEATURE_{f.upper()}")

        if ood_reasons:
            return {
                "model_id": model_id,
                "model_version": meta["version"],
                "pattern_score": None,
                "raw_probability": None,
                "uncertainty": 1.0,
                "abstained": True,
                "reason_codes": ood_reasons,
                "disclaimer": "Abstained because inputs fell outside validated bounds. Not a clinical diagnosis.",
            }

        vec = np.array([[float(features[f]) for f in feature_names]], dtype=float)
        prob = float(meta["pipeline"].predict_proba(vec)[0, 1])
        # Entropy-like normalized margin uncertainty (closest to 0.5 => highest uncertainty)
        uncertainty = round(1.0 - abs(2.0 * prob - 1.0), 3)

        return {
            "model_id": model_id,
            "model_version": meta["version"],
            "pattern_score": round(prob * 100.0, 2),
            "raw_probability": round(prob, 4),
            "uncertainty": uncertainty,
            "abstained": False,
            "reason_codes": ["SYNTHETIC_PROTOTYPE_MODEL"],
            "disclaimer": "Research pattern score from prototype model only. Not a clinical diagnosis.",
        }


container = ResearchServiceContainer()
