# Parkinson's Intelligence V2 — Python Research & ML Service

Optional FastAPI service supporting reproducible participant-grouped evaluations, calibration metrics, model registry inspection, native XGBoost TreeSHAP explanations, and abstention-aware prototype inference.

The main React + TypeScript application operates cleanly even when this service is stopped.

## Endpoints

- `GET /health` — Service readiness & version
- `GET /models` — Available prototype research models + validation status + limitations
- `POST /evaluate` — Run participant-grouped cross-validation & synthetic robustness checks
- `GET /runs/{runId}` — Retrieve immutable run metrics, split metadata & config checksum
- `POST /explain` — Compute model-linked TreeSHAP or linear contributions
- `POST /infer` — Optional prototype inference with OOD / missing-feature abstention

## Local Run

```powershell
cd python-service
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## Run Tests

```powershell
pytest python-service/tests
```
