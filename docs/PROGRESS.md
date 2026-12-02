# Implementation progress
## Current status
Updated 2 December 2026. A working local application has been implemented and exercised on actual NASA and BMS prefixes. Current verification passes 79 backend tests (including eight launcher tests) and 13 frontend tests. Saved benchmarks contain 90 configurations: 86 complete, two exact searches rejected by the combination budget and two operation-limited Apriori configurations. Focused browser checks cover the overview, filtering, mining comparisons, dataset selection, dark/light mode and compact navigation. Full-month scalability and automated browser regression remain pending.

The current UI uses a neutral native-style sidebar, curved surfaces, labelled colour semantics, direct page headings and a monochrome log-entry icon. The earlier navy design and browser-service outage below are historical stages, not the current interface or validation state. The consolidated report is PROJECT_REPORT.md; its editable copy is LogScope_Project_Report.docx.

## Phase 1 — Foundation
Files: AGENTS.md, pyproject.toml, requirements.lock.txt, .env.example, .gitignore, Makefile, README.md, backend/config.py, frontend/package.json, Vite/TypeScript/ESLint configuration, docs/IMPLEMENTATION_PLAN.md, scripts/download_datasets.py.
Features: modular local architecture, health API, streamed validated acquisition with provenance, bounded inputs, no fake fallback.
Commands: inspected workspace and runtime; created .venv; installed Python/Node dependencies; initialized Git without committing datasets. Sandbox network restrictions required approved dependency/acquisition commands. Initial editable install lacked build dependencies; direct runtime dependencies were installed and a correct setuptools build configuration added.
Validation: official NASA/SPMF and VIT syllabus sources verified. NASA acquisition succeeded. Initial BMS URL failed explicitly; current catalog URL was verified and succeeded.
Limitations/next: no hosting is required; local-only scope preserved.

## Phase 2 — Data pipeline
Files: backend/pipeline/*, backend/storage/repository.py, backend/algorithms/sorting/*, scripts/preprocess.py, backend/tests/test_pipeline.py.
Features: Common/Combined parsing, timezone handling, missing sizes, URL normalization, salted host IDs, behavioral filtering, Parquet batches, duplicate statistics, stable Merge Sort, seeded three-way Quick Sort, deterministic ordered sessions and unique transactions.
Commands: downloaded NASA first 10,000 lines and ran preprocessing CLI. Fixed DuckDB's rejection of prepared CREATE VIEW statements by using its relation view API.
Validation: 9,978 valid records, 22 malformed, 933 unique hosts, 817 unique endpoints, 971 behavioral sessions; HTTP errors preserved. Synthetic edge cases remain in tests only. Parser line length bounded at 1 MiB.
Limitations/next: full-month external-memory sorting is not implemented; default input cap remains 100,000.

## Phase 3 — Mining engine
Files: backend/algorithms/mining/*, backend/algorithms/control.py, backend/tests/test_algorithms.py.
Features: Apriori joins/pruning, ECLAT TID intersections/backtracking, FP-tree headers/node links/conditional trees, common result contract, ceil support, resource statuses, association rules.
Validation: 25 seeded randomized small databases × four thresholds × four size caps × three miners checked against exhaustive enumeration. NASA: all three agree on 32 patterns at 5% support. BMS: all three agree on 36 patterns at 2% support with documented ten-million-operation validation budget. Default Apriori reaches its two-million-operation limit on the larger low-support BMS configurations; these runs remain partial in benchmarks.
Limitations/next: maximum itemset size defaults to three; exhaustive unrestricted output is exponential.

## Phase 4 — Optimization and randomization
Files: backend/algorithms/optimization/*, backend/algorithms/randomized/monte_carlo.py.
Features: frequency baseline, marginal-gain greedy, binomial-budget exact coverage, seeded sampling without replacement, precision/recall/F1, support error, speedup, means/standard deviations.
Validation: 20 seeded coverage problems, four K values, exact enumeration and approximation feasibility/guarantee checks. Full-sample mining agreement tested. Real NASA sampling: five fractions × five trials in results/validation.json. Small actual-session exact comparison completed.
Limitations/next: exact solving rejected beyond 100,000 combinations; no cache hit-rate claims.

## Phase 5 — Benchmarking
Files: backend/benchmarks/engine.py, scripts/run_benchmarks.py, results/benchmarks.csv, results/benchmarks.json, results/validation.json, results/bms-validation.json, docs/EXPERIMENTS.md.
Features: identical inputs, separate perf_counter_ns timings and tracemalloc profiling, median/min/max, operation counts, seeds, actual vs requested sizes, explicit partial/rejected statuses, persistent exports.
Validation: 90 actual measured configurations: 63 NASA and 27 BMS. 86 complete, two exact searches rejected before enumeration, two Apriori configurations hit operation limits. Five timing runs requested per configuration, separate memory runs only on completed configurations. No invented measurements.
Limitations/next: process RSS/native memory not profiled; large-month experiments pending.

## Phase 6 — API integration
Files: backend/main.py, backend/models/*, backend/services/jobs.py, backend/analytics/queries.py, backend/tests/test_api.py.
Features: all requested endpoint groups, typed validated requests and public job/catalog responses, parameterized DuckDB analytics, uploads, previews, pagination, one local worker, bounded queue/history, cooperative cancellation, error responses, OpenAPI, static production frontend.
Validation: actual FastAPI TestClient integration for upload → preprocess → analytics → sessions → navigation → mining → rules; transaction import → optimization → sampling → benchmark exports. Health, invalid requests, safe filenames, empty datasets and cancellation tested. TestClient's cross-thread wakeup hangs under this restricted sandbox; the same suite passes outside the sandbox. One upstream TestClient/httpx deprecation warning remains. Vite reports a non-failing bundle-size advisory for the chart/graph dependencies.
Limitations/next: jobs/mining results are session-local; benchmark/dataset files persist. No hard process isolation.

## Phase 7 — Frontend
Files: frontend/src/pages/*, components/*, hooks/useData.ts, services/api.ts, visualizations/Education.tsx, App.tsx, style.css.
Features: nine live views, neutral/blue responsive light/dark shell, actual analytics charts and request filters, local uploads/preprocessing, sessions, mining comparison/export, rules thresholds/search/sort, interactive directed graph, greedy/exact comparisons, benchmark charts/exports, sampling trials, five controlled educational walkthroughs, documentation.
Initial validation: TypeScript, ESLint, production build and eight client/render-state tests; the suite now contains 13 passing tests. Dependency advisory scan was addressed by updating Vitest and explicitly declaring Recharts' react-is peer; audit returned zero vulnerabilities.
Initial limitation: browser service initialization failed. This was resolved during the UI refinements below; focused browser checks subsequently passed. Broader automated browser coverage remains future work.

## Phase 8 — Final validation
Commands: .venv/bin/pytest -q; .venv/bin/ruff check backend scripts; npm run lint; npm run typecheck; npm test; npm run build. Local Uvicorn server health and built root checked by HTTP. Read README for reproducible setup, docs/ALGORITHMS.md for correctness/complexity and docs/SYLLABUS_MAPPING.md for official mapping.

Remaining work: full-month scalability, process memory profiling, disk-backed sessionization, persistent mining history and a broader automated browser regression suite. Focused manual browser and compact-layout checks were completed during later UI refinements.

Final data checks: overview status counts sum to 9,978 requests, HTTP errors remain present, navigation has observed edges, two real processed datasets are available, and all 90 benchmark rows reload from persistent storage.

Setup verification: the exact README command `pip install -e ".[dev]"` successfully built and installed LogScope; `pip check` reported no broken requirements. Preview server was used only for local HTTP checks and stopped after validation.

## UI/UX redesign — 30 November 2026
Replaced the flat dashboard hierarchy with a navy navigation rail, grouped navigation (Your data / Discover / Learn & compare), a three-stage analysis workflow, larger reading text, consistent spacing, clearer chart hierarchy and responsive light/dark layouts. Overview now emphasizes traffic rhythm, response health, ranked resources and actionable next steps; filters have explicit Apply and Reset controls. Dataset cards directly select a working dataset; preparation and advanced cleaning are separated. Mining uses explained algorithm cards, percentage support, tabbed results, readable summaries and verified agreement messages. Tables show percentages, milliseconds, readable memory sizes, meaningful column labels and expandable operation details. Algorithm Lab compares one workload at a time, with input/support/order selectors and experiment-specific fields. Incompatible transaction datasets receive an actionable explanation instead of a raw analytics error. Documentation renders safe headings, lists, tables and code instead of raw Markdown.

Validation: frontend typecheck, ESLint, tests and production build pass. Added tests for readable measurement formatting, actionable prerequisites, document rendering and escaping. Browser service is now available: verified real NASA overview, 404 filtering (48 requests), reset, actual three-algorithm mining (11 patterns at 10% support), result tab switching, dataset card selection, BMS guidance and theme switching. Responsive check at a 390px viewport showed no horizontal document overflow (375px content/client width); viewport restored afterward. This supersedes the earlier browser-service limitation for these checked flows. Full-month scalability and process-level memory profiling remain pending.

## Native-style UI refinement — 30 November 2026
User requested an Apple-inspired, smoothly curved interface with more restrained presentation and meaningful colour mapping. Replaced the navy rail with a quiet system-style sidebar, coloured navigation symbols, compact toolbar and direct page titles. Removed slogans, uppercase introductions and the repeated workflow strip. Overview now uses one integrated summary surface, a dominant request count, a labelled response-health ring, a quieter timeline, resource ranking and compact exploration links. Controls, panels, choices and segmented results follow a consistent radius scale. Motion uses short ease-out transitions with reduced-motion support. Mining strategies use stable per-method hues; HTTP status charts and table badges consistently map successful/client/server responses to green/orange/red. A compact navigation drawer replaces the scrolling mobile tab strip. Added docs/UI_DESIGN.md to preserve these decisions.

Validation: 13 frontend tests pass, including an added HTTP colour-semantics check; lint, TypeScript and production build pass. Browser inspected the real-data desktop overview and mining configuration; at a 390px viewport the navigation drawer opened and closed after selection, with document scroll width equal to viewport width (no horizontal overflow). No backend analytics or measured benchmark values were changed.
Final browser verification also covered the dark palette, restored light appearance, and reported no captured browser errors. Screenshots: results/ui-native-light.jpg and results/ui-native-dark.jpg. The existing local server and user-facing preview remain available.

## Brand icon refinement — 30 November 2026
Replaced the blue waveform with a custom monochrome SVG representing three log entries. The sidebar and favicon use the same vector asset at frontend/public/logscope.svg. No generated raster asset or new dependency is needed.

## Project report refresh — 1 December 2026
Added a consolidated academic report in Markdown and Word, with native source footnotes, measured NASA/BMS mining and sorting tables, a manageable exact-coverage comparison, sampling accuracy/speedup, architecture, UI/API details, syllabus mapping, reproducibility and explicit limitations. Tables were derived from existing JSON results, without rerunning or replacing benchmarks. Current backend and frontend tests were rerun: 71 and 13 pass, respectively. Added a documentation index and corrected stale top-level UI/browser-verification descriptions. The report explicitly records static-extension heuristic limitations and missing historical per-run hardware metadata.

Final report QA: the 12-page Word export was rendered with the bundled office runtime and every page inspected. Table wrapping and sampling-table pagination were corrected. Six native source footnotes and local documentation links pass structural checks. Benchmark JSON/CSV files were not modified.

## Local shell launcher — 2 December 2026
Added executable run.sh and standard-library scripts/manage.py with setup/start/run/stop/restart/status/build/logs/clear-cache commands. The launcher uses the configured .venv, reads .env as data without shell evaluation, and creates a default settings file only when absent. Server identity uses checkout cwd, the Uvicorn application argument and Linux kernel start time, supporting manually launched project instances while preserving unrelated servers. Startup is health-checked and serialized; port conflicts are rejected. SIGTERM shutdown has a bounded grace period before signalling the same process again. Cleanup targets known local caches without removing source data, results, environments or dependencies. Added host/port/venv options in backend/config.py, documented environment handling and Make targets, and isolated lifecycle/cache-safety tests. The production frontend is built on setup or explicitly with the build command (automatically if missing at start).

Launcher validation: all 79 backend tests pass, Ruff passes, and bash -n run.sh passes. Isolated tests cover .env parsing without shell evaluation, exported-variable precedence, restart/idempotent start, port conflicts, manual Uvicorn detection, unrelated-checkout protection, malformed-config shutdown, and cache/symlink preservation. A read-only status check reports that the current checkout server is stopped; no existing user server was stopped or restarted during this task.

## Documentation reader refinement — 2 December 2026
Replaced the raw document dropdown with a grouped, searchable topic library, descriptive document headers, estimated reading times and source labels. Added stable, duplicate-safe section anchors and an active contents index; heading discovery ignores fenced code. Wide screens use a sticky section rail, smaller screens a contents disclosure, and phones a scrollable topic strip. The architecture now has an accessible visual pipeline summary while its complete Mermaid definition remains available in a disclosure. Condensed the architecture introduction and removed duplicate reader titles. Dataset selection and completed job banners are hidden in Documentation; active jobs retain their controls. No analytics, datasets or benchmark results were changed.

Validation: all 15 frontend tests pass, including heading-anchor/fence handling, architecture-summary/source preservation and existing HTML/link escaping. ESLint and the TypeScript/production build pass (Vite retains its existing large-bundle warning). Browser checks covered topic search, document switching, an ECLAT section jump, light/dark appearance and a 390px phone viewport; document scroll width equalled client width (375px). Restored the default viewport and original dark appearance. Preview: results/documentation-reader.jpg. The existing healthy local server continues to serve the rebuilt frontend without a restart.

## Navigation graph connection focus — 2 December 2026
Added explicit edge selection: orange stroke/arrow/count, elevated and enlarged source/destination nodes, muted unrelated paths, and a readable full-path/count detail strip. The graph fits the selected endpoints, preserves dragged positions, and honours reduced-motion preferences. Clear selection, canvas-background clicks and Escape restore the overview; Enter/Space selects focused pages or edges. Existing node-based transition filtering remains available. Self-loops highlight one page; reversed edges remain distinct. Disabled graph deletion/reconnection so interaction cannot alter observed graph topology. Added scoped light/dark focus styles and documented interaction semantics in UI_DESIGN.md. No backend computations, source datasets or benchmark results were changed.

Validation: 19 frontend tests pass; new cases cover directed edge focus, both endpoints, self-loops, node adjacency, clearing focus and preservation of source counts/directions/positions. ESLint and TypeScript/production build pass; the existing Vite bundle-size warning remains. Browser verification on the uploaded Apache dataset confirmed mouse edge selection (one edge/two pages), Enter selection, Escape reset, node selection and dragging while retaining edge focus. Light/dark node contrast was checked; a 390px viewport had equal document/client widths (375px). Default viewport and dark appearance were restored. Screenshot: results/navigation-edge-focus.jpg. Existing local server serves the rebuilt frontend without restart.

## Implementation and viva guide — 2 December 2026
Added docs/VIVA_GUIDE.md and linked it from the project README and documentation index. The guide contains seven Mermaid definitions, 50 viva questions/answers, a presentation/demo sequence, code links, rationale and worked examples for sorting/sessionization, Apriori/ECLAT/FP-Growth, association rules, frequency/greedy/exact coverage and Monte Carlo sampled mining. It distinguishes parsing, structural URL normalization, behavioural filtering and DuckDB/session/navigation aggregation; documents retained errors/duplicates, NULL sizes, UTC storage, timeout boundaries, sequence ties and resource/measurement limitations. Synthetic teaching fixtures are explicitly separated from real saved experiments. No application behaviour, datasets or saved benchmark measurements were changed.

Guide validation: executed the standalone mining reproduction snippet and checked the shared fixture against all three implemented miners. Verified rule metrics/filtering, frequency/greedy/exact coverage values, sampling support error, both sort outputs, URL normalization and the 30/31-minute session-boundary example with bounded synthetic inputs. Confirmed balanced code fences, seven Mermaid blocks, 50 sequential questions and existence of all relative file-link targets. Mermaid definitions were structurally checked but not rendered in a Mermaid engine during this documentation-only task. The application test suite was not rerun because no executable application code changed.

## Header UI polish — 2 December 2026
Styled the existing "On-device" header context as a compact, theme-aware badge with a subtle accent marker. Updated the interface design notes; no application behavior or analytics changed.

## Dark header interaction polish — 2 December 2026
Added a restrained hover surface to header icon controls in dark mode so pointer feedback is consistent with the sidebar. Updated the interface design notes.

## Theme-aware keyboard focus — 2 December 2026
Made the existing keyboard focus ring use a theme-specific accent color for consistent visibility in light and dark appearance. Updated the interface design notes.
