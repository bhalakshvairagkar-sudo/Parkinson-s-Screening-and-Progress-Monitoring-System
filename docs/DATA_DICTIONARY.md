# Data Dictionary & Biomarker Catalog — PARKINSON'S INTELLIGENCE V2

> **Scientific Positioning Note:** Reference intervals listed in this catalog are project-defined research reference hypotheses or acoustic literature bounds used to normalize pattern scores. They are **not** clinical diagnostic cutoffs.

---

## 1. Core Standardized Contract: `DigitalBiomarker`

| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Canonical dotted identifier (e.g., `voice.hnr_db`) |
| `modality` | `'tremor' \| 'tapping' \| 'spiral' \| 'gait' \| 'voice'` | Assessment modality |
| `name` | `string` | Human-readable biomarker label |
| `value` | `number \| null` | Finite extracted value, or `null` when missing |
| `unit` | `string` | Measurement unit (`Hz`, `ratio`, `%/cycle`, `px`, `dB`, `%`, `deg`, etc.) |
| `qualityScore` | `number \| null` | Objective signal capture quality score `[0, 1]` |
| `confidence` | `number \| null` | Heuristic or calibrated predictor confidence `[0, 1]` |
| `status` | `'valid' \| 'low_quality' \| 'missing' \| 'not_applicable'` | Explicit measurement validity flag |
| `timestamp` | `string` | ISO-8601 capture timestamp |
| `algorithmVersion` | `string` | Analyzer / feature pipeline semantic version |
| `provenance` | `'measured' \| 'derived' \| 'simulated'` | Origin of the numeric value |
| `explanation` | `string?` | Concise computational definition |

---

## 2. The 21 Motor/Vocal Biomarkers + 4 Signal Quality Indicators

| ID | Modality | Unit | Kind | Plausible Bounds | Source File |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `tremor.candidate_band_power_4_7hz` | `tremor` | `ratio` | Motor | `0 .. 1` | `src/engine/dsp/fft.ts` |
| `tremor.dominant_frequency_hz` | `tremor` | `Hz` | Motor | `0 .. 20` | `src/engine/dsp/fft.ts` |
| `tremor.dominant_amplitude` | `tremor` | `norm_px` | Motor | `0 .. 0.5` | `src/engine/dsp/fft.ts` |
| `tremor.spectral_purity` | `tremor` | `ratio` | Motor | `0 .. 1` | `src/engine/dsp/fft.ts` |
| `tapping.amplitude_decrement_slope` | `tapping` | `%/cycle` | Motor | `-40 .. 40` | `src/engine/dsp/kinematics.ts` |
| `tapping.inter_tap_interval_cv` | `tapping` | `CV` | Motor | `0 .. 3` | `src/engine/dsp/kinematics.ts` |
| `tapping.cadence_taps_per_sec` | `tapping` | `taps/s` | Motor | `0 .. 15` | `src/engine/dsp/kinematics.ts` |
| `tapping.freezing_hesitations_count` | `tapping` | `count` | Motor | `0 .. 50` | `src/engine/dsp/kinematics.ts` |
| `spiral.radial_error_rms_px` | `spiral` | `px` | Motor | `0 .. 250` | `src/engine/dsp/kinematics.ts` |
| `spiral.high_freq_perturbation` | `spiral` | `px_dev` | Motor | `0 .. 50` | `src/engine/dsp/kinematics.ts` |
| `spiral.velocity_variability` | `spiral` | `px/ms` | Motor | `0 .. 10` | `src/engine/dsp/kinematics.ts` |
| `spiral.path_length_ratio` | `spiral` | `ratio` | Motor | `0 .. 10` | `src/engine/dsp/kinematics.ts` |
| `spiral.log_dimensionless_jerk` | `spiral` | `log_index` | Motor | `-40 .. 5` | `src/engine/dsp/kinematics.ts` |
| `gait.arm_swing_asymmetry_percent` | `gait` | `%` | Motor | `0 .. 100` | `src/engine/dsp/gaitMetrics.ts` |
| `gait.posture_stoop_angle_deg` | `gait` | `deg` | Motor | `0 .. 90` | `src/engine/dsp/gaitMetrics.ts` |
| `gait.bilateral_step_symmetry` | `gait` | `ratio` | Motor | `0 .. 1` | `src/engine/dsp/gaitMetrics.ts` |
| `gait.cadence_steps_per_min` | `gait` | `steps/min` | Motor | `0 .. 240` | `src/engine/dsp/gaitMetrics.ts` |
| `gait.landmark_visibility_ratio` | `gait` | `ratio` | Quality | `0 .. 1` | `src/engine/dsp/gaitMetrics.ts` |
| `voice.jitter_local_percent` | `voice` | `%` | Vocal | `0 .. 25` | `src/engine/dsp/yin.ts` |
| `voice.shimmer_local_percent` | `voice` | `%` | Vocal | `0 .. 30` | `src/engine/dsp/yin.ts` |
| `voice.hnr_db` | `voice` | `dB` | Vocal | `0 .. 40` | `src/engine/dsp/yin.ts` |
| `voice.f0_std_dev_hz` | `voice` | `Hz` | Vocal | `0 .. 150` | `src/engine/dsp/yin.ts` |
| `voice.snr_db` | `voice` | `dB` | Quality | `-20 .. 80` | `src/engine/dsp/yin.ts` |
| `voice.clipping_ratio` | `voice` | `ratio` | Quality | `0 .. 1` | `src/engine/dsp/yin.ts` |
| `voice.voiced_frame_ratio` | `voice` | `ratio` | Quality | `0 .. 1` | `src/engine/dsp/yin.ts` |
