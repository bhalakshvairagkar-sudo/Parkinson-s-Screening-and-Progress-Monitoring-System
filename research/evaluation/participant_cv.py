"""
Participant-Level Cross-Validation & Anti-Leakage Evaluation Engine
==================================================================
Enforces:
- StratifiedGroupKFold (or GroupKFold) split by participant ID so repeated recordings
  from one subject NEVER span train and test folds.
- Scaling/preprocessing placed strictly inside sklearn Pipeline (fit on train fold only).
- Comprehensive calibration, ROC-AUC, PR-AUC, sensitivity, specificity, Brier score,
  and bootstrap 95% confidence intervals.
"""

from __future__ import annotations

from typing import Any, Dict, Tuple
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
import xgboost as xgb


def build_estimator(model_type: str, seed: int = 42) -> Pipeline:
    if model_type == "logistic_regression":
        clf = LogisticRegression(random_state=seed, max_iter=1000)
    elif model_type == "random_forest":
        clf = RandomForestClassifier(n_estimators=120, max_depth=6, random_state=seed)
    elif model_type == "xgboost":
        clf = xgb.XGBClassifier(
            n_estimators=100,
            max_depth=4,
            learning_rate=0.08,
            subsample=0.9,
            random_state=seed,
            eval_metric="logloss",
        )
    else:
        raise ValueError(f"Unsupported model_type: {model_type}")

    return Pipeline([("scaler", StandardScaler()), ("clf", clf)])


def verify_participant_disjoint_splits(
    splits: list[Tuple[np.ndarray, np.ndarray]], groups: np.ndarray
) -> bool:
    """Explicit anti-leakage assertion ensuring no participant ID overlaps train & test."""
    for train_idx, test_idx in splits:
        train_groups = set(groups[train_idx].tolist())
        test_groups = set(groups[test_idx].tolist())
        if not train_groups.isdisjoint(test_groups):
            return False
    return True


def bootstrap_metric_ci(
    y_true: np.ndarray,
    y_score: np.ndarray,
    metric_fn,
    n_bootstrap: int = 200,
    seed: int = 42,
) -> Tuple[float, float]:
    rng = np.random.default_rng(seed)
    vals = []
    n = len(y_true)
    for _ in range(n_bootstrap):
        idx = rng.integers(0, n, size=n)
        if len(np.unique(y_true[idx])) < 2:
            continue
        vals.append(float(metric_fn(y_true[idx], y_score[idx])))
    if not vals:
        return (0.0, 0.0)
    return (round(float(np.percentile(vals, 2.5)), 4), round(float(np.percentile(vals, 97.5)), 4))


def evaluate_participant_grouped_cv(
    X: np.ndarray,
    y: np.ndarray,
    groups: np.ndarray,
    model_type: str = "random_forest",
    n_splits: int = 5,
    seed: int = 42,
) -> Dict[str, Any]:
    cv = StratifiedGroupKFold(n_splits=n_splits)
    splits = list(cv.split(X, y, groups))

    leakage_free = verify_participant_disjoint_splits(splits, groups)
    if not leakage_free:
        raise RuntimeError("Participant split leakage detected across CV folds.")

    oof_probs = np.zeros(len(y), dtype=float)
    oof_preds = np.zeros(len(y), dtype=int)
    fold_split_ids = []
    last_fitted_pipeline = None

    for fold_idx, (train_idx, test_idx) in enumerate(splits):
        pipe = build_estimator(model_type, seed=seed)
        pipe.fit(X[train_idx], y[train_idx])
        probs = pipe.predict_proba(X[test_idx])[:, 1]
        preds = (probs >= 0.5).astype(int)

        oof_probs[test_idx] = probs
        oof_preds[test_idx] = preds
        last_fitted_pipeline = pipe
        fold_split_ids.append(
            {
                "fold": fold_idx,
                "train_participants": int(len(np.unique(groups[train_idx]))),
                "test_participants": int(len(np.unique(groups[test_idx]))),
            }
        )

    tn, fp, fn, tp = confusion_matrix(y, oof_preds, labels=[0, 1]).ravel()
    sensitivity = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    specificity = tn / (tn + fp) if (tn + fp) > 0 else 0.0
    auc_ci_low, auc_ci_high = bootstrap_metric_ci(y, oof_probs, roc_auc_score, seed=seed)

    metrics = {
        "accuracy": round(float(accuracy_score(y, oof_preds)), 4),
        "precision": round(float(precision_score(y, oof_preds, zero_division=0)), 4),
        "recall": round(float(recall_score(y, oof_preds, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y, oof_preds, zero_division=0)), 4),
        "sensitivity": round(float(sensitivity), 4),
        "specificity": round(float(specificity), 4),
        "roc_auc": round(float(roc_auc_score(y, oof_probs)), 4),
        "pr_auc": round(float(average_precision_score(y, oof_probs)), 4),
        "brier_score": round(float(brier_score_loss(y, oof_probs)), 4),
        "roc_auc_ci95_low": auc_ci_low,
        "roc_auc_ci95_high": auc_ci_high,
        "cohort_recordings": int(len(y)),
        "cohort_participants": int(len(np.unique(groups))),
        "positive_prevalence": round(float(np.mean(y)), 4),
    }

    return {
        "metrics": metrics,
        "leakage_check_passed": leakage_free,
        "fold_split_ids": fold_split_ids,
        "fitted_pipeline": last_fitted_pipeline,
    }
