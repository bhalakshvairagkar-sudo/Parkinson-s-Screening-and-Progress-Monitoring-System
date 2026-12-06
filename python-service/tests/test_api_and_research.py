"""
Automated Tests for Python Research Pipeline & FastAPI Service
Covers:
- All 6 FastAPI endpoints (/health, /models, /evaluate, /runs/{runId}, /explain, /infer)
- Participant-grouped CV anti-leakage checks
- Reproducibility under identical seeds
- TreeSHAP vs unsupported model explainability guards
- Out-of-distribution / missing feature abstention
"""

import sys
from pathlib import Path
import numpy as np
from fastapi.testclient import TestClient
from sklearn.model_selection import StratifiedGroupKFold

REPO_ROOT = Path(__file__).resolve().parents[2]
PY_SERVICE_ROOT = Path(__file__).resolve().parents[1]
for p in (str(REPO_ROOT), str(PY_SERVICE_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.main import app
from research.datasets.registry import generate_synthetic_participant_cohort
from research.evaluation.participant_cv import (
    evaluate_participant_grouped_cv,
    verify_participant_disjoint_splits,
)
from research.fusion.ablation import fuse_scores, run_corruption_ablation

client = TestClient(app)


def test_health_and_models_endpoints():
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert "X-Request-ID" in health.headers

    models = client.get("/models")
    assert models.status_code == 200
    model_ids = {m["model_id"] for m in models.json()["models"]}
    assert "synthetic_voice_xgb_v2" in model_ids
    assert "synthetic_voice_lr_v2" in model_ids


def test_participant_level_split_prevents_leakage():
    X, y, groups, _ = generate_synthetic_participant_cohort(
        "synthetic_voice_repeated_v1", seed=123, n_participants=40, recordings_per_participant=4
    )
    cv = StratifiedGroupKFold(n_splits=5)
    splits = list(cv.split(X, y, groups))
    assert verify_participant_disjoint_splits(splits, groups) is True

    # Intentional leaky index split check must fail verification
    bad_splits = [(np.array([0, 1, 2]), np.array([3, 4]))]  # idx 0..3 share SYNTH-PT-0000
    assert verify_participant_disjoint_splits(bad_splits, groups) is False


def test_evaluation_reproducibility_and_run_lookup():
    payload = {
        "dataset_id": "synthetic_voice_repeated_v1",
        "model_type": "xgboost",
        "split_strategy": "participant_grouped_kfold",
        "seed": 77,
        "corruption_scenario": "voice_low_snr",
    }
    res1 = client.post("/evaluate", json=payload)
    res2 = client.post("/evaluate", json=payload)
    assert res1.status_code == 200
    assert res2.status_code == 200

    d1, d2 = res1.json(), res2.json()
    assert d1["is_simulated"] is True
    assert d1["leakage_check_passed"] is True
    assert d1["metrics"] == d2["metrics"]
    assert d1["config_checksum"] == d2["config_checksum"]
    assert "brier_score" in d1["metrics"]
    assert d1["metrics"]["ablation_squared_mae"] < d1["metrics"]["ablation_equal_mae"]

    fetched = client.get(f"/runs/{d1['run_id']}")
    assert fetched.status_code == 200
    assert fetched.json()["run_id"] == d1["run_id"]


def test_explain_treeshap_and_non_shap_distinction():
    sample_feats = {
        "jitter_local_pct": 1.15,
        "shimmer_local_pct": 3.4,
        "hnr_db": 18.2,
        "f0_std_hz": 6.5,
    }
    xgb_exp = client.post("/explain", json={"model_id": "synthetic_voice_xgb_v2", "features": sample_feats})
    assert xgb_exp.status_code == 200
    assert xgb_exp.json()["supports_shap"] is True
    assert xgb_exp.json()["method"] == "treeshap_xgboost_pred_contribs"
    assert set(xgb_exp.json()["feature_contributions"].keys()) == set(sample_feats.keys())

    lr_exp = client.post("/explain", json={"model_id": "synthetic_voice_lr_v2", "features": sample_feats})
    assert lr_exp.status_code == 200
    assert lr_exp.json()["supports_shap"] is False
    assert lr_exp.json()["method"] == "logistic_standardized_coefficients"


def test_infer_valid_and_ood_abstention():
    valid_req = {
        "model_id": "synthetic_voice_xgb_v2",
        "features": {
            "jitter_local_pct": 0.9,
            "shimmer_local_pct": 2.9,
            "hnr_db": 20.5,
            "f0_std_hz": 5.0,
        },
    }
    ok_res = client.post("/infer", json=valid_req)
    assert ok_res.status_code == 200
    assert ok_res.json()["abstained"] is False
    assert 0 <= ok_res.json()["pattern_score"] <= 100

    ood_req = {
        "model_id": "synthetic_voice_xgb_v2",
        "features": {
            "jitter_local_pct": 99.0,  # out of bounds [0, 25]
            "shimmer_local_pct": 2.9,
            "hnr_db": 20.5,
            "f0_std_hz": 5.0,
        },
    }
    abs_res = client.post("/infer", json=ood_req)
    assert abs_res.status_code == 200
    assert abs_res.json()["abstained"] is True
    assert abs_res.json()["pattern_score"] is None
    assert "OOD_FEATURE_JITTER_LOCAL_PCT" in abs_res.json()["reason_codes"]


def test_fusion_ablation_missing_and_invalid_exclusion():
    assert fuse_scores({"tremor": 50.0}, {"tremor": 0.9}, "squared_confidence") is None
    ablation = run_corruption_ablation(seed=42, n_subjects=100)
    assert len(ablation) == 5
    compound = next(a for a in ablation if a["scenario"] == "compound_corruption")
    assert compound["squared_mae"] < compound["equal_mae"]
