"""
Model-Linked Explainability Runner (TreeSHAP / Linear Coefficients)
====================================================================
Scientific Guardrail:
- Computes explanations strictly from the actual fitted model object passed in.
- Uses native XGBoost TreeSHAP (`pred_contribs=True`) for XGBoost models and exact
  scaled linear coefficients for Logistic Regression.
- Explicitly sets `supports_shap=False` when SHAP/TreeSHAP does not apply, never
  fabricating SHAP values.
"""

from __future__ import annotations

from typing import Any, Dict, List
import numpy as np
import xgboost as xgb


def compute_model_explanation(
    fitted_pipeline: Any,
    feature_names: List[str],
    sample_vector: np.ndarray,
    model_version: str,
) -> Dict[str, Any]:
    scaler = fitted_pipeline.named_steps["scaler"]
    clf = fitted_pipeline.named_steps["clf"]
    scaled_x = scaler.transform(sample_vector.reshape(1, -1))

    if isinstance(clf, xgb.XGBClassifier):
        booster = clf.get_booster()
        dmat = xgb.DMatrix(scaled_x, feature_names=feature_names)
        # Native exact TreeSHAP contributions (shape: [1, n_features + 1]; last element = expected value)
        contribs = booster.predict(dmat, pred_contribs=True)[0]
        base_value = float(contribs[-1])
        feature_contribs = {
            name: round(float(contribs[idx]), 5) for idx, name in enumerate(feature_names)
        }
        return {
            "method": "treeshap_xgboost_pred_contribs",
            "supports_shap": True,
            "model_version": model_version,
            "base_value_logit": round(base_value, 5),
            "feature_contributions": feature_contribs,
            "caveat": "Exact TreeSHAP log-odds contributions computed on fitted XGBoost booster.",
        }

    if hasattr(clf, "coef_"):
        coefs = clf.coef_[0]
        contribs = scaled_x[0] * coefs
        return {
            "method": "logistic_standardized_coefficients",
            "supports_shap": False,
            "model_version": model_version,
            "base_value_logit": round(float(clf.intercept_[0]), 5),
            "feature_contributions": {
                name: round(float(contribs[idx]), 5) for idx, name in enumerate(feature_names)
            },
            "caveat": "Linear log-odds contributions on standardized features; not TreeSHAP.",
        }

    if hasattr(clf, "feature_importances_"):
        importances = clf.feature_importances_
        return {
            "method": "gini_global_feature_importance_only",
            "supports_shap": False,
            "model_version": model_version,
            "base_value_logit": None,
            "feature_contributions": {
                name: round(float(importances[idx]), 5) for idx, name in enumerate(feature_names)
            },
            "caveat": "Per-case SHAP unavailable without external shap package for RandomForest; returning global Gini importance.",
        }

    return {
        "method": "unsupported",
        "supports_shap": False,
        "model_version": model_version,
        "base_value_logit": None,
        "feature_contributions": {},
        "caveat": "Model architecture does not support local feature attribution.",
    }
