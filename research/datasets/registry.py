"""
Dataset Registry & Synthetic Benchmark Generator
==============================================
SCIENTIFIC GUARDRAIL:
Public datasets do NOT contain paired 5-modality recordings for the same human participants.
- Real single-modality datasets remain separate from 5-modality simulation cohorts.
- Synthetic cohorts generated here preserve repeated recordings per pseudonymous participant
  so participant-grouped splitting and anti-leakage checks are rigorously exercised.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple
import numpy as np


@dataclass(frozen=True)
class DatasetSpec:
    dataset_id: str
    name: str
    version: str
    modalities: Tuple[str, ...]
    is_synthetic: bool
    source: str
    license: str
    notes: str


DATASET_REGISTRY: Dict[str, DatasetSpec] = {
    "synthetic_voice_repeated_v1": DatasetSpec(
        dataset_id="synthetic_voice_repeated_v1",
        name="Synthetic Repeated-Recording Vocal Dysphonia Benchmark",
        version="2.0.0",
        modalities=("voice",),
        is_synthetic=True,
        source="Programmatic generator parameterized by literature acoustic distributions",
        license="MIT (Synthetic)",
        notes="EXPLICITLY SYNTHETIC: Includes 4 repeated recordings per participant to test GroupKFold anti-leakage.",
    ),
    "synthetic_multimodal_cohort_v1": DatasetSpec(
        dataset_id="synthetic_multimodal_cohort_v1",
        name="Synthetic 5-Modality Controlled Ablation Cohort",
        version="2.0.0",
        modalities=("tremor", "tapping", "spiral", "gait", "voice"),
        is_synthetic=True,
        source="Monte Carlo latent-factor simulation",
        license="MIT (Synthetic)",
        notes="EXPLICITLY SYNTHETIC: Controlled simulation because public cohorts lack paired 5-modality subjects.",
    ),
}


def generate_synthetic_participant_cohort(
    dataset_id: str,
    seed: int = 42,
    n_participants: int = 80,
    recordings_per_participant: int = 3,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, List[str]]:
    """
    Generates an explicitly synthetic dataset with repeated recordings per participant_id.
    Returns (X, y, participant_groups, feature_names).
    """
    if dataset_id not in DATASET_REGISTRY:
        raise ValueError(f"Unknown dataset_id: {dataset_id}")

    rng = np.random.default_rng(seed)

    if dataset_id == "synthetic_voice_repeated_v1":
        feature_names = ["jitter_local_pct", "shimmer_local_pct", "hnr_db", "f0_std_hz"]
    else:
        feature_names = [
            "tremor_band_power_ratio",
            "tapping_decrement_pct",
            "spiral_radial_rms_px",
            "gait_arm_swing_ai_pct",
            "voice_jitter_pct",
        ]

    rows = []
    labels = []
    groups = []

    for pid_idx in range(n_participants):
        pid = f"SYNTH-PT-{pid_idx:04d}"
        label = int(pid_idx % 2 == 1)  # Balanced synthetic cohort (0 = lower pattern, 1 = elevated pattern)

        # Participant-level latent motor/vocal offset (creates within-subject correlation)
        if dataset_id == "synthetic_voice_repeated_v1":
            subj_mean = np.array(
                [
                    1.15 if label else 0.55,   # jitter %
                    3.80 if label else 2.00,   # shimmer %
                    17.2 if label else 23.4,   # hnr dB
                    7.40 if label else 4.20,   # f0 std Hz
                ]
            )
            noise_scale = np.array([0.22, 0.70, 2.20, 1.40])
        else:
            subj_mean = np.array(
                [
                    0.34 if label else 0.11,   # tremor band ratio
                    -2.6 if label else -0.6,   # tapping decrement
                    9.40 if label else 4.80,   # spiral RMS
                    24.5 if label else 10.5,   # gait AI %
                    1.20 if label else 0.58,   # voice jitter %
                ]
            )
            noise_scale = np.array([0.09, 0.95, 2.10, 5.20, 0.28])

        subj_bias = rng.normal(0.0, 0.35 * noise_scale)

        for _ in range(recordings_per_participant):
            rec = subj_mean + subj_bias + rng.normal(0.0, noise_scale)
            rows.append(rec)
            labels.append(label)
            groups.append(pid)

    return np.asarray(rows, dtype=float), np.asarray(labels, dtype=int), np.asarray(groups), feature_names
