from typing import Literal
from pydantic import BaseModel, Field, ConfigDict
from backend.config import MAX_RECORDS


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DatasetRequest(StrictModel):
    dataset: str


class PreprocessRequest(StrictModel):
    filename: str
    limit: int = Field(default=MAX_RECORDS, ge=1, le=MAX_RECORDS)
    timeout_minutes: int = Field(default=30, ge=1, le=1440)
    remove_query: bool = True
    exclude_static: bool = True
    statuses: list[int] | None = None
    sorting: Literal["merge", "quick"] = "merge"
    kind: Literal["access_logs", "transactions"] = "access_logs"


class MiningRequest(DatasetRequest):
    algorithm: Literal["apriori", "eclat", "fp_growth"] = "eclat"
    min_support: float = Field(default=0.1, gt=0, le=1)
    max_itemset_size: int = Field(default=3, ge=1, le=10)
    comparison: bool = False


class RuleRequest(StrictModel):
    run_id: str
    min_confidence: float = Field(default=0.5, ge=0, le=1)
    min_lift: float = Field(default=1, ge=0)
    limit: int = Field(default=100, ge=1, le=10000)


class OptimizationRequest(DatasetRequest):
    k: int = Field(default=3, ge=0, le=100)
    exact: bool = False


class SamplingRequest(MiningRequest):
    trials: int = Field(default=5, ge=1, le=20)
    seed: int = 42
    fractions: list[float] = Field(default=[0.05, 0.1, 0.25, 0.5, 1], min_length=1, max_length=5)


class BenchmarkRequest(DatasetRequest):
    experiment: Literal["mining", "sorting", "optimization"] = "mining"
    sizes: list[int] = Field(default=[1000, 10000], min_length=1, max_length=5)
    supports: list[float] = Field(default=[0.2, 0.1, 0.05, 0.02, 0.01], min_length=1, max_length=5)
    distributions: list[Literal["real", "random", "sorted", "reverse", "duplicates"]] = Field(
        default=["real"], min_length=1, max_length=5
    )
    runs: int = Field(default=5, ge=1, le=10)
    seed: int = 42
    max_itemset_size: int = Field(default=3, ge=1, le=10)
