# AI-Based Multimodal Parkinsonian Pattern Screening & Monitoring System

> **Research-oriented multimodal screening and longitudinal pattern monitoring for Parkinsonian motor and vocal features.**  
> **Phase 1 V2 Logic Infrastructure Ready:** Standardized digital biomarkers, central session engine, hardened fusion & reliability gating, personal baseline analytics, longitudinal trends, privacy/RBAC governance, PostgreSQL schema, and optional Python FastAPI research service.

![NeuroScreen System](https://img.shields.io/badge/System-NeuroScreen%20Research%20Platform-indigo?style=for-the-badge)
![MediaPipe Vision](https://img.shields.io/badge/Vision-MediaPipe%20Hands%20%26%20Pose-blue?style=for-the-badge)
![ML Modality Models](https://img.shields.io/badge/ML-Calibrated%20Scoring%20Models-purple?style=for-the-badge)
![Fusion Architecture](https://img.shields.io/badge/Fusion-Confidence--Aware%20Squared-emerald?style=for-the-badge)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/bhalakshvairagkar-sudo/Parkinson-s-Screening-and-Progress-Monitoring-System)

---

## 🔬 Central Research Question
> **"Does confidence-aware multimodal fusion improve the robustness of a low-cost Parkinsonian-pattern screening system when one or more input modalities are noisy or unreliable?"**

### Research Finding (Stage B Controlled Simulation):
*In controlled synthetic degradation experiments across $N=500$ subject profiles, squared-confidence fusion ($w_i \propto C_i^2$) produced lower simulated MAE than equal weighting under the tested corruption scenarios (e.g. ambient background noise, low video lighting, or partial landmark occlusion), down-weighting corrupted modalities by $75\%$ to $85\%$ compared to unweighted fusion.*

> **Methodological Note:** The multimodal fusion experiment is a controlled simulation/ablation study because publicly available clinical datasets do not provide paired measurements across all five modalities for the same subjects.

---

## ⚠️ Important Ethical & Positioning Notice
This application is strictly an **educational and research-oriented screening tool** designed to evaluate candidate computational movement and vocal features. It is **NOT** a medical diagnostic device and does **NOT** make clinical diagnoses of Parkinson's disease.

### Privacy Framing
*Raw webcam and microphone recordings are processed locally in the browser wherever technically feasible. The application minimizes collection of raw biometric media and stores only the derived features and session information required for the research dashboard. This architecture is designed to reduce privacy exposure but does not by itself establish regulatory compliance.*

---

## 🧠 3-Tier Scoring & ML Architecture

To address the limitations of handcrafted scoring formulas, the system provides a comparative 3-tier scoring framework:

```
[Raw Sensors: Webcam, Canvas, Mic]
                 │
                 ▼
[MediaPipe Vision & Web Audio DSP]
                 │
                 ▼
[Feature Extraction: 21 Features + Quality Indicators]
                 │
         ┌───────┴───────┐
         ▼               ▼
   [Model 0]         [Model 1]
  (Heuristic)       (Calibrated ML)
  Handcrafted       Statistical
  Penalty Rules     Logistic/RF Models
         │               │
         └───────┬───────┘
                 ▼
          [Modality Scores S_i]
                 +
          [Confidence C_i]
                 │
                 ▼
           [Model 2]
    (Proposed Multimodal Fusion)
    Confidence-Aware Squared Weighting
                 │
                 ▼
   [Multimodal Pattern Score: 0 - 100]
```

1. **Model 0 — Heuristic Baseline**: Handcrafted clinical rule penalties (used as baseline comparator).
2. **Model 1 — Calibrated ML Modality Models**: Statistical ML models mapping extracted features to normalized $0 - 100$ probability scores using standardized population z-scores.
3. **Model 2 — Proposed Multimodal Fusion**: Calibrated ML modality scores fused via dynamic confidence-aware squared weighting ($w_i \propto C_i^2$).

---

## 🚀 5 Real Sensing & Analysis Modules

The system evaluates 5 behavioral tests using standard consumer hardware:

1. **Hand Tremor Detection** (`src/modules/tremor/HandTremorAnalyzer.tsx`):
   - **Real MediaPipe Hand Landmarker**: Tracks wrist (0) and fingertip coordinates in real-time.
   - Coordinate displacement trajectory $\rightarrow$ linear detrending $\rightarrow$ Welch/FFT spectral power decomposition in candidate 4–7 Hz tremor-related frequency band.
   - Peak frequency (Hz) and displacement amplitude calculation.
2. **Finger-Tapping Test** (`src/modules/tapping/FingerTappingAnalyzer.tsx`):
   - **Real MediaPipe Hand Landmarker**: Vision-based real-time tracking of Thumb Tip (landmark 4) and Index Tip (landmark 8).
   - Euclidean separation distance trajectory $d(t) = \|\mathbf{p}_8(t) - \mathbf{p}_4(t)\|_2$.
   - Automatic peak-valley detection: Cadence (taps/s), rhythm consistency ($CV$), and **Progressive Amplitude Decrement Slope** ($\Delta \text{Amp} / \text{cycle}$), measuring motor fatigue associated with bradykinetic movement patterns.
3. **Spiral Drawing Test** (`src/modules/spiral/SpiralDrawingAnalyzer.tsx`):
   - Archimedean spiral trajectory tracking ($r = a\theta$).
   - Mandatory features: radial error (mean & RMS), path length ratio, drawing velocity variability, high-frequency trajectory perturbation (micro-jitter).
   - Optional advanced feature: Log Dimensionless Jerk ($LDLJ$) with numerical protection.
4. **Gait Analysis** (`src/modules/gait/GaitAnalyzer.tsx`):
   - **Real MediaPipe Pose Landmarker**: Frame-by-frame anatomical pose tracking (hips, knees, ankles, shoulders, wrists).
   - **Primary research method**: Standardized walking video upload (2–4m distance, full body, 10–20s).
   - **Secondary method**: Live webcam pose estimation.
   - Measures cadence, bilateral step symmetry ratio, forward trunk stoop angle, and **Arm Swing Asymmetry Index ($AI$)**.
5. **Voice Analysis** (`src/modules/voice/VoiceAnalyzer.tsx`):
   - In-browser DSP implementation: YIN fundamental frequency ($F_0$) tracking, local Jitter %, Jitter RAP, local Shimmer %, Shimmer APQ3, and **True Autocorrelation-Based Harmonics-to-Noise Ratio (HNR in dB)**.
   - **Audio Quality Indicators**: SNR (dB), clipping ratio, voiced-frame ratio, and silence ratio to drive confidence gating under background noise.

---

## 📊 21 Extracted Features & Indicators

| Domain | Extracted Feature / Indicator | Reference Range | Clinical Context |
| :--- | :--- | :--- | :--- |
| **Tremor** | Candidate 4–7 Hz Band Power Ratio | < 0.20 | Candidate oscillatory tremor power |
| **Tremor** | Dominant Frequency | 4.0 – 6.5 Hz | Peak oscillation rate |
| **Tremor** | Dominant Amplitude | < 0.015 px | Extent of postural oscillation |
| **Tremor** | Spectral Purity Ratio | < 0.40 | Concentration of spectral power |
| **Tapping** | Amplitude Decrement Slope | > -2.0%/cycle | Progressive motor fatigue / bradykinesia |
| **Tapping** | Inter-Tap Interval CV | < 0.18 | Rhythm variability |
| **Tapping** | Cadence | > 3.5 taps/s | Repetitive movement speed |
| **Tapping** | Freezing / Hesitations Count | 0 | Motor block episodes |
| **Spiral** | RMS Radial Error | < 8.0 px | Deviation from Archimedean template |
| **Spiral** | High-Frequency Perturbation | < 1.5 | Trajectory micro-tremor jitter |
| **Spiral** | Velocity Variability | < 0.25 px/ms | Drawing speed irregularity |
| **Spiral** | Path Length Ratio | 1.0 – 1.15 | Over-drawing / path wandering |
| **Spiral** | Log Dimensionless Jerk (LDLJ) | < -10.0 | Movement smoothness (advanced) |
| **Gait** | Arm Swing Asymmetry Index ($AI$) | < 20.0% | Bilateral arm swing asymmetry |
| **Gait** | Forward Trunk Stoop Angle | < 12.0° | Sagittal postural tilt |
| **Gait** | Bilateral Step Symmetry | > 0.88 | Step duration & length equality |
| **Gait** | Cadence | 95 – 120 steps/m | Walking speed |
| **Voice** | Local Jitter % | < 1.04% | Pitch period perturbation |
| **Voice** | Local Shimmer % | < 3.81% | Amplitude perturbation |
| **Voice** | True Autocorrelation HNR | > 18.0 dB | Glottal harmonic purity vs noise |
| **Voice** | Pitch Instability ($F_0$ Std Dev) | < 6.0 Hz | Vocal stability |
| *Quality* | Audio SNR (dB) | > 15 dB | Acoustic sensor reliability gating |
| *Quality* | Audio Clipping Ratio | < 2% | Signal saturation check |
| *Quality* | Voiced Frame Ratio | > 60% | Sustained phonation verification |
| *Quality* | Landmark Visibility Ratio | > 80% | Computer vision frame completeness |

---

## 🎛️ Multimodal Fusion Engine (`src/engine/fusionEngine.ts`)

Executes 3 fusion strategies simultaneously for ablation comparison:
- **Baseline 1 (Equal Weighting)**: $S = \frac{1}{M}\sum S_i$
- **Baseline 2 (Linear Confidence)**: $S = \frac{\sum S_i C_i}{\sum C_i}$
- **Proposed (Confidence-Aware Squared Fusion)**: $w_i = \frac{w_i^{\text{base}} C_i^2}{\sum_k w_k^{\text{base}} C_k^2}$

### Scoring Bands:
- **Multimodal Pattern Score (0–100)**:
  - `LOWER Pattern Score` (0–35)
  - `INTERMEDIATE Pattern Score` (36–65)
  - `HIGHER Pattern Score` (66–100)

---

## 📈 Dual-View Dashboard & Screening Report
- **User View**: Friendly, non-diagnostic progress overview, past sessions trend chart, wellness suggestions, and disclaimer.
- **Research / Reviewer View**:
  - Model Architecture Selector (Trained ML Models vs Heuristic Baseline)
  - 3-Way Fusion Ablation table
  - Interactive Sensor Noise Sensitivity Simulator (enabling live empirical verification of the central research question)
  - 21-Feature raw telemetry table with algorithm versioning
  - Transparent Feature Contribution Analysis
- **Screening Report**: Printable / PDF-exportable *Multimodal Parkinsonian Pattern Screening Report*.

---

## 💻 Quick Start Guide

### 1. Web Application (React 19 + TypeScript + Vite)

```powershell
# Navigate to project directory
cd "parkinson's AI model"

# Install dependencies (if not already installed)
npm install

# Run the local development server
npm run dev

# Or build for production
npm run build
```

Then open your browser to: **`http://localhost:5173/`**

### 2. Python FastAPI Research Service (`python-service/`) & Research Suite (`research/`)

```powershell
# Optional FastAPI research API (frontend works offline without it)
cd python-service
uvicorn app.main:app --host 127.0.0.1 --port 8000

# Automated Python research & API test suite
python -m pytest python-service/tests -v

# Automated TypeScript DSP, fusion, session, baseline & governance tests
npm test

# Legacy research ablation & modality scripts
python research/fusion_ablation_study.py
python research/models/voice_features_uci.py
python research/models/spiral_features.py
```

### 3. V2 Architecture & Contract Docs (`docs/`)
- [`docs/CURRENT_ARCHITECTURE.md`](docs/CURRENT_ARCHITECTURE.md) — Baseline architectural audit & verified technical limitations
- [`docs/EXISTING_FEATURE_INVENTORY.md`](docs/EXISTING_FEATURE_INVENTORY.md) — Complete module and 21+4 biomarker inventory
- [`docs/V2_IMPLEMENTATION_PLAN.md`](docs/V2_IMPLEMENTATION_PLAN.md) — Logic-first Phase 1 roadmap
- [`docs/API_CONTRACTS.md`](docs/API_CONTRACTS.md) — Frontend TypeScript services & Python FastAPI contracts
- [`docs/DATA_DICTIONARY.md`](docs/DATA_DICTIONARY.md) — Standardized `DigitalBiomarker` contract & bounds
- [`docs/UI_INTEGRATION_GUIDE.md`](docs/UI_INTEGRATION_GUIDE.md) — Guide for connecting future Google Stitch UI components
- [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) — Verified automated test, lint, and build gates
- [`database/README.md`](database/README.md) — PostgreSQL schema (`001_initial_schema.sql`) & SQLAlchemy 2.x models (`database/models.py`)

---

## 🌐 Live Deployment on Render

This project is pre-configured for free static site deployment on **[Render](https://render.com/)**:

### Option 1: One-Click Deploy
Click the button below to automatically initialize the static site blueprint:

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/bhalakshvairagkar-sudo/Parkinson-s-Screening-and-Progress-Monitoring-System)

### Option 2: Manual Dashboard Setup
1. Log in to [dashboard.render.com](https://dashboard.render.com/).
2. Click **New +** > **Static Site**.
3. Connect your GitHub repository: `Parkinson-s-Screening-and-Progress-Monitoring-System`.
4. Configure settings:
   - **Name**: `parkinsons-screening-system`
   - **Branch**: `main`
   - **Build Command**: `npm install && npm run build`
   - **Publish Directory**: `dist`
5. Click **Create Static Site**.
6. Render will automatically issue a free SSL certificate (`https://*.onrender.com`), enabling full webcam and microphone browser permissions.

---

## 📄 License
This project is licensed under the MIT License for academic research and educational evaluation.
