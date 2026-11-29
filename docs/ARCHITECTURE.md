# LogScope
Web Server Log Analytics and Frequent Pattern Mining Using Efficient Algorithmic Strategies

Discover patterns. Analyse behaviour. Understand algorithms.

A local modular monolith for the Design and Analysis of Algorithms course at Vishwakarma Institute of Technology, Pune. The central objective is correct algorithm implementations and reproducible experiments on real data.

```mermaid
flowchart TD
  Raw[Raw access logs] --> Parser[Streaming parser and cleaning]
  Parser --> Parquet[All valid records: Parquet]
  Parser --> Behavioral[Successful non-static requests]
  Behavioral --> Sort[Custom Merge Sort or Randomized Quick Sort]
  Sort --> Sessions[Single-pass sessionization]
  Sessions --> Ordered[Ordered visits with repeats]
  Sessions --> Transactions[Unique page sets]
  Parquet --> DuckDB[DuckDB analytics]
  Ordered --> Graph[Directed transitions]
  Transactions --> Mining[Apriori / ECLAT / FP-Growth]
  Mining --> Rules[Association rules]
  Transactions --> Coverage[Frequency / greedy / exact coverage]
  Transactions --> Sampling[Monte Carlo trials]
  Mining --> Benchmarks[Separate timing and memory measurements]
  Sort --> Benchmarks
  Coverage --> Benchmarks
  DuckDB --> API[FastAPI]
  Graph --> API
  Rules --> API
  Coverage --> API
  Sampling --> API
  Benchmarks --> API
  API --> UI[React dashboard]
```

## Boundaries
- backend/algorithms: pure Python strategies independent of HTTP and storage.
- backend/pipeline: parsing, cleaning and deterministic sessionization.
- backend/storage: incremental Parquet writer and dataset metadata; JSON sessions/transactions for bounded local subsets.
- backend/analytics: parameterized DuckDB queries; the full valid record collection retains HTTP errors.
- backend/services/jobs: one worker thread with a queue of at most three outstanding jobs, cooperative resource limits, and cancellation. Sync FastAPI routes execute outside the event loop.
- backend/benchmarks: repeated algorithm-only timing and separate tracemalloc runs; persistent CSV/JSON.
- frontend: React, TypeScript, Tailwind, Recharts, React Flow, Lucide; Vite proxies /api during development. Production FastAPI serves the built assets.

## Storage and consistency
Each preprocessing operation gets an immutable dataset ID. metadata.json publishes a dataset only after all processing succeeds. Failed directories are explicitly marked and never listed as usable. Host IDs use a per-installation salt stored locally under datasets/processed/.host_salt. Raw logs remain local. Query removal is configurable; URLs can still contain sensitive information, so avoid sharing source data.

The all-records path writes batches of 4,096 rows. Behavioral records are held in memory for custom sorting and capped at 100,000 input lines by default. This is a bounded laptop implementation, not an external-memory sorting engine. Sessions are computed once per preprocessing configuration; overview request filters do not rebuild sessions. The interface states this scope explicitly.

No browser rendering of log HTML is performed: React escapes values. SQL values are parameterized, filenames are restricted to the raw directory, uploads have a configurable byte cap, and no arbitrary filesystem read API exists. Bind the service to 127.0.0.1; no authentication is included because it is a local course application.
