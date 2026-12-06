"""
Reproducible Experiment Runner & Run Ledger
Writes immutable experiment metadata (dataset version, seed, split IDs, metrics, simulated flag).
"""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
from typing import Any, Dict, Optional
import uuid

from research.datasets.registry import DATASET_REGISTRY, generate_synthetic_participant_cohort
from research.evaluation.participant_cv import evaluate_participant_grouped_cv
from research.fusion.ablation import run_corruption_ablation


class ExperimentStore:
    def __init__(self) -> None:
        self._runs: Dict[str, Dict[str, Any]] = {}
        self._fitted_models: Dict[str, Dict[str, Any]] = {}

    def save_run(self, run: Dict[str, Any], fitted_pipeline: Any = None, feature_names: Optional[list[str]] = None) -> None:
        self._runs[run["run_id"]] = run
        if fitted_pipeline is not None and feature_names is not None:
            self._fitted_models[run["run_id"]] = {
                "pipeline": fitted_pipeline,
                "feature_names": feature_names,
                "model_type": run["model_type"],
                "model_version": run["model_version"],
            }

    def get_run(self, run_id: str) -> Optional[Dict[str, Any]]:
        return self._runs.get(run_id)

    def get_model_for_run(self, run_id: str) -> Optional[Dict[str, Any]]:
        return self._fitted_models.get(run_id)


def execute_reproducible_experiment(
    store: ExperimentStore,
    dataset_id: str = "synthetic_voice_repeated_v1",
    model_type: str = "xgboost",
    split_strategy: str = "participant_grouped_kfold",
    seed: int = 42,
    corruption_scenario: Optional[str] = None,
) -> Dict[str, Any]:
    spec = DATASET_REGISTRY.get(dataset_id)
    if spec is None:
        raise ValueError(f"Unknown dataset_id '{dataset_id}'")

    X, y, groups, feature_names = generate_synthetic_participant_cohort(
        dataset_id=dataset_id,
        seed=seed,
    )

    eval_out = evaluate_participant_grouped_cv(
        X=X,
        y=y,
        groups=groups,
        model_type=model_type,
        n_splits=5,
        seed=seed,
    )

    metrics = dict(eval_out["metrics"])
    if corruption_scenario:
        ablation = run_corruption_ablation(seed=seed, n_subjects=200)
        matched = next((a for a in ablation if a["scenario"] == corruption_scenario), None)
        if matched:
            metrics["ablation_equal_mae"] = matched["equal_mae"]
            metrics["ablation_linear_mae"] = matched["linear_mae"]
            metrics["ablation_squared_mae"] = matched["squared_mae"]

    config_str = json.dumps(
        {
            "dataset_id": dataset_id,
            "dataset_version": spec.version,
            "model_type": model_type,
            "split_strategy": split_strategy,
            "seed": seed,
            "corruption_scenario": corruption_scenario,
        },
        sort_keys=True,
    )
    checksum = hashlib.sha256(config_str.encode("utf-8")).hexdigest()[:16]
    run_id = f"RUN-{uuid.uuid4().hex[:10].upper()}"
    model_version = f"py-{model_type}-v2.0-{checksum[:6]}"

    run_record = {
        "run_id": run_id,
        "status": "completed",
        "dataset_id": dataset_id,
        "dataset_version": spec.version,
        "model_type": model_type,
        "model_version": model_version,
        "split_strategy": split_strategy,
        "split_ids": eval_out["fold_split_ids"],
        "seed": seed,
        "corruption_scenario": corruption_scenario,
        "metrics": metrics,
        "is_simulated": spec.is_synthetic,
        "leakage_check_passed": eval_out["leakage_check_passed"],
        "config_checksum": checksum,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    store.save_run(run_record, fitted_pipeline=eval_out["fitted_pipeline"], feature_names=feature_names)
    return run_record
