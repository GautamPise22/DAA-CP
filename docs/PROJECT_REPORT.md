# LogScope Project Report

**Web Server Log Analytics and Frequent Pattern Mining Using Efficient Algorithmic Strategies**

Vishwakarma Institute of Technology, Pune

Course: Design and Analysis of Algorithms

Report updated: 1 December 2026

## Abstract

LogScope is a local algorithm-analysis application that transforms web server access logs into traffic statistics, approximate browsing sessions, frequent page itemsets, association rules, navigation transitions and page-coverage recommendations. Its core algorithms are implemented from scratch: Merge Sort, Randomized Quick Sort, Apriori, ECLAT, FP-Growth, frequency and greedy coverage selection, bounded exact Maximum Coverage, and randomized transaction sampling.

A real NASA prefix of 10,000 lines produced 9,978 valid requests and 971 behavioral sessions. All three miners agreed on 32 patterns at 5% support and maximum itemset size three. An independent 10,000-transaction BMS prefix yielded agreement on 36 patterns at 2% support under an explicitly increased validation budget. The saved benchmark set contains 90 configurations: 86 completed, two exact searches were rejected before enumeration and two Apriori configurations reached the default operation limit. Current verification passes 71 backend tests and 13 frontend tests. These findings establish a working academic prototype on bounded real subsets; full-month scalability remains unverified.

## 1. Problem statement and objectives

HTTP access logs show individual requests, but request totals alone do not explain which resources occur together within visits or how different algorithmic strategies handle the same workload. LogScope addresses this gap by separating general traffic analysis, ordered navigation and unordered itemset mining, then measuring the algorithms that support each task.

The objectives are to preserve valid HTTP records, construct reproducible approximate sessions, implement and cross-check independent mining strategies, compare exact and approximate page selection, and measure the speed–accuracy tradeoff of sampling. The scope is a local modular monolith suitable for bounded experiments on a laptop. Authentication, paid infrastructure, cloud queues and LLM integrations are not required.

## 2. Algorithmic background

Apriori uses level-wise candidate generation and the anti-monotonicity of support: a frequent itemset cannot contain an infrequent subset. The original association-rule work provides the classical baseline used here. [1]

ECLAT uses a vertical layout of transaction identifiers and explores itemset extensions by intersecting identifier sets. LogScope applies depth-first backtracking and support pruning, following the vertical mining strategy described by Zaki. [2]

FP-Growth compresses shared transaction prefixes into an FP-tree and recursively mines weighted conditional pattern bases. LogScope implements the tree, linked headers and conditional extraction directly rather than calling an existing mining library. [3]

These strategies solve the same bounded frequent-itemset problem but perform different work. Their original research results are background references; the measurements reported below come exclusively from this repository's implementations and datasets.

## 3. Datasets and preprocessing

### 3.1 NASA HTTP access logs

The Internet Traffic Archive provides NASA Kennedy Space Center server logs from July and August 1995. LogScope uses the first 10,000 raw lines from the July trace for the validated vertical slice. This is a chronological prefix, not a representative random sample of the month. [4]

| Preprocessing measure | Observed value |
| --- | --- |
| Raw lines examined | 10,000 |
| Valid parsed requests | 9,978 |
| Malformed records | 22 |
| Excluded from behavioral analysis | 5,525 |
| Requests retained for behavioral sessions | 4,453 |
| Distinct anonymized hosts | 933 |
| Distinct normalized endpoints | 817 |
| Behavioral sessions | 971 |
| Duplicate-record statistic | 0 |
| Raw subset size | 1,106,157 bytes |
| Saved preprocessing duration | 0.425 seconds |

The streaming parser supports Apache Common and compatible Combined formats, timezone-aware timestamps, missing response sizes and malformed-record counts. Cleaning normalizes repeated slashes and removes query strings by default. A salted hash replaces raw host names in parsed outputs. All valid records, including HTTP errors and static resources, remain in the Parquet analytics collection.

Behavioral filtering is separate. By default it admits HTTP 200–399 and excludes a configured set of common static extensions. This is a heuristic: extensions such as .xbm and .mpg are not in the current exclusion set and may still appear in mined itemsets. Requests that share an identical parsed signature are counted for duplicate statistics, not silently deleted.

### 3.2 BMS-WebView-1 transactions

An independent prefix of 10,000 integer transactions was acquired from SPMF's BMS-WebView-1 itemset dataset. It benchmarks the miners without depending on NASA parsing or host-based sessionization. Transaction-only datasets support mining, coverage and sampling; they do not provide HTTP traffic or ordered navigation evidence. [5]

Acquisition uses streamed downloads, explicit failure handling and validation. The source manifests record the URL, subset limit and SHA-256. Large raw and processed datasets are excluded from Git. The full checksums are retained in DATASETS.md and the local source manifests.

## 4. System architecture and implementation

The processing path is:

```text
Raw logs -> streaming parser -> normalized valid records -> Parquet -> DuckDB traffic analytics
                         -> behavioral filter -> custom sort -> sessions
Sessions -> ordered visits -> directed navigation transitions
         -> unique page sets -> mining -> association rules
                             -> coverage optimization
                             -> sampling trials
Algorithms -> benchmark engine -> persistent CSV and JSON
FastAPI -> React and TypeScript application
```

| Layer | Implementation | Responsibility |
| --- | --- | --- |
| Algorithm engine | Python standard library | Custom sorting, mining, rules, coverage and sampling |
| Pipeline | Python, PyArrow, Parquet | Stream parsing and batched storage; session preparation |
| Analytical storage | DuckDB | Parameterized queries over valid request records |
| API | FastAPI and Pydantic | Validated requests, result access and local jobs |
| Interface | React, TypeScript, Vite, Tailwind | Nine interactive views and shared controls |
| Visual analysis | Recharts and React Flow | Measured charts and observed navigation graphs |
| Verification | Pytest and Vitest | Algorithm, API and interface-state checks |

The writer flushes Parquet batches of 4,096 rows. Behavioral requests are held in memory for sorting, so this is not an external-memory sorting system. A dataset becomes available only after its metadata is published successfully. Sessions and transaction arrays are stored locally in JSON; benchmark rows persist in results/benchmarks.csv and results/benchmarks.json.

Expensive work uses one local worker thread, with at most three outstanding jobs including the running job. Queue wait is excluded from the execution timeout. Cancellation and resource limits are cooperative, not hard process isolation. Job history and mining results are held in bounded server memory and are lost on restart.

## 5. Sorting and sessionization

Stable recursive Merge Sort orders behavioral requests by host identifier, timestamp and original sequence. It counts comparisons and recursion depth. Randomized Quick Sort uses seeded pivots and three-way partitioning; it processes the smaller side immediately and uses an explicit stack to avoid excessive recursion. Original sequence is included in request keys to make timestamp ties deterministic even though generic Quick Sort is not stable.

After sorting, sessionization makes one pass. A new session begins when the host changes or inactivity is strictly greater than the configured 30-minute default. A gap of exactly 30 minutes stays in the same session. Ordered sessions preserve repeated page visits; mining transactions contain each page only once. Host-based sessions approximate browsing activity and must not be treated as verified individuals.

Merge Sort has T(n) = 2T(n/2) + O(n), giving O(n log n) time and O(n) auxiliary storage. Randomized Quick Sort has expected O(n log n) and worst-case O(n²) time; the implementation uses an O(log n) partition stack plus an O(n) returned copy. Sessionization is O(n) after sorting, excluding output storage.

## 6. Frequent itemsets and association rules

For N transactions and relative minimum support s, the required count is ceil(s × N). A transaction is treated as a set, so repeated visits do not inflate itemset support. Empty transactions remain in the denominator. The default maximum pattern size is three; a complete result means complete within that configured size bound.

| Miner | Core operation | Reported diagnostics |
| --- | --- | --- |
| Apriori | Prefix-compatible joins, subset pruning and containment scans | Generated/pruned candidates and database scans |
| ECLAT | Vertical transaction-ID intersections and recursive backtracking | Intersections, search nodes, pruned branches and depth |
| FP-Growth | Prefix-tree insertion and conditional-tree extraction | Tree nodes and conditional trees |

Apriori's support-counting work includes O(N × Ck × k) at level k, plus candidate joins and pruning. ECLAT's work depends on visited extensions and transaction-ID intersection costs. FP-Growth's work includes transaction ordering, initial tree construction and all conditional trees. All three may face exponentially many frequent itemsets; O(2^m) possible subsets alone is not a complete runtime analysis. Full pseudocode, worked examples and correctness arguments are provided in ALGORITHMS.md.

For disjoint nonempty page sets A and B, association rules use:

```text
Support(A union B) = count(A union B) / N
Confidence(A -> B) = count(A union B) / count(A)
Lift(A -> B) = Confidence(A -> B) / (count(B) / N)
```

The rule service requires a complete mining result, handles empty denominators and filters by confidence and lift. The API's support threshold is a fraction; the interface presents support and confidence as percentages. Co-occurrence is not evidence of visit order or causation.

## 7. Navigation, coverage and randomized sampling

Navigation edges count observed consecutive page transitions within ordered sessions. The interface supports node inspection, pan and zoom, entry/exit statistics and contiguous length-three sequences. Graph display caps do not change the transaction database or mining results.

Maximum Coverage selects at most K pages to reach the largest number of sessions containing at least one selected page. The frequency baseline ranks individual page popularity; greedy selection repeatedly chooses the largest gain among uncovered sessions; exact search enumerates feasible page combinations after checking the binomial combination budget.

For this monotone set-coverage objective, greedy achieves at least 1 - 1/e, approximately 63.2%, of optimal coverage. Optimization is NP-hard. Its decision version is NP-complete: reduce Vertex Cover by making one session per edge and one page per vertex, with a page covering its incident edges; covering every edge session with at most K pages is equivalent to a K-vertex cover. A selected page list is a polynomially verifiable certificate. Session coverage is a content-placement model, not actual HTTP cache hit rate.

Sampling draws transactions without replacement at 5%, 10%, 25%, 50% and 100%, using five reproducible trials by default. Each sampled miner is exact on its own sample, but its inferred full-dataset pattern family may contain false positives or misses. This is a Monte Carlo-style estimate. Randomized Quick Sort instead has Las Vegas behavior: correct output with randomized work.

## 8. Experimental methodology

Comparative algorithms receive identical inputs and parameters. Five timing executions use time.perf_counter_ns; the stored statistics are median, minimum and maximum time. Acquisition, loading and unrelated preprocessing are excluded from algorithm-only timing. A separate additional invocation uses tracemalloc for peak traced Python allocations, avoiding profiling overhead in timing samples.

Each row stores actual and requested input sizes, algorithm, dataset, support, seed, repeat counts, output size, operations and completion status. Requested sizes are not substituted for unavailable records. Memory values do not include all native allocations or total process RSS. The original rows do not record CPU model, operating-system build or a per-run timestamp, so they are not hardware-normalized performance evidence.

| Experiment | Configs | Completion outcome |
| --- | --- | --- |
| NASA mining: 250, 500, 971 sessions; 20%, 10%, 5% support | 27 | 27 complete |
| NASA sorting: 1,000, 5,000, 9,978 requests; five orders | 30 | 30 complete |
| NASA coverage: 250, 971 sessions; K = 3 | 6 | 4 complete; 2 rejected |
| BMS mining: 1,000, 5,000, 10,000 transactions; 10%, 5%, 2% support | 27 | 25 complete; 2 operation-limited |
| Total saved benchmark configurations | 90 | 86 complete; 4 non-complete |

The following tables summarize existing saved measurements; they were not regenerated during this documentation update. Current test results are reported separately in Section 11.

## 9. Measured results and discussion

### 9.1 NASA mining at 5% support

Input: 971 sessions; maximum itemset size three; minimum absolute count 49. All three independently implemented miners returned the same 32 itemsets and support counts.

| Algorithm | Median ms | Peak MiB | Patterns | Status |
| --- | --- | --- | --- | --- |
| Apriori | 57.522 | 0.420 | 32 | complete |
| ECLAT | 1.707 | 0.714 | 32 | complete |
| FP-Growth | 4.360 | 0.443 | 32 | complete |

ECLAT was faster than the other two implementations in this configuration. This observation is specific to the subset, support threshold and implementation; it does not establish a universal ranking.

### 9.2 Independent BMS mining

At 5% support, all miners completed on 10,000 transactions:

| Algorithm | Median ms | Peak MiB | Patterns | Status |
| --- | --- | --- | --- | --- |
| Apriori | 70.737 | 2.943 | 6 | complete |
| ECLAT | 13.109 | 4.765 | 6 | complete |
| FP-Growth | 25.611 | 3.448 | 6 | complete |

At 2% support, the default operation budget exposes a difference in computational work:

| Algorithm | Median ms | Peak MiB | Patterns | Status |
| --- | --- | --- | --- | --- |
| Apriori | — | — | — | operation_limit |
| ECLAT | 14.921 | 4.775 | 36 | complete |
| FP-Growth | 32.945 | 3.895 | 36 | complete |

Apriori reached its two-million-operation cap at both 5,000 and 10,000 transactions with 2% support. Its partial output is not a complete pattern family. A separate correctness validation explicitly raised the budget to ten million operations; all miners then completed and agreed on 36 patterns with count at least 200. That override is recorded in bms-validation.json and is not used to relabel the capped benchmark rows as successful.

### 9.3 Sorting at 9,978 requests

| Input order | Merge median ms | Quick median ms |
| --- | --- | --- |
| Real order | 43.882 | 68.557 |
| Shuffled | 48.231 | 63.818 |
| Sorted | 38.851 | 58.266 |
| Reverse sorted | 42.164 | 58.729 |
| Duplicate-heavy | 40.458 | 6.292 |

The input distribution changes observed work. These five cases support analysis of balanced merging, randomized partitions and duplicate handling. They do not replace asymptotic bounds or establish full-month performance.

### 9.4 Coverage on a small real-session subset

A separate manageable subset contained 30 real NASA sessions, each with at most three distinct pages. With K = 2 and 231 combinations, exact enumeration was feasible:

| Method | Covered / total | Coverage | Ratio to optimum |
| --- | --- | --- | --- |
| frequency | 17 / 30 | 56.67% | 1.00 |
| greedy | 17 / 30 | 56.67% | 1.00 |
| exact | 17 / 30 | 56.67% | 1.00 |

All three selected /shuttle/countdown/ and /shuttle/countdown/liftoff.html. Each reached 17 of 30 sessions, so no greedy advantage over the frequency baseline was observed in this subset. For the larger K = 3 benchmark inputs, exact solving was rejected at 1,633,355 and 14,686,780 combinations. No full-subset optimum or empirical approximation ratio is claimed for those rejected cases.

### 9.5 Sampling accuracy and speedup

The ECLAT sampling experiment used all 971 NASA sessions as the reference, 5% support, maximum itemset size three and seeds 42 through 46. Each row below is the mean of five completed trials:

| Sample | Precision | Recall | F1 | MAE pp | Speedup |
| --- | --- | --- | --- | --- | --- |
| 5% | 0.485 | 0.738 | 0.560 | 5.86 | 5.93x |
| 10% | 0.628 | 0.875 | 0.727 | 3.84 | 4.45x |
| 25% | 0.847 | 0.894 | 0.864 | 2.29 | 2.84x |
| 50% | 0.919 | 0.925 | 0.918 | 1.47 | 1.39x |
| 100% | 1.000 | 1.000 | 1.000 | 0.00 | 0.65x |

MAE is mean absolute relative-support error over the union of sampled and reference frequent patterns, with absent patterns assigned zero estimated support; it is displayed in percentage points (pp). It is not an error over every possible itemset. Precision, recall and F1 refer to pattern discovery, not request classification. Standard deviations and individual runtimes remain in validation.json.

Larger samples improved the mean F1 score in these trials. The 100% sample reproduced the exact pattern family with zero support error, but its mean speedup was below one; sampling should not be assumed to accelerate an equal-sized workload. The 5% sample was faster but had substantially lower precision, illustrating the measured accuracy–cost tradeoff.

## 10. Interface and API integration

The application contains Overview, Datasets, User Sessions, Pattern Mining, Association Rules, Navigation Graph, Cache Optimizer, Algorithm Lab and Documentation. Controls call the real backend, with loading, empty, validation and partial-result states. Dataset cards select actual processed datasets; incompatible transaction-only views explain the missing access-log evidence.

The current interface uses system typography, a neutral sidebar, curved surfaces, segmented result controls and short transitions with reduced-motion support. Blue indicates traffic and actions, purple pattern analysis, teal navigation, and orange experiments. HTTP results use green for successful responses, orange for client errors and red for server errors, always accompanied by text labels. A custom monochrome log-entry SVG is shared by the sidebar and favicon. The compact layout opens a navigation drawer rather than compressing all destinations into a scrolling strip.

The API exposes health and datasets; import, preprocessing and previews; traffic and session analytics; navigation; mining and results; rules; optimization; sampling; benchmarks and exports; job status/cancellation; and documentation. OpenAPI is available at /docs. Request values are validated, SQL values are parameterized and uploaded filenames are sanitized. Files remain local, and the service is intended to bind to 127.0.0.1.

## 11. Testing and validation

On 1 December 2026, the current backend suite passed 71 tests and the frontend suite passed 13 tests. The backend emitted one upstream TestClient/httpx deprecation warning. The latest application build, Python lint, ESLint and TypeScript checks previously passed during implementation; their commands remain reproducible below.

The checks cover malformed and compressed logs, timezone and missing-size handling, sorting against a reference, tied-time and timeout session boundaries, support semantics, rules, coverage feasibility/optimality on small cases, sampling, uploads, API integration, cancellation, escaping and readable interface states. Mining validation includes 25 seeded small random databases, four thresholds, four size caps and all three miners compared with exhaustive enumeration. Additional real-data agreement is stored for NASA and BMS.

Browser validation covered traffic filtering to 48 HTTP 404 records, reset, three-miner comparison, result tabs, dataset selection, BMS guidance, theme switching and a 390px navigation drawer with no horizontal document overflow. It is a focused manual check, not an automated exhaustive browser regression suite.

## 12. Alignment with the VIT DAA syllabus

The official syllabus supports asymptotic analysis and recurrences, divide and conquer, greedy/backtracking, NP-completeness, and randomized/approximation strategies. The mapping below identifies the implemented applications without claiming that every mining algorithm is explicitly listed in the syllabus. [6]

| DAA concept | Project contribution |
| --- | --- |
| Asymptotic analysis and recurrences | Complexity, measured work, Merge Sort recurrence |
| Divide and conquer | Merge Sort and Randomized Quick Sort |
| Backtracking | ECLAT extension search and support pruning |
| Greedy strategy | Marginal-gain Maximum Coverage |
| NP-completeness and reduction | Coverage decision version and Vertex Cover reduction |
| Randomization and approximation | Seeded pivots, sampling trials, greedy bound |

Dynamic programming is outside the initial implementation. A cost-aware 0/1 Knapsack extension is future work, not a completed module. Full algorithm explanations, examples and correctness arguments remain in ALGORITHMS.md and SYLLABUS_MAPPING.md.

## 13. Limitations and future work

Behavioral sorting, sessions and transactions are memory-resident and bounded by the default 100,000-line input limit. The full NASA collection has not been validated end to end. Host identity, inactivity timeout and static-extension filtering introduce modeling assumptions. Response sizes do not provide latency, browser, location or attack labels.

Mining may have exponential output growth, and a size-three cap restricts the reported family. Cooperative cancellation cannot instantly interrupt every native operation. Jobs and mining history are not persisted across server restarts. Python allocation tracing does not establish total laptop memory consumption. Repeated prefix timings and the missing per-run hardware metadata limit performance generalization.

Future work includes external-memory sorting/sessionization, persistent mining history, richer but configurable resource-type filtering, process-level memory measurement, full-month scalability experiments and an automated browser regression suite. Any extension must retain explicit failure states and independently checked algorithm outputs.

## 14. Reproduction and evidence files

From the repository root, install and run locally:

```sh
python -m venv .venv
.venv/bin/pip install -e '.[dev]'
cd frontend
npm ci
npm run build
cd ..
.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Acquire and process the actual sources, then use the generated dataset identifier:

```sh
.venv/bin/python scripts/download_datasets.py --dataset nasa --limit 10000
.venv/bin/python scripts/preprocess.py NASA_access_log_Jul95.first-10000.log --limit 10000
.venv/bin/python scripts/download_datasets.py --dataset bms --limit 10000
.venv/bin/python scripts/preprocess.py BMS1_itemset.txt.first-10000.txt --transactions
.venv/bin/python scripts/run_benchmarks.py DATASET_ID --sizes 250 500 971 --supports .2 .1 .05 --runs 5
.venv/bin/pytest -q
.venv/bin/ruff check backend scripts
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```

On Windows, use the corresponding .venv/Scripts executables. Existing raw files are not overwritten by the downloader. Environment options are described in .env.example; backend/config.py remains the configuration source. Default limits are 100,000 input lines, a 100 MiB upload, 120 seconds of cooperative job time, two million operations, 100,000 patterns and 100,000 exact combinations.

| Evidence | Repository location |
| --- | --- |
| Raw measurements and statuses | results/benchmarks.json and results/benchmarks.csv |
| NASA agreement, coverage and sampling | results/validation.json |
| BMS agreement and explicit validation budget | results/bms-validation.json |
| Dataset sources and checksums | docs/DATASETS.md and local source manifests |
| Correctness, pseudocode and complexity | docs/ALGORITHMS.md |
| Architecture and UI decisions | docs/ARCHITECTURE.md and docs/UI_DESIGN.md |
| Test suites | backend/tests and frontend/src/**/*.test.tsx or .test.ts |

## 15. Conclusion

LogScope connects a working log-processing pipeline to independently implemented algorithms and transparent experimental results. Agreement across three miners, exhaustive small-case validation and explicit resource-limit reporting provide stronger academic evidence than a dashboard alone. The bounded real-data results demonstrate different computational strategies and sampling tradeoffs while keeping full-scale performance and individual-user inference outside the validated claims.

## References

1. Rakesh Agrawal and Ramakrishnan Srikant. “Fast Algorithms for Mining Association Rules.” Proceedings of the 20th VLDB Conference, 1994, 487–499. [Source](https://www.vldb.org/conf/1994/P487.PDF)

2. Mohammed J. Zaki. “Scalable Algorithms for Association Mining.” IEEE Transactions on Knowledge and Data Engineering 12, no. 3 (2000): 372–390. [Source](https://www.cs.rpi.edu/~zaki/PaperDir/TKDE00.pdf)

3. Jiawei Han, Jian Pei and Yiwen Yin. “Mining Frequent Patterns without Candidate Generation.” SIGMOD, 2000. [Source](https://sigmodrecord.org/2000/06/07/mining-frequent-patterns-without-candidate-generation/)

4. Internet Traffic Archive. “NASA-HTTP: Two Months of HTTP Logs from the KSC-NASA WWW Server.” [Source](https://ita.ee.lbl.gov/html/contrib/NASA-HTTP.html)

5. Philippe Fournier-Viger. “SPMF Public Datasets,” BMS-WebView-1 itemset dataset. [Source](https://www.philippe-fournier-viger.com/spmf/index.php?link=datasets.php)

6. Vishwakarma Institute of Technology. Computer Engineering syllabus for 2025–26, DAA section, PDF pages 30–32. [Source](https://www.vit.edu/computer/wp-content/uploads/2026/01/3.-Syllabus-TY-Final-Year-BTech-2025-26_Ver-3_Modified.pdf)
