# LogScope
**Web Server Log Analytics and Frequent Pattern Mining Using Efficient Algorithmic Strategies**

Discover patterns. Analyse behaviour. Understand algorithms.

A local DAA course project for VIT Pune: real access logs → custom sorting → sessions → three independently implemented frequent itemset miners → association rules, navigation, coverage optimization, sampling, and reproducible benchmarks.

## Project report and documentation
The [consolidated project report](docs/PROJECT_REPORT.md) and [editable Word report](docs/LogScope_Project_Report.docx) describe the current implementation, algorithmic contributions, real-data results, UI design and limitations. Updated 1 December 2026: 71 backend tests and 13 frontend tests pass. The saved experiment set contains 90 configurations: 86 complete, two exact-search rejections and two operation-limited Apriori runs.

For viva preparation, use the [implementation and viva guide](docs/VIVA_GUIDE.md): Mermaid diagrams, algorithm selection, worked examples, normalization/aggregation and 50 questions with answers.

See [documentation index](docs/README.md) for the supporting technical chapters. The reports reuse saved measurements; updating the report does not generate new benchmark timings.

## Run locally
Requires Python 3.11+ and Node 20.19+. The shell launcher supports Linux / WSL and works from any directory. `.venv/` contains Python packages; `.env` is a separate configuration file.

```sh
./run.sh setup         # First-time dependency installation and frontend build
./run.sh start         # Start in the background (also the default command)
./run.sh status        # Show this checkout's server and health
./run.sh stop          # Stop this project's server, including manual Uvicorn starts
./run.sh restart       # Stop and start using the current .env settings
./run.sh clear-cache   # Remove Python, test, and Vite caches
./run.sh build         # Rebuild the frontend after UI changes
./run.sh logs          # Show the latest launcher log output
```

`./run.sh` and `./run.sh run` are aliases for `start`. With the existing environment and built frontend, use `./run.sh start` directly; setup is not needed on every launch. The launcher creates `.env` from `.env.example` if it is missing at setup/start, reads its values without executing shell code, and uses `.venv/bin/python`. Existing exported environment variables take precedence over the file. Edit `LOGSCOPE_PORT`, `LOGSCOPE_HOST` or `LOGSCOPE_VENV` in `.env`, then restart. Only loopback hosts are accepted by the launcher.

Open [LogScope](http://127.0.0.1:8000) and [API documentation](http://127.0.0.1:8000/docs) with the default port. Runtime metadata and logs are in `.logscope/`, which is ignored by Git. Stop checks the process's checkout, Uvicorn application and kernel start time; it never kills a process just because it occupies a port. A port conflict is reported instead. Shutdown sends SIGTERM, waits up to ten seconds, then uses SIGKILL only if that same verified process is still alive. In-memory jobs and mining runs end when the server stops; saved datasets and benchmark files persist.

Cache cleanup preserves datasets, results, `.env`, `.venv`, installed dependencies, and the production frontend build. It clears project Python bytecode, Pytest/Ruff/Mypy caches, coverage outputs, and Vite/TypeScript caches. It does not clear browser storage, mining history, or any global pip/npm cache.

For manual startup or native Windows without WSL:

```sh
python -m venv .venv
.venv/bin/pip install -e '.[dev]'
cd frontend
npm ci
npm run build
cd ..
.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

On native Windows use `.venv\Scripts\python` and `.venv\Scripts\pip`. The `.sh` process manager requires Linux/WSL `/proc`. For frontend development, run `npm run dev` in frontend in a second terminal; its API proxy points to port 8000. The launcher manages the combined FastAPI/production frontend server, not separately started Vite development servers.

## Acquire actual data
```sh
.venv/bin/python scripts/download_datasets.py --dataset nasa --limit 10000
.venv/bin/python scripts/preprocess.py NASA_access_log_Jul95.first-10000.log --limit 10000
```
Select the resulting dataset in the UI. Alternatively upload a compatible Apache/Nginx Common or Combined log through Datasets. No fake data is loaded when a download fails. See [dataset instructions](docs/DATASETS.md) for BMS-WebView-1 and manual placement.

## Explore
- Overview: real HTTP traffic, errors, endpoints, anonymized hosts, bytes; request filters.
- Datasets: upload, preprocessing configuration, reports and parsed preview.
- User Sessions: ordered visits and unique page transactions.
- Pattern Mining: Apriori, ECLAT and FP-Growth with identical support semantics and comparison mode.
- Association Rules: confidence/lift thresholds, search, sorting and CSV.
- Navigation Graph: observed directed transitions, zoom/pan and node inspection.
- Cache Optimizer: frequency baseline, greedy and bounded exact Maximum Coverage.
- Algorithm Lab: separate timing/memory benchmarks, sampling trials and five educational walkthroughs.
- Documentation: architecture, correctness, complexity, syllabus mapping and limitations.

## Validate and benchmark
```sh
.venv/bin/pytest -q
.venv/bin/ruff check backend scripts
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
cd ..
.venv/bin/python scripts/run_benchmarks.py DATASET_ID --sizes 250 500 --supports .2 .1 .05 --runs 5
```
Measurements persist in results/benchmarks.csv and results/benchmarks.json. Failed and rejected runs retain explicit status. Do not compare requested sizes as if unavailable input had been generated: `input_size` records the actual measured size. Read [experimental methodology](docs/EXPERIMENTS.md).

## Configuration
`backend/config.py` is the single source of defaults; optional environment variables are listed in `.env.example`. The shell launcher loads `.env`; direct Uvicorn/Python commands require exported variables. Launcher host, port and virtual-environment defaults also live in `backend/config.py`. Default: 100,000 input lines, 100 MB upload, one expensive worker, 120-second cooperative timeout, two million mining operations, 100,000 patterns and exact combinations. Source files remain untracked. No authentication: bind only to loopback.

See [architecture](docs/ARCHITECTURE.md), [algorithms](docs/ALGORITHMS.md), [VIT mapping](docs/SYLLABUS_MAPPING.md), [limitations](docs/LIMITATIONS.md), and [progress / validation](docs/PROGRESS.md).
