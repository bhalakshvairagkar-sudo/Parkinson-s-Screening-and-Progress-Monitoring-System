<div align="center">
  <img src="public/logo.png" alt="Parkinson's Intelligence Logo" width="112" height="112" />
  <h1>Parkinson's Intelligence (V2)</h1>
  <p>
    <strong>Multimodal AI Screening, 3D Neural Explorer & Longitudinal Progress Monitoring System</strong>
  </p>
  <p>
    Offline-capable React 19 + TypeScript PWA combining on-device MediaPipe Vision, Web Audio DSP,
    confidence-aware multimodal fusion, Interactive Three.js 3D Brain visualization, and EN / हिन्दी / मराठी accessibility.
  </p>

  <p>
    <a href="https://bhalakshvairagkar-sudo.github.io/Parkinson-s-Screening-and-Progress-Monitoring-System/">
      <img src="https://img.shields.io/badge/Live%20PWA-GitHub%20Pages-0d9488?style=for-the-badge&logo=github" alt="Live GitHub Pages PWA" />
    </a>
    <img src="https://img.shields.io/badge/React-19.2-149eca?style=for-the-badge&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/3D-Three.js%20%2F%20R3F-0891b2?style=for-the-badge&logo=threedotjs" alt="Three.js & React Three Fiber" />
    <img src="https://img.shields.io/badge/Vision-MediaPipe%20Hands%20%26%20Pose-2563eb?style=for-the-badge" alt="MediaPipe" />
    <img src="https://img.shields.io/badge/Fusion-Confidence--Aware%20Squared-059669?style=for-the-badge" alt="Confidence-Aware Fusion" />
  </p>

  <p>
    <a href="https://bhalakshvairagkar-sudo.github.io/Parkinson-s-Screening-and-Progress-Monitoring-System/"><strong>Launch Live Web & Mobile PWA »</strong></a>
    ·
    <a href="#-quick-start"><strong>Quick Start</strong></a>
    ·
    <a href="#-architecture--docs"><strong>Architecture Docs</strong></a>
  </p>
</div>

---

> [!IMPORTANT]
> **Educational & Research Screening Disclaimer:**
> **Parkinson's Intelligence** is strictly an **educational and research-oriented screening tool** for evaluating candidate motor and vocal patterns. It is **not** a medical diagnostic device and does **not** provide clinical diagnoses of Parkinson's disease. Always consult a qualified neurologist or physician for medical evaluation.

---

## ✨ What's Included in V2

| Area | Key Capabilities |
| :--- | :--- |
| **🧠 3D Brain Visualization** | • **Home Screen Animated Brain** ([`HomeBrainPreview.tsx`](src/components/shared/HomeBrainPreview.tsx)): Silent, looping 3D WebM animation ([`home-brain-loop.webm`](public/media/home-brain-loop.webm)) with automatic lightweight WebP fallback ([`home-brain-fallback.webp`](public/media/home-brain-fallback.webp)) for mobile, low-power, or reduced-motion devices.<br>• **Assessment Interactive 3D Explorer** ([`InteractiveBrainExplorer.tsx`](src/components/assessment/InteractiveBrainExplorer.tsx)): Lazy-loaded **Three.js / React Three Fiber** scene using [`human-brain.glb`](public/models/human-brain.glb) with orbit rotation, zoom (`+`/`-`/pinch), clickable anatomical regions, toggleable 3D labels, neural pulse streaming, voice read-aloud, and direct links to matching checks. |
| **🚀 5 Multimodal Checks** | On-device **Hand Tremor**, **Finger Tapping**, **Archimedean Spiral Drawing**, **Gait Analysis**, and **Sustained Voice** — guided step-by-step with custom illustrated overlays (`public/guides/`). |
| **🌐 Accessibility & Languages** | Full **English (`en`)**, **हिन्दी (`hi`)**, and **मराठी (`mr`)** localization, offline **Voice Assistant & Voice Commands**, text size scaling (`Normal`, `Large`, `Extra Large`), dark/bright theme toggle, and keyboard/touch-friendly controls. |
| **📱 Fit-to-Screen PWA** | Viewport-adaptive layout across phones, tablets, laptops, and desktops (`no-scrollbar` rails, safe-area padding, compact landscape mode), installable to Android/iOS Home Screens via `public/manifest.webmanifest` and offline Service Worker (`public/sw.js`). |
| **📊 Dual-View Intelligence** | **User View** (score-band next-step guidance, trends, printable/PDF report via `jsPDF`) and **Research / Reviewer View** (Heuristic vs. ML comparison, 3-way fusion ablation, live sensor-noise simulator, and raw telemetry). |
| **🔒 Privacy & Local-First Design** | Raw webcam and microphone streams stay inside the browser; only derived biomarkers and session summaries are retained with informed consent gating, RBAC helpers, and optional FastAPI + PostgreSQL backend support. |

---

## 🔬 Central Research Question & Fusion Findings

> **"Does confidence-aware multimodal fusion improve the robustness of a low-cost Parkinsonian-pattern screening system when one or more input modalities are noisy or unreliable?"**

- **Controlled Simulation Result (Stage B, $N = 500$ synthetic profiles):** Squared-confidence weighting ($w_i \propto C_i^2$) achieved lower simulated MAE than equal weighting under degraded-sensor scenarios (background noise, poor lighting, or partial landmark occlusion), down-weighting corrupted modalities by **$75\%$–$85\%$**.
- **Uncertainty Gating:** Invalid, low-confidence, or non-finite modality readings are excluded from score aggregation; insufficient valid evidence triggers an explicit `insufficient_data` abstention instead of fabricating a score.
- **Methodological Note:** Fusion ablation relies on controlled synthetic degradation because no public dataset contains paired measurements across all five behavioral modalities for the same participants.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    S["Browser Sensors (Webcam, Touch/Mouse Canvas, Microphone)"] --> DSP["In-Browser DSP & MediaPipe (Hands, Pose, YIN Voice, Spiral Math)"]
    DSP --> FEAT["21 Digital Biomarkers + 4 Signal Quality Indicators"]
    FEAT --> M0["Model 0: Heuristic Baseline Rules"]
    FEAT --> M1["Model 1: Calibrated Statistical ML Modality Models"]
    M0 --> GATE["Quality & Confidence Gating (S_i, C_i)"]
    M1 --> GATE
    GATE --> FUS["Model 2: Confidence-Aware Squared Fusion (w_i ∝ C_i²)"]
    FUS --> OUT["Multimodal Pattern Score (0–100) + Longitudinal Trends + PDF Report"]
```

### Fusion Comparators (`src/engine/fusionEngine.ts`)
1. **Equal Weighting Baseline:** $S = \frac{1}{M}\sum S_i$
2. **Linear Confidence Weighting:** $S = \frac{\sum S_i C_i}{\sum C_i}$
3. **Proposed Confidence-Aware Squared Fusion:** $w_i = \frac{w_i^{\text{base}} C_i^2}{\sum_k w_k^{\text{base}} C_k^2}$

**Pattern Score Bands:** `Lower (0–35)` · `Intermediate (36–65)` · `Higher (66–100)`

---

## 🧠 5 Sensing Modalities & 21+4 Extracted Features

| Modality | Module Path | Key Method | Features & Quality Reference Targets |
| :--- | :--- | :--- | :--- |
| **Hand Tremor** | [`HandTremorAnalyzer.tsx`](src/modules/tremor/HandTremorAnalyzer.tsx) | MediaPipe Hand Landmarker + linear detrending + Welch/FFT spectral analysis | • 4–7 Hz Band Power Ratio (`< 0.20`)<br>• Dominant Frequency (`4.0–6.5 Hz`)<br>• Dominant Amplitude (`< 0.015 px`)<br>• Spectral Purity Ratio (`< 0.40`) |
| **Finger Tapping** | [`FingerTappingAnalyzer.tsx`](src/modules/tapping/FingerTappingAnalyzer.tsx) | Thumb (4) to Index (8) Euclidean trajectory $d(t) = \|\mathbf{p}_8(t)-\mathbf{p}_4(t)\|_2$ + peak-valley detector | • Amplitude Decrement Slope (`> -2.0%/cycle`)<br>• Inter-Tap Interval CV (`< 0.18`)<br>• Cadence (`> 3.5 taps/s`)<br>• Hesitation / Freezing Episodes (`0`) |
| **Spiral Drawing** | [`SpiralDrawingAnalyzer.tsx`](src/modules/spiral/SpiralDrawingAnalyzer.tsx) | Interactive Archimedean template ($r = a\theta$) geometry & jerk analysis | • RMS Radial Error (`< 8.0 px`)<br>• High-Frequency Micro-Jitter (`< 1.5`)<br>• Velocity Variability (`< 0.25 px/ms`)<br>• Path Length Ratio (`1.0–1.15`)<br>• Log Dimensionless Jerk LDLJ (`< -10.0`) |
| **Gait Analysis** | [`GaitAnalyzer.tsx`](src/modules/gait/GaitAnalyzer.tsx) | MediaPipe Pose Landmarker (video upload 2–4 m or live camera) | • Arm Swing Asymmetry Index (`< 20.0%`)<br>• Forward Trunk Stoop Angle (`< 12.0°`)<br>• Bilateral Step Symmetry (`> 0.88`)<br>• Cadence (`95–120 steps/min`) |
| **Voice Analysis** | [`VoiceAnalyzer.tsx`](src/modules/voice/VoiceAnalyzer.tsx) | In-browser YIN $F_0$ pitch tracker + perturbation + autocorrelation HNR | • Local Jitter % (`< 1.04%`)<br>• Local Shimmer % (`< 3.81%`)<br>• Autocorrelation HNR (`> 18.0 dB`)<br>• Pitch Instability $F_0$ Std Dev (`< 6.0 Hz`) |
| **Signal Quality** | `src/core/` & `src/engine/` | Automated reliability & occlusion gating | • Audio SNR (`> 15 dB`) & Clipping Ratio (`< 2%`)<br>• Voiced Frame Ratio (`> 60%`)<br>• Landmark Visibility (`> 80%`) |

### Interactive 3D Brain Regions (`src/core/brain/brainRegions.ts`)
Each brain region highlights its real-time neural connections and links straight to the relevant screening task:
- **Basal Ganglia & Substantia Nigra** → Hand Tremor & Finger Tapping
- **Primary Motor Cortex** → Finger Tapping & Spiral Drawing
- **Cerebellum** → Walking (Gait) & Spiral Drawing
- **Prefrontal & Premotor Cortex** → Spiral Drawing & Gait Initiation
- **Speech & Vocal Motor Network** → Sustained Voice Check
- **Brainstem & Pons Relay** → Posture & Vocal Coordination

---

## 💻 Quick Start

### Prerequisites
- **Node.js** `20+` and **npm**
- *(Optional)* **Python 3.10+** for the FastAPI research API, research ablation scripts, or Blender asset generation

### 1. Run Web Application Locally
```powershell
git clone https://github.com/bhalakshvairagkar-sudo/Parkinson-s-Screening-and-Progress-Monitoring-System.git
cd Parkinson-s-Screening-and-Progress-Monitoring-System

npm install
npm run dev
```
Open **`http://localhost:5173/`** in your browser.

### 2. Verification & Production Build
```powershell
# Run TypeScript unit test suites (auth, 3D brain regions, DSP, fusion, governance, i18n, responsive, voice)
npm test

# Lint codebase with oxlint
npm run lint

# Type-check and build production bundle (outputs to dist/)
npm run build
```

### 3. Optional Backend & Research Suite
Copy `.env.example` to `.env` if configuring API/database options (keep secrets out of `VITE_*` browser variables):
```powershell
# Optional Python FastAPI research service (frontend operates completely offline without it)
cd python-service
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000

# Python API & research verification tests
python -m pytest python-service/tests -v

# Research fusion ablation & modality experiments
python research/fusion_ablation_study.py
```

### 4. Regenerating 3D Brain Assets (`scripts/`)
- `node scripts/build_brain_glb.mjs` — Exports `public/models/human-brain.glb` directly via Three.js `GLTFExporter`.
- `node scripts/generate_brain_assets.mjs` — Renders `public/media/home-brain-loop.webm` and `public/media/home-brain-fallback.webp` using headless Chromium WebGL.
- `blender --background --python scripts/blender_build_brain.py` — Reference Blender script matching the region hierarchy.

---

## 📁 Repository Structure

```text
├── public/                     # Static PWA assets: logo.png, manifest.webmanifest, sw.js
│   ├── guides/                 # Task direction illustrations (tremor, tapping, spiral, gait, voice)
│   ├── icons/                  # PWA & Apple Touch icons (192x192, 512x512, 180x180)
│   ├── media/                  # Home 3D WebM loop & mobile WebP fallback
│   └── models/                 # Anatomical human-brain.glb 3D model
├── src/
│   ├── components/
│   │   ├── assessment/         # InteractiveBrainExplorer (Three.js / R3F + Drei)
│   │   ├── auth/               # Pre-login onboarding, registration & Google Sign-In
│   │   ├── consent/            # Informed consent & data governance modal
│   │   ├── dashboard/          # Dual-view analytics & longitudinal trend charts
│   │   ├── navigation/         # Responsive navbar & mobile bottom rail
│   │   ├── report/             # Screening report & jsPDF export
│   │   └── shared/             # HomeHub, HomeBrainPreview, TaskDirectionGuide, VoiceAssistantBar
│   ├── core/                   # Brain contracts, auth engine, i18n (EN/HI/MR), speech, theme, PWA, responsive helpers
│   ├── engine/                 # Fusion engine, biomarker models & local session storage
│   └── modules/                # tremor/, tapping/, spiral/, gait/, voice/ real-time analyzers
├── tests/ts/                   # 12 automated Node TypeScript test suites
├── scripts/                    # 3D GLB, WebM & Blender asset pipelines
├── python-service/             # Optional FastAPI research backend & pytest suite
├── database/                   # PostgreSQL migrations (001_initial_schema.sql) & SQLAlchemy models
├── research/                   # Modality notebooks/scripts & Stage B fusion ablation experiments
└── docs/                       # System architecture, API contracts, data dictionary & test report
```

---

## 📚 Architecture & Docs

- [`docs/CURRENT_ARCHITECTURE.md`](docs/CURRENT_ARCHITECTURE.md) — Architectural audit & verified system boundaries
- [`docs/EXISTING_FEATURE_INVENTORY.md`](docs/EXISTING_FEATURE_INVENTORY.md) — Module & 21+4 biomarker inventory
- [`docs/V2_IMPLEMENTATION_PLAN.md`](docs/V2_IMPLEMENTATION_PLAN.md) — Logic-first V2 roadmap
- [`docs/API_CONTRACTS.md`](docs/API_CONTRACTS.md) — Frontend TypeScript & FastAPI API schemas
- [`docs/DATA_DICTIONARY.md`](docs/DATA_DICTIONARY.md) — Standardized `DigitalBiomarker` contract & bounds
- [`docs/UI_INTEGRATION_GUIDE.md`](docs/UI_INTEGRATION_GUIDE.md) — UI integration contracts
- [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) — Verification gates & test summary
- [`database/README.md`](database/README.md) — PostgreSQL schema & SQLAlchemy 2.x setup

---

## 🌐 Deployment

### GitHub Pages (Active Live Hosting)
Vite builds with relative base (`base: './'` in [`vite.config.ts`](vite.config.ts)) and publishes compiled static assets cleanly to the `gh-pages` branch:
👉 **https://bhalakshvairagkar-sudo.github.io/Parkinson-s-Screening-and-Progress-Monitoring-System/**

### Render Static Site (`render.yaml`)
Pre-configured via [`render.yaml`](render.yaml) (`npm install && npm run build`, publishing `./dist` with SPA rewrite):

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/bhalakshvairagkar-sudo/Parkinson-s-Screening-and-Progress-Monitoring-System)

---

## 📄 License

Licensed under the **MIT License** for academic research, engineering evaluation, and educational use.
