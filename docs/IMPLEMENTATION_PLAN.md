# Implementation plan
1. Foundation: local modular monolith, configuration, download tools, health API.
2. Pipeline: streaming CLF/Combined parsing, anonymization, incremental Parquet, custom sorting, sessions.
3. Mining: Apriori, ECLAT, FP-Growth, rules; exhaustive validation.
4. Optimization: baseline, exact and greedy coverage; sampling trials.
5. Benchmarking: separate timing/memory runs, persistent measured exports.
6. API: bounded worker, cancellation, pagination, typed validation, DuckDB analytics.
7. Frontend: all nine views, live API controls, graph, charts, educational examples.
8. Validation: Python tests/lint, TypeScript/lint/build, real NASA end-to-end experiments.

Use the repository root rather than an extra logscope/ wrapper because this workspace is dedicated to the project. Default record limit 100,000 protects an 8 GB laptop. Source data stays untracked. No fabricated fallback on network errors.
