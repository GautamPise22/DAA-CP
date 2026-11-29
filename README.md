# LogScope
**Web Server Log Analytics and Frequent Pattern Mining Using Efficient Algorithmic Strategies**

Discover patterns. Analyse behaviour. Understand algorithms.

A local DAA course project for VIT Pune: real access logs → custom sorting → sessions → three independently implemented frequent itemset miners → association rules, navigation, coverage optimization, sampling, and reproducible benchmarks.

## Run locally
Requires Python 3.11+ and Node 20.19+; no services, account, or cloud required.
```sh
python -m venv .venv
.venv/bin/pip install -e '.[dev]'
cd frontend
npm ci
npm run build
cd ..
.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
Open [LogScope](http://127.0.0.1:8000) and [API documentation](http://127.0.0.1:8000/docs). On Windows use `.venv\Scripts\python` and `.venv\Scripts\pip` instead of Unix paths. For development, run `npm run dev` in frontend in a second terminal; its /api proxy points to port 8000.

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
`backend/config.py` is the single source of defaults; optional environment variables are listed in `.env.example`. Export variables before starting the server (no implicit dotenv loader). Default: 100,000 input lines, 100 MB upload, one expensive worker, 120-second cooperative timeout, two million mining operations, 100,000 patterns and exact combinations. Source files remain untracked. No authentication: bind only to loopback.

See [architecture](docs/ARCHITECTURE.md), [algorithms](docs/ALGORITHMS.md), [VIT mapping](docs/SYLLABUS_MAPPING.md), [limitations](docs/LIMITATIONS.md), and [progress / validation](docs/PROGRESS.md).
