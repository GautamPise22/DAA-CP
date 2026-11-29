from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4
from fastapi import FastAPI, UploadFile, File, Query, HTTPException, Request
from fastapi.responses import JSONResponse, FileResponse
from fastapi.exceptions import RequestValidationError
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from backend.models.responses import HealthResponse, JobResponse, CatalogResponse
from backend.config import RAW_DIR, MAX_UPLOAD_BYTES, RESULTS_DIR, ROOT
from backend.models.requests import (
    PreprocessRequest,
    MiningRequest,
    RuleRequest,
    OptimizationRequest,
    SamplingRequest,
    BenchmarkRequest,
)
from backend.services.jobs import jobs
from backend.storage import repository as repo
from backend.analytics import queries
from backend.algorithms.mining import MINERS
from backend.algorithms.mining.association_rules import generate_rules
from backend.algorithms.optimization.coverage import optimize
from backend.algorithms.randomized.monte_carlo import evaluate
from backend.benchmarks import engine


@asynccontextmanager
async def lifespan(app):
    yield


app = FastAPI(title="LogScope", version="0.1.0", lifespan=lifespan)


@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": {"message": str(exc.detail)}})


@app.exception_handler(ValueError)
async def value_error(request: Request, exc: ValueError):
    return JSONResponse(status_code=400, content={"error": {"message": str(exc)}})


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422, content={"error": {"message": "Invalid request parameters", "details": str(exc)}}
    )


@app.get("/api/health", response_model=HealthResponse)
def health():
    return {"status": "ok", "version": "0.1.0"}


@app.get("/api/datasets", response_model=CatalogResponse)
def datasets():
    return repo.catalog()


@app.post("/api/datasets/import")
async def upload(file: UploadFile = File(...)):
    original = Path((file.filename or "").replace("\\", "/")).name
    if not original.endswith((".log", ".txt", ".gz")):
        raise ValueError("Upload .log, .txt or .gz access logs / SPMF transactions")
    name = uuid4().hex[:8] + "-" + "".join(c for c in original if c.isalnum() or c in ".-_")[:120]
    target = RAW_DIR / name
    size = 0
    try:
        with target.open("wb") as stream:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    raise ValueError("Upload exceeds configured size limit")
                stream.write(chunk)
        from backend.pipeline.parser import lines, parse_line

        sample = next(lines(target), "")
        if "[" in sample:
            parse_line(sample)
        elif not sample.strip() or not all(t.isdigit() or t in ("-1", "-2") for t in sample.split()):
            raise ValueError("File is not a supported log or integer transaction file")
    except Exception as exc:
        target.unlink(missing_ok=True)
        raise ValueError(f"Upload validation failed: {exc}") from exc
    finally:
        await file.close()
    return {"filename": name, "size_bytes": size}


@app.post("/api/datasets/preprocess", response_model=JobResponse)
def preprocess(request: PreprocessRequest):
    values = request.model_dump(exclude={"kind"})
    if request.kind == "transactions":
        return jobs.submit(lambda c, p: repo.import_transactions(request.filename, request.limit, c))
    return jobs.submit(lambda c, p: repo.preprocess(**values, control=c, progress=p))


@app.get("/api/datasets/{dataset}/preview")
def preview(dataset: str, offset: int = Query(0, ge=0), limit: int = Query(25, ge=1, le=100)):
    path = repo.dataset_path(dataset)
    if not (path / "records.parquet").exists():
        return {"records": repo.transactions(dataset)[offset : offset + limit]}
    import duckdb

    with duckdb.connect() as con:
        frame = con.execute(
            "SELECT * FROM read_parquet(?) LIMIT ? OFFSET ?", [str(path / "records.parquet"), limit, offset]
        )
        names = [d[0] for d in frame.description]
        return {"records": [dict(zip(names, r)) for r in frame.fetchall()]}


@app.get("/api/analytics/overview")
def overview(
    dataset: str,
    start: str | None = None,
    end: str | None = None,
    method: str | None = None,
    status: int | None = Query(None, ge=100, le=599),
    endpoint: str | None = None,
):
    try:
        return queries.overview(dataset, start, end, method, status, endpoint)
    except Exception as exc:
        raise ValueError(str(exc)) from exc


@app.get("/api/analytics/traffic")
def traffic(dataset: str):
    return queries.overview(dataset)["traffic"]


@app.get("/api/analytics/endpoints")
def endpoints(dataset: str):
    return queries.overview(dataset)["endpoints"]


@app.get("/api/analytics/status-codes")
def statuses(dataset: str):
    return queries.overview(dataset)["statuses"]


@app.get("/api/sessions")
def sessions(dataset: str, offset: int = Query(0, ge=0), limit: int = Query(25, ge=1, le=100)):
    data = repo.sessions(dataset)
    return {"total": len(data), "sessions": data[offset : offset + limit]}


@app.get("/api/sessions/statistics")
def statistics(dataset: str):
    return queries.session_statistics(dataset)


@app.get("/api/navigation/graph")
def navigation(dataset: str, limit: int = Query(15, ge=2, le=40)):
    return queries.navigation(dataset, limit)


@app.post("/api/mining/run", response_model=JobResponse)
def mining(request: MiningRequest):
    repo.dataset_path(request.dataset)

    def run(control, progress):
        tx = repo.transactions(request.dataset)
        names = list(MINERS) if request.comparison else [request.algorithm]
        output = {}
        for i, name in enumerate(names):
            progress(i / len(names), "Mining " + name)
            result = MINERS[name](tx, request.min_support, request.max_itemset_size, control)
            output[name] = result.as_dict()
            if result.status != "complete":
                break
        status = (
            "complete"
            if len(output) == len(names) and all(r["status"] == "complete" for r in output.values())
            else "partial"
        )
        return dict(status=status, dataset=request.dataset, algorithms=output)

    return jobs.submit(run)


@app.get("/api/mining/results/{run_id}", response_model=JobResponse)
def mining_result(run_id: str):
    return jobs.get(run_id)


@app.post("/api/association-rules")
def rules(request: RuleRequest):
    job = jobs.get(request.run_id)
    if job["status"] != "complete" or not job["result"] or "algorithms" not in job["result"]:
        raise ValueError("Select a completed mining run")
    result = next(iter(job["result"]["algorithms"].values()))
    counts = {frozenset(p["items"]): p["count"] for p in result["itemsets"]}
    return {
        "rules": generate_rules(
            counts, result["transaction_count"], request.min_confidence, request.min_lift, request.limit
        )
    }


@app.post("/api/optimization/run", response_model=JobResponse)
def optimization(request: OptimizationRequest):
    def run(c, p):
        tx = repo.transactions(request.dataset)
        output = [optimize(tx, request.k, m, control=c) for m in ("frequency", "greedy")]
        if request.exact:
            try:
                exact = optimize(tx, request.k, "exact", control=c)
                output.append(exact)
                for row in output:
                    row["approximation_ratio"] = (
                        row["covered_sessions"] / exact["covered_sessions"]
                        if exact["covered_sessions"]
                        else 1
                    )
            except ValueError as exc:
                output.append(dict(method="exact", status="rejected", reason=str(exc)))
        return {"status": "complete", "results": output}

    return jobs.submit(run)


@app.post("/api/sampling/run", response_model=JobResponse)
def sampling(request: SamplingRequest):
    if any(not 0 < f <= 1 for f in request.fractions):
        raise ValueError("Fractions must be in (0,1]")
    return jobs.submit(
        lambda c, p: evaluate(
            repo.transactions(request.dataset),
            request.min_support,
            request.max_itemset_size,
            request.algorithm,
            request.fractions,
            request.trials,
            request.seed,
            c,
        )
    )


@app.post("/api/benchmarks/run", response_model=JobResponse)
def benchmarks(request: BenchmarkRequest):
    if any(s < 1 or s > 500000 for s in request.sizes) or any(not 0 < s <= 1 for s in request.supports):
        raise ValueError("Invalid sizes or support thresholds")
    return jobs.submit(lambda c, p: {"rows": engine.benchmark(**request.model_dump(), control=c, progress=p)})


@app.get("/api/benchmarks/results")
def benchmark_results(offset: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=1000)):
    data = engine.results()
    return {"total": len(data), "rows": data[offset : offset + limit]}


@app.get("/api/benchmarks/export")
def export(format: str = Query("csv", pattern="^(csv|json)$")):
    path = RESULTS_DIR / ("benchmarks." + format)
    if not path.exists():
        raise HTTPException(404, "No benchmarks have been measured")
    return FileResponse(path, filename=path.name)


@app.get("/api/jobs/{job_id}", response_model=JobResponse)
def job(job_id: str):
    return jobs.get(job_id)


@app.post("/api/jobs/{job_id}/cancel", response_model=JobResponse)
def cancel(job_id: str):
    return jobs.cancel(job_id)


@app.get("/api/documentation/{name}")
def documentation(name: str):
    if name not in (
        "ALGORITHMS",
        "ARCHITECTURE",
        "SYLLABUS_MAPPING",
        "DATASETS",
        "EXPERIMENTS",
        "LIMITATIONS",
        "PROGRESS",
    ):
        raise ValueError("Unknown documentation page")
    return {"content": (ROOT / "docs" / (name + ".md")).read_text()}


if (ROOT / "frontend/dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "frontend/dist", html=True), name="frontend")
