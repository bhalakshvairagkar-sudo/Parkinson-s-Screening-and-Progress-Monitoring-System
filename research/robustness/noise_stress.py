"""
Controlled Sensor Noise & Missingness Robustness Simulator
Re-exports reproducible corruption stress tests cleanly separated from clinical data.
"""

from research.fusion.ablation import fuse_scores, run_corruption_ablation

__all__ = ["fuse_scores", "run_corruption_ablation"]
