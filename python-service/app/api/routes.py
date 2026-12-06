"""FastAPI Route Handlers."""

from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.schemas.research import (
    EvaluateRequest,
    ExplainRequest,
    ExplainResponse,
    HealthResponse,
    InferRequest,
    InferResponse,
    ModelsListResponse,
    RunMetricsResponse,
)
from app.services.research_container import container

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service=settings.service_name,
        version=settings.version,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.get("/models", response_model=ModelsListResponse)
def list_models() -> ModelsListResponse:
    return ModelsListResponse(models=container.list_models())  # type: ignore[arg-type]


@router.post("/evaluate", response_model=RunMetricsResponse)
def evaluate_experiment(req: EvaluateRequest) -> RunMetricsResponse:
    try:
        run = container.evaluate(
            dataset_id=req.dataset_id,
            model_type=req.model_type,
            split_strategy=req.split_strategy,
            seed=req.seed,
            corruption_scenario=req.corruption_scenario,
        )
        return RunMetricsResponse(**run)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail={"code": "INVALID_EVAL_CONFIG", "message": str(exc)}) from exc


@router.get("/runs/{run_id}", response_model=RunMetricsResponse)
def get_run(run_id: str) -> RunMetricsResponse:
    run = container.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail={"code": "RUN_NOT_FOUND", "message": f"Run '{run_id}' not found."})
    return RunMetricsResponse(**run)


@router.post("/explain", response_model=ExplainResponse)
def explain_prediction(req: ExplainRequest) -> ExplainResponse:
    try:
        res = container.explain(req.model_id, req.features)
        return ExplainResponse(**res)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail={"code": "MODEL_NOT_FOUND", "message": str(exc)}) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail={"code": "INVALID_FEATURES", "message": str(exc)}) from exc


@router.post("/infer", response_model=InferResponse)
def infer_prediction(req: InferRequest) -> InferResponse:
    try:
        res = container.infer(req.model_id, req.features)
        return InferResponse(**res)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail={"code": "MODEL_NOT_FOUND", "message": str(exc)}) from exc
