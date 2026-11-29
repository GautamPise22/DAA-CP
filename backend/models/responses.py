"""Public response contracts; algorithm-specific statistics remain extensible."""

from typing import Any
from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    version: str


class DatasetMetadata(BaseModel):
    id: str
    name: str
    kind: str
    report: dict[str, Any]
    configuration: dict[str, Any] | None = None
    sorting_statistics: dict[str, int] | None = None


class RawFile(BaseModel):
    name: str
    size_bytes: int


class CatalogResponse(BaseModel):
    datasets: list[DatasetMetadata]
    raw_files: list[RawFile]


class JobResponse(BaseModel):
    id: str
    status: str
    progress: float
    message: str
    result: dict[str, Any] | list[Any] | None = None
    error: str | None = None
    created_at: float
