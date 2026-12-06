"""FastAPI Application Entry Point for Parkinson's Intelligence Research Service."""

from __future__ import annotations

import logging
import sys
import uuid
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Ensure `app.*` imports resolve whether launched from repo root or `python-service/`
APP_ROOT = Path(__file__).resolve().parents[1]
if str(APP_ROOT) not in sys.path:
    sys.path.insert(0, str(APP_ROOT))

from app.api.routes import router
from app.core.config import settings

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(settings.service_name)

app = FastAPI(
    title="Parkinson's Intelligence — Research & ML Service",
    description="Optional research evaluation, participant-grouped CV, TreeSHAP explainability, and abstention-aware inference API.",
    version=settings.version,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_request_id_and_log(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or f"py_{uuid.uuid4().hex[:10]}"
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    logger.info("%s %s -> %s [%s]", request.method, request.url.path, response.status_code, request_id)
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "code": "INTERNAL_RESEARCH_SERVICE_ERROR",
            "message": "Unexpected error inside research service.",
        },
    )


app.include_router(router)
