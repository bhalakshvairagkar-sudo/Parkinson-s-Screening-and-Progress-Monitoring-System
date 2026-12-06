"""FastAPI Research & ML Service Configuration."""

import os
from dataclasses import dataclass
from typing import List


@dataclass(frozen=True)
class ServiceSettings:
    service_name: str = "parkinsons-intelligence-research-service"
    version: str = "2.0.0"
    allowed_origins: List[str] = None  # type: ignore[assignment]
    log_level: str = "INFO"

    def __post_init__(self) -> None:
        raw_origins = os.getenv(
            "ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        )
        object.__setattr__(
            self,
            "allowed_origins",
            [o.strip() for o in raw_origins.split(",") if o.strip()],
        )
        object.__setattr__(self, "log_level", os.getenv("LOG_LEVEL", "INFO"))


settings = ServiceSettings()
