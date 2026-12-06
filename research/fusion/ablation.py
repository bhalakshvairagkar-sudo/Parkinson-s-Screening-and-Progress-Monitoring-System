"""
Reproducible Fusion Robustness & Corruption Stress-Test Module
Supports missing-modality and sensor corruption ablation across Equal, Linear, and Squared Confidence.
"""

from __future__ import annotations

import random
from typing import Dict, List

MODALITIES = ("tremor", "tapping", "spiral", "gait", "voice")
BASE_WEIGHTS = {"tremor": 0.22, "tapping": 0.24, "spiral": 0.18, "gait": 0.20, "voice": 0.16}


def fuse_scores(
    scores: Dict[str, float | None],
    confidences: Dict[str, float],
    strategy: str,
) -> float | None:
    eligible = [m for m in MODALITIES if scores.get(m) is not None and confidences.get(m, 0.0) >= 0.2]
    if len(eligible) < 2:
        return None

    if strategy == "equal":
        return sum(float(scores[m]) for m in eligible) / len(eligible)

    if strategy == "linear_confidence":
        num = sum(float(scores[m]) * max(0.05, confidences[m]) for m in eligible)
        den = sum(max(0.05, confidences[m]) for m in eligible)
        return num / den if den > 0 else None

    if strategy == "squared_confidence":
        num = sum(float(scores[m]) * BASE_WEIGHTS[m] * (max(0.02, confidences[m]) ** 2) for m in eligible)
        den = sum(BASE_WEIGHTS[m] * (max(0.02, confidences[m]) ** 2) for m in eligible)
        return num / den if den > 0 else None

    raise ValueError(f"Unknown fusion strategy: {strategy}")


def run_corruption_ablation(seed: int = 42, n_subjects: int = 300) -> List[Dict[str, object]]:
    rng = random.Random(seed)
    scenarios = ("clean", "voice_low_snr", "hand_occlusion", "missing_gait", "compound_corruption")
    results: List[Dict[str, object]] = []

    for sc in scenarios:
        mae = {"equal": 0.0, "linear_confidence": 0.0, "squared_confidence": 0.0}
        counts = {"equal": 0, "linear_confidence": 0, "squared_confidence": 0}

        for _ in range(n_subjects):
            latent = rng.uniform(20.0, 70.0)
            sc_scores: Dict[str, float | None] = {
                m: max(0.0, min(100.0, latent + rng.gauss(0.0, 3.0))) for m in MODALITIES
            }
            sc_conf = {m: rng.uniform(0.85, 0.96) for m in MODALITIES}

            if sc == "voice_low_snr":
                sc_scores["voice"] = min(100.0, float(sc_scores["voice"]) + rng.uniform(30.0, 42.0))
                sc_conf["voice"] = rng.uniform(0.21, 0.29)
            elif sc == "hand_occlusion":
                sc_scores["tremor"] = min(100.0, float(sc_scores["tremor"]) + rng.uniform(28.0, 40.0))
                sc_conf["tremor"] = rng.uniform(0.21, 0.30)
            elif sc == "missing_gait":
                sc_scores["gait"] = None
                sc_conf["gait"] = 0.0
            elif sc == "compound_corruption":
                sc_scores["voice"] = min(100.0, float(sc_scores["voice"]) + rng.uniform(30.0, 40.0))
                sc_scores["tremor"] = min(100.0, float(sc_scores["tremor"]) + rng.uniform(28.0, 38.0))
                sc_conf["voice"] = rng.uniform(0.21, 0.28)
                sc_conf["tremor"] = rng.uniform(0.21, 0.30)

            for strat in ("equal", "linear_confidence", "squared_confidence"):
                pred = fuse_scores(sc_scores, sc_conf, strat)
                if pred is not None:
                    mae[strat] += abs(pred - latent)
                    counts[strat] += 1

        results.append(
            {
                "scenario": sc,
                "is_simulated": True,
                "n_subjects": n_subjects,
                "equal_mae": round(mae["equal"] / max(1, counts["equal"]), 3),
                "linear_mae": round(mae["linear_confidence"] / max(1, counts["linear_confidence"]), 3),
                "squared_mae": round(mae["squared_confidence"] / max(1, counts["squared_confidence"]), 3),
            }
        )

    return results
