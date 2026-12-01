# LogScope — Implementation and Viva Guide

Prepared: 2 December 2026. This guide describes the code in this checkout. All small examples below are **synthetic teaching fixtures**, not measurements from NASA, BMS or the uploaded Apache dataset. No benchmark timings are invented here.

Open this file in a Markdown viewer with Mermaid support to see the diagrams. The fenced definitions remain readable in viewers without diagram support.

## Contents

1. [Project introduction and demo](#1-project-introduction-and-demo)
2. [Architecture and data flow](#2-architecture-and-data-flow)
3. [Parsing, cleaning and normalization](#3-parsing-cleaning-and-normalization)
4. [Sorting and sessionization](#4-sorting-and-sessionization)
5. [Aggregation and navigation](#5-aggregation-and-navigation)
6. [Why these algorithms?](#6-why-these-algorithms)
7. [Frequent itemset mining with worked examples](#7-frequent-itemset-mining-with-worked-examples)
8. [Association rules](#8-association-rules)
9. [Coverage optimization](#9-coverage-optimization)
10. [Monte Carlo sampling](#10-monte-carlo-sampling)
11. [Complexity and correctness](#11-complexity-and-correctness)
12. [Jobs, storage and reproducibility](#12-jobs-storage-and-reproducibility)
13. [Code map and verification](#13-code-map-and-verification)
14. [Viva questions and answers](#14-viva-questions-and-answers)
15. [Limitations, future work and revision sheet](#15-limitations-future-work-and-revision-sheet)

## 1. Project introduction and demo

### A 45-second answer

> LogScope is a local web-server log analytics and algorithm comparison application. It parses Apache Common or Combined access logs, normalizes resource paths, pseudonymizes hosts, and preserves valid requests for traffic analytics. A separate behavioural branch filters requests, uses our own Merge Sort or randomized Quick Sort, and groups requests into sessions. We implement Apriori, ECLAT and FP-Growth to discover frequent page sets, derive association rules, construct a directed navigation graph, compare coverage strategies, and evaluate sampling. The objective is to explain correctness and tradeoffs using reproducible experiments, rather than claim one algorithm always wins.

### What problem does it solve?

Raw access logs contain individual requests. It is difficult to answer “What happened?”, “Which resources appear together?” and “How do algorithm choices change cost?” by reading thousands of lines manually.

LogScope exposes three complementary views:

| View | Question | Input representation |
| --- | --- | --- |
| Request analytics | How many requests, errors and known response bytes occurred? | All valid parsed records |
| Behaviour analysis | Which resources occur together or consecutively? | Filtered sessions and their page sets |
| Algorithm experiments | How do strategies differ in runtime, operations, memory and output? | Identical bounded workloads per comparison |

### Suggested demonstration

1. Start the application with `./run.sh start`; show `./run.sh status`.
2. In **Datasets**, upload a supported `.log`, `.txt` or `.gz` file. Choose **Access logs**, a manageable record limit such as 10,000, and explain the cleaning/session settings before preprocessing.
3. Show parsed, malformed and filtered counts. These are different categories.
4. In **Overview**, inspect traffic and HTTP errors. Filter a status, then reset; explain that this does not rebuild sessions.
5. In **User Sessions**, explain ordered visits versus unique pages.
6. In **Pattern Mining**, compare all three miners with the same support and itemset-size bound. Confirm completion before comparing outputs. An empty result at a high support is valid.
7. In **Association Rules**, explain support, confidence and lift using one actual displayed rule, if one exists.
8. In **Navigation Graph**, click an edge. Orange indicates selection, the two endpoint pages become prominent, and the detail strip shows full paths and count. It does not indicate an HTTP error.
9. In **Cache Optimizer**, compare frequency and greedy coverage. Enable exact only on a manageable instance; a budget rejection is an explicit safeguard.
10. In **Algorithm Lab**, show repeated measurements or sampling. Explain actual input size, seed and measurement limits. Do not present a partial run as a complete comparison.

## 2. Architecture and data flow

### System architecture

```mermaid
flowchart TD
    Upload["Local log upload or raw file"] --> Parse["Streaming parser and URL normalization"]
    Parse --> Valid["All valid requests"]
    Parse --> Behaviour["Behavioural request filter"]
    Valid --> Parquet["Parquet batches with UTC timestamps"]
    Parquet --> SQL["DuckDB request aggregates"]
    Behaviour --> Sort["Custom Merge Sort or randomized Quick Sort"]
    Sort --> Sessions["Single-pass sessionization"]
    Sessions --> Ordered["Ordered visits including repeats"]
    Sessions --> Sets["Unique resource set per session"]
    Ordered --> Graph["Directed transitions and contiguous triples"]
    Sets --> Mining["Apriori / ECLAT / FP-Growth"]
    Mining --> Rules["Association rules"]
    Sets --> Coverage["Frequency / greedy / exact coverage"]
    Sets --> Sampling["Sampled mining evaluation"]
    SQL --> API["FastAPI service"]
    Graph --> API
    Mining --> API
    Rules --> API
    Coverage --> API
    Sampling --> API
    API --> UI["Local React dashboard"]
```

The backend is a **modular monolith**: one local application with separate modules for algorithms, pipeline, storage, analytics, jobs and benchmarks. The pure algorithm modules do not depend on the API or frontend. Their control object provides cancellation/resource checks without requiring HTTP.

### Processing is a background job

```mermaid
sequenceDiagram
    participant User
    participant UI as React UI
    participant API as FastAPI
    participant Worker as Local worker
    participant Store as Local storage
    User->>UI: Upload and choose preparation settings
    UI->>API: Import file
    API->>Store: Validate and save raw file
    API-->>UI: Raw filename
    UI->>API: Submit preprocessing
    API-->>UI: Job ID
    API->>Worker: Queue bounded work
    Worker->>Store: Parse, write records, build sessions
    loop Until terminal status
        UI->>API: Poll job ID
        API-->>UI: Progress and status
    end
    Worker->>Store: Publish metadata after success
    UI->>API: Refresh dataset catalog
    API-->>UI: Usable processed dataset
```

The diagram shows the logical successful flow. Failures, cancellation and resource limits produce explicit statuses; unsuccessful preprocessing writes a `FAILED` marker and does not publish usable dataset metadata.

## 3. Parsing, cleaning and normalization

### Supported input

Access logs must match the supported Apache Common/Combined structure. “Any file ending in `.log`” is not sufficient. Application stack traces, Apache error logs, arbitrary JSON logs and custom Nginx formats need another parser or conversion.

A synthetic example using a reserved documentation host:

```text
192.0.2.10 - - [01/Jul/1995:00:00:01 -0400] "GET /shop//item/?campaign=demo HTTP/1.0" 200 6245
```

| Field | Parsed meaning |
| --- | --- |
| Host | Converted to a salted host pseudonym |
| Timestamp | Timezone-aware Python datetime |
| Method | `GET` |
| Endpoint | `/shop/item/` with default query removal |
| Protocol | `HTTP/1.0` |
| Status | Integer `200` |
| Response bytes | Integer `6245` |
| Sequence | Original input-line index for deterministic ordering |

Implementation: [parser.py](../backend/pipeline/parser.py), functions `lines`, `parse_line`, `normalize_url`.

### What happens step by step?

1. Open plain text or gzip based on the `.gz` suffix. Read incrementally, with a 1 MiB per-line bound.
2. Match the supported record pattern. Parse date, request fields, status and response size.
3. Reject malformed records during preprocessing and increment `malformed_records`. A completely invalid dataset fails explicitly.
4. Normalize the URL path and replace the host with a pseudonym.
5. Append every valid record to a bounded Parquet output buffer.
6. Independently decide whether the same record belongs in the behavioural branch.
7. Flush Parquet every 4,096 valid records; the behavioural list remains in memory for custom sorting.

The input limit counts **raw lines examined**, including malformed ones. A 10,000-line limit therefore does not promise 10,000 valid requests. Upload validation also checks the first line, so a malformed first line can reject an upload before full preprocessing begins.

### Exact normalization rules

| Operation | Current behaviour | Example or consequence |
| --- | --- | --- |
| Collapse repeated path slashes | Yes | `/shop//item/` becomes `/shop/item/` |
| Remove query parameters | Yes by default; configurable | `/search?q=demo` becomes `/search` |
| Retain query when configured | Yes | With `remove_query=False`, `/search?q=demo` remains |
| Empty URL path | Becomes `/` | A URL with no path maps to the root path |
| Fragment | Not included in the resulting endpoint | `#section` does not identify a separate endpoint |
| Path case | Preserved | `/Help` and `/help` stay distinct |
| Trailing slash | Preserved | `/help` and `/help/` stay distinct |
| Percent decoding | Not performed | `%2F` is not automatically treated as `/` |
| Request method | Preserved as parsed | There is no automatic uppercasing step |
| Missing response size `-` | Stored as `None`/NULL | Unknown bytes are not invented |
| Timestamp | Parsed with its timezone offset; Parquet schema stores UTC | `00:00:01 -0400` represents `04:00:01 UTC` |
| Duplicate records | Counted, retained | Repeated requests still contribute to request counts and ordered visits |

This is **structural log normalization**, not numeric min–max scaling, z-score standardization or URL semantic equivalence detection. There is no stemming, page-content understanding or automatic “same page” inference.

Why remove queries? Tracking/query variants can fragment counts for the same path. Tradeoff: meaningful search terms or product IDs in queries can be merged. Use the configuration consciously. Collapsing slashes is also an assumption: some applications give unusual paths different meanings. The endpoint representation does not preserve an absolute URL's host, so multi-site separation is outside the current model.

### Host pseudonymization

The stored ID is the first 20 hexadecimal characters of `SHA256(local_salt + raw_host)`. The preprocessing salt is generated locally and stored under `datasets/processed/.host_salt`, allowing consistent grouping within that installation.

Do not call this guaranteed anonymization. Hosts are proxies for visitors, hashes are truncated, and resource paths may still contain personal information. Shared networks, bots and changing addresses affect visitor interpretation. Combined-log referrer and browser fields are accepted by the pattern but are not retained as analytics fields.

### Behavioural cleaning is separate from general analytics

Implementation: [cleaner.py](../backend/pipeline/cleaner.py), function `behavioral`.

By default, the behavioural branch accepts status codes **200–399** and excludes paths with known static-resource extensions such as `.png`, `.gif`, `.css` and `.js`. The status set and static exclusion are configurable.

```mermaid
flowchart TD
    Record["Raw record"] --> Valid{"Valid supported record?"}
    Valid -- No --> Malformed["Count malformed; skip"]
    Valid -- Yes --> Stored["Store in general request records"]
    Stored --> Status{"Allowed behavioural status?"}
    Status -- No --> GeneralOnly["Keep for general analytics only"]
    Status -- Yes --> Static{"Excluded static extension?"}
    Static -- Yes --> GeneralOnly
    Static -- No --> Behaviour["Keep for behavioural sorting and sessions"]
```

For example, a valid `404 /missing` remains visible in Overview while being excluded from behavioural sessions by default. A valid `200 /logo.png` is also retained in traffic analytics but excluded from the default behavioural branch.

Important limitations: this is extension-based filtering, not proof that a resource is an HTML page. `.xbm` and `.mpg` are not in the current static exclusion set. HTTP 3xx redirects are included in the default accepted behavioural range; the implementation's “successful” category means 200–399.

The preprocessing duplicate count groups normalized stored fields, excluding input sequence. Query removal can therefore cause different raw query variants to appear identical in this report. The system reports that count but does not delete those records.

## 4. Sorting and sessionization

### Why sort before creating sessions?

Logs are not assumed to be grouped by host or perfectly ordered. Session creation needs a deterministic chronological stream for each pseudonymous host.

The sorting key is:

```python
(host_id, timestamp, sequence)
```

`sequence` resolves equal timestamps using the original file order. Sessionization rejects input if this full key decreases.

### Stable Merge Sort

**Why selected:** predictable `O(n log n)` runtime, a clear divide-and-conquer recurrence, and stability. It is the default preparation sorter.

**Implementation:** [merge_sort.py](../backend/algorithms/sorting/merge_sort.py). Copy the input list, allocate one scratch array, recursively divide half-open intervals, and merge using two pointers. On equal keys, select the left element first. Record comparisons and recursion depth.

**Synthetic example:**

```text
[7, 2, 5, 1]
→ [7, 2] | [5, 1]
→ [7] [2] | [5] [1]
→ [2, 7] | [1, 5]
→ [1, 2, 5, 7]
```

**Correctness idea:** each recursive half is a sorted permutation. Repeatedly taking its smallest remaining head produces a sorted permutation of the whole interval. Left-first ties preserve stability.

**Tradeoff:** auxiliary array storage is `O(n)`; this is an in-memory sorter, not an external-memory sorting system.

### Seeded randomized three-way Quick Sort

**Why selected:** compare a different divide-and-conquer strategy and demonstrate Las Vegas randomization: pivots affect work, while a completed result remains correctly sorted.

**Implementation:** [randomized_quicksort.py](../backend/algorithms/sorting/randomized_quicksort.py). Use `Random(seed)` with default seed 42, choose a pivot, and partition into `< pivot`, `= pivot`, and `> pivot`. Continue on the smaller side and store the larger side on an explicit stack.

```text
Input: [2, 7, 2, 1, 5]
Illustrative pivot 2: [1] | [2, 2] | [7, 5]
Right partition with pivot 5: [5] | [7]
Result: [1, 2, 2, 5, 7]
```

These pivots illustrate the method; they are not a claim about the exact sequence drawn by seed 42.

Expected time is `O(n log n)`, worst-case time `O(n²)`. The explicit stack is `O(log n)`, but this implementation also copies the caller's input, so total extra storage includes an `O(n)` list. The generic sorter is not stable. In preprocessing, the sequence component makes tied request ordering deterministic.

Three-way partitioning benefits repeated keys; because preprocessing includes a unique sequence tie-breaker, its full keys do not have the same duplicate-heavy structure as a controlled duplicates benchmark.

### Single-pass sessionization

**Why selected:** once records are sorted by host/time/sequence, session boundaries require only a scan rather than repeated searching.

Implementation: [sessionizer.py](../backend/pipeline/sessionizer.py), functions `sessionize` and `finish`.

A new session begins when the host changes or the gap from that host's previous retained request is **strictly greater** than the configured timeout, default 30 minutes. Exactly 30 minutes stays in the same session. This is an inactivity gap, not a fixed maximum session duration.

```text
Same host, retained requests:
10:00 /home
10:10 /products
10:40 /home       gap = 30 minutes → same session
11:11 /checkout   gap = 31 minutes → new session

Session 1 pages:        [/home, /products, /home]
Session 1 unique_pages: [/home, /products]
Session 1 duration:     40 minutes
Session 2 pages:        [/checkout]
```

Filtering occurs before this scan, so excluded requests do not extend behavioural sessions. The scan itself is `O(n)` plus output construction. Building `unique_pages` also performs set creation and sorting within each session.

### Two representations, two meanings

```mermaid
flowchart LR
    S["One behavioural session"] --> Ordered["Ordered: A, B, A, C"]
    S --> Unique["Unique set: A, B, C"]
    Ordered --> Navigation["A to B; B to A; A to C"]
    Unique --> Mining["A, B and C each count once in support"]
```

Do not deduplicate the ordered list before navigation. Do not count repeated visits multiple times in one transaction's itemset support.

## 5. Aggregation and navigation

Aggregation means combining many records into a smaller summary using a defined key and operation. Normalization changes each record's representation; aggregation combines records. They occur at different stages.

### Request aggregation using DuckDB

Implementation: [queries.py](../backend/analytics/queries.py), function `overview`.

DuckDB reads Parquet, applies optional parameterized filters, materializes the filtered records as a temporary table, then computes:

| Output | Aggregation |
| --- | --- |
| Total requests | `COUNT(*)` |
| Distinct hosts/endpoints | `COUNT(DISTINCT ...)` |
| Known transferred bytes | `COALESCE(SUM(response_bytes), 0)` |
| Response categories | Counts for 200–399, 400–499 and 500+ |
| Traffic timeline | Group by UTC date plus truncated hour |
| Hour-of-day profile | Group by UTC hour across dates |
| Methods/statuses | Group by method or exact status code |
| Top resources | Endpoint frequency; top 25 |
| Top hosts | Pseudonymous host frequency; top 10 |
| Response sizes | Unknown, below 1,024 bytes, 1,024–102,399 bytes, at least 102,400 bytes |

Known-byte sums ignore NULL sizes; zero can mean no known bytes, not proof that every response had zero bytes. Category percentages divide by all filtered requests. A 1xx record contributes to total requests but not to the three listed 200+ categories, so they need not always sum to 100%.

A simplified form of the timeline query is:

```sql
SELECT date_trunc('hour', timestamp) AS hour_bucket, COUNT(*) AS requests
FROM logs
GROUP BY hour_bucket
ORDER BY hour_bucket;
```

The actual implementation formats the bucket label for the UI. A timeline bucket such as `1995-07-01 04:00` differs from the hour-of-day bucket `4`, which combines that hour across dates.

**Synthetic example:** three valid records in one hour, two with status 200 and one 404, and known sizes 100, 200 and 50 bytes give 3 requests, 350 known bytes, 66.67% in the 200–399 category and 33.33% client errors. Behavioural results use only records accepted by their separate filter.

### Session aggregation

`session_statistics` reads preprocessed sessions and uses counts/means to compute total sessions, average duration, average retained requests, entry/exit page rankings and session-length distribution.

Overview request filters **do not** recompute these sessions. Session statistics continue to describe the full preprocessed behavioural dataset. To change the timeout or behavioural filter, prepare a new dataset with that configuration.

### Directed navigation aggregation

For each ordered session `[A, B, A, C]`, the code counts adjacent pairs using `zip(pages, pages[1:])`, producing `A→B`, `B→A`, `A→C`. For `[A, A, B]`, it includes `A→A` and `A→B`. Edges count observed occurrences, not distinct sessions or probabilities.

Across synthetic sessions `[A,B,A,C]` and `[A,B]`:

- `A→B` has count 2; `B→A` and `A→C` have count 1 each.
- Node A has 3 visits, B has 2, and C has 1.
- Contiguous triples are `[A,B,A]` and `[B,A,C]`; these are not arbitrary non-contiguous subsequences.

The graph chooses the most visited pages, defaults to 15 nodes, permits at most 40, and displays at most 100 edges between selected pages. It returns the top 20 contiguous triples separately. Display limits do not change stored sessions or mining input.

## 6. Why these algorithms?

The selection creates meaningful comparisons for the same tasks and connects the project to DAA strategies.

| Algorithm or method | Reason for selection | Why it is not the only choice |
| --- | --- | --- |
| Merge Sort | Stable, predictable sorting baseline | Needs auxiliary storage |
| Randomized Quick Sort | Seeded randomized divide and conquer; duplicate-aware partitioning | Worst case remains quadratic; not generically stable |
| Session scan | Linear pass after sorting | Depends on host and timeout assumptions |
| Apriori | Explainable level-wise mining and anti-monotone pruning | Candidate generation and repeated scans can dominate |
| ECLAT | Vertical TID sets, intersections and depth-first backtracking | Dense intersections and frequent output can be expensive |
| FP-Growth | Prefix compression and conditional mining | Compression depends on shared prefixes; conditional trees still cost work |
| Association-rule enumeration | Converts frequent sets into interpretable directional metrics | Many rules can be generated; association is not causation |
| Frequency coverage | Simple popularity baseline | Redundant popular pages can cover the same sessions |
| Greedy coverage | Accounts for uncovered sessions; approximation guarantee | Does not always find the optimum |
| Exact coverage | Certifies optimum on small cases | Combinatorial explosion requires a budget |
| Monte Carlo sampled mining | Studies speed–accuracy tradeoffs against exact full-data reference | Can miss patterns or add false positives |
| DuckDB SQL aggregates | Reliable local analytical operations over Parquet | Database grouping is library functionality, not a custom DAA implementation |

**Why three miners?** Apriori scans horizontal transactions, ECLAT intersects vertical ID sets, and FP-Growth compresses shared paths. Comparing independently implemented algorithms tests agreement and reveals representation-dependent costs. ECLAT is the API default; the project does not establish that it is universally fastest.

**Why not only built-in sorting or a mining library?** The educational objective is to implement the core strategies and expose their operations. The application still uses standard sets, dictionaries, counters, iteration utilities and storage libraries. Do not claim that every supporting operation or database engine was built from scratch.

**Why not machine learning or dynamic programming?** The current questions are exact support counting, ordering, navigation and bounded coverage. Learned prediction and cost-aware knapsack are different tasks. Dynamic programming is a possible future extension, not an implemented contribution.

## 7. Frequent itemset mining with worked examples

### Shared synthetic transaction fixture

Use this fixture for all three miners and the rule examples:

| Transaction | Unique items |
| --- | --- |
| T1 | A, B, C |
| T2 | A, B |
| T3 | A, C |
| T4 | B, C |
| T5 | A |

`N = 5`, `min_support = 0.4`, so `min_count = ceil(0.4 × 5) = 2`.

Support is the **fraction of transactions containing the entire itemset**. All items must occur in the same transaction. Duplicate items within one transaction count once; separate identical transactions remain separate transactions. Empty transactions remain in the denominator.

Expected exact counts:

| Itemset | Count | Support | Frequent? |
| --- | --- | --- | --- |
| A | 4 | 0.8 | Yes |
| B | 3 | 0.6 | Yes |
| C | 3 | 0.6 | Yes |
| AB | 2 | 0.4 | Yes |
| AC | 2 | 0.4 | Yes |
| BC | 2 | 0.4 | Yes |
| ABC | 1 | 0.2 | No |

All completed miners should return the same six frequent sets under the same size bound.

### Apriori: level-wise candidate generation

Implementation: [apriori.py](../backend/algorithms/mining/apriori.py).

1. Convert each transaction to a set through the shared mining wrapper.
2. Count singleton occurrences; retain A, B and C.
3. Sort the previous frequent frontier canonically and join sets sharing a prefix.
4. Prune a candidate if any immediate subset is absent from the previous frontier.
5. Scan transactions and count candidate containment.
6. Emit frequent candidates and repeat until the frontier is empty or the size bound is reached.

For the fixture, pairs AB, AC and BC each count 2. ABC survives subset pruning because every pair is frequent, but its actual count is only 1, so it is rejected by counting.

This distinction matters: **having frequent subsets is necessary, not sufficient**, for an itemset to be frequent. For a contrasting fixture `ABC, AB, AC` at count threshold 2, BC is infrequent; ABC can be pruned before a triple support scan.

```mermaid
flowchart TD
    Count["Count frequent singletons"] --> Join["Join frequent sets with a shared prefix"]
    Join --> Prune["Remove candidates with an infrequent subset"]
    Prune --> Scan["Count surviving candidates in transactions"]
    Scan --> Keep["Emit candidates meeting the threshold"]
    Keep --> More{"Another permitted level?"}
    More -- Yes --> Join
    More -- No --> Done["Return counts and status"]
```

**Why correct:** if X is a subset of Y, every transaction containing Y contains X; therefore `support(Y) ≤ support(X)`. Pruning supersets of an infrequent set cannot discard a frequent answer.

**Recorded statistics:** generated/pruned candidates, database scans, operations and emitted itemsets. It remains useful as a transparent baseline even when another strategy is faster.

### ECLAT: vertical sets and backtracking

Implementation: [eclat.py](../backend/algorithms/mining/eclat.py).

Build an item-to-transaction-ID index:

```text
A → {1, 2, 3, 5}
B → {1, 2, 4}
C → {1, 3, 4}

AB  → intersection(A, B)  = {1, 2} → count 2
AC  → intersection(A, C)  = {1, 3} → count 2
BC  → intersection(B, C)  = {1, 4} → count 2
ABC → intersection(AB, C) = {1}    → count 1; prune
```

The recursive search keeps a prefix and a canonically ordered suffix. It emits the current extension, intersects with later suffix items, retains frequent intersections, recursively explores those extensions, then returns to try the next branch. Using only later items avoids generating AB and BA as different itemsets.

**Why correct:** the current prefix's TID set is exactly the transactions containing it; intersection computes the extended set's exact support. Support pruning follows anti-monotonicity.

**Recorded statistics:** intersections, search nodes, pruned branches and recursion depth. The implementation uses Python sets, not compressed bitmaps. There is no claim that each intersection takes constant time.

### FP-Growth: shared prefixes and conditional trees

Implementation: [fp_growth.py](../backend/algorithms/mining/fp_growth.py).

1. Count frequent items.
2. Remove infrequent items from each path.
3. Order path items by decreasing frequency, using lexical ties.
4. Insert weighted paths into a shared prefix tree.
5. Connect nodes for the same item through header links.
6. Follow header links to collect weighted ancestor paths, build conditional trees, and recurse.

For the fixture, order A before B before C. The initial tree can be represented as:

```mermaid
flowchart TD
    Root["Root"] --> A["A: 4"]
    Root --> Broot["B: 1"]
    A --> BunderA["B: 2"]
    A --> CunderA["C: 1"]
    BunderA --> CunderAB["C: 1"]
    Broot --> CunderB["C: 1"]
```

For C, the weighted ancestor paths are `AB:1`, `A:1`, `B:1`. They imply conditional support A:2 and B:2, producing AC and BC. ABC still has count 1 and is excluded.

**Why selected:** repeated transaction prefixes can share storage instead of repeatedly enumerating Apriori-style candidate frontiers.

**Why correct:** prefix counts preserve path multiplicities; weighted conditional bases represent exactly the earlier items co-occurring with the selected suffix. A fixed item order gives a unique decomposition of patterns.

**Recorded statistics:** tree nodes, conditional trees, operations and frequent itemsets. FP-Growth avoids explicit Apriori candidates, but it does not eliminate exponential output or guarantee low memory.

### Shared mining behaviour

[common.py](../backend/algorithms/mining/common.py) validates support, converts transactions to `frozenset`, computes the ceiling threshold, collects canonical itemsets and records status/statistics. The default maximum itemset size is 3. The HTTP request schema permits sizes 1–10; the underlying pure wrapper accepts 1–20 or `None`.

`status="complete"` means complete **within the configured maximum size**. It does not imply that larger frequent sets do not exist. Empty input emits no patterns. Cancellation, timeout, operation limits and pattern limits are reported explicitly.

## 8. Association rules

Implementation: [association_rules.py](../backend/algorithms/mining/association_rules.py).

For every frequent union U with at least two items, enumerate every nonempty proper subset A, set `B = U − A`, calculate metrics, filter by confidence/lift, then sort by decreasing lift and confidence.

```text
support(A → B)    = count(A ∪ B) / N
confidence(A → B) = count(A ∪ B) / count(A)
lift(A → B)       = confidence(A → B) / support(B)
```

Using the shared fixture, for **B → C**:

- Support = `2/5 = 0.4`.
- Confidence = `2/3 ≈ 0.6667`.
- Lift = `(2/3)/(3/5) = 10/9 ≈ 1.1111`.

Interpretation: two of the five transactions contain both items; among B-containing transactions, two thirds also contain C. Their co-occurrence is above the independence baseline in this fixture. It does not prove that visiting B caused visiting C or that C came later.

For **A → B**, confidence is `2/4 = 0.5`, but lift is `0.5/0.6 ≈ 0.8333`. With default minimum lift 1, this rule is filtered out even though it meets default confidence 0.5.

Rule generation requires a completed mining job through the API. Partial mining can omit the subset counts needed for valid rules. Itemset rules describe co-occurrence; directed navigation edges describe observed order. These are different meanings of an arrow.

## 9. Coverage optimization

### What is optimized?

Choose at most K resources to maximize the number of sessions containing at least one chosen resource:

```text
S(page) = set of session IDs containing page
coverage(P) = size(union of S(page) for page in P) / total_sessions
constraint: size(P) ≤ K
```

Implementation: [coverage.py](../backend/algorithms/optimization/coverage.py), with thin frequency/greedy/exact entry-point modules.

This is **Maximum Coverage**. The UI's cache-optimizer interpretation models potential session reach, not a functioning HTTP cache or measured hit rate.

### A separate synthetic fixture

```text
S(A) = {1, 2, 3}
S(B) = {2, 3, 4}
S(C) = {4, 5}
K = 2

Equivalent transactions:
T1={A}, T2={A,B}, T3={A,B}, T4={B,C}, T5={C}
```

### Individual-frequency baseline

Rank pages by individual session frequency, with lexical tie-breaking, and take the first K. A and B each cover 3 sessions, so it chooses A then B. Their union is `{1,2,3,4}`: **4/5 = 80%**.

**Why selected:** a simple reference for whether extra optimization effort improves coverage. Its weakness is overlap: individually popular pages can reach the same sessions.

### Greedy marginal-gain coverage

At each step choose the unselected page with the largest number of currently uncovered sessions.

1. Choose A, reaching `{1,2,3}`.
2. B adds only `{4}`; C adds `{4,5}`.
3. Choose C, reaching all five sessions: **100%**.

The implementation maintains `covered`, recomputes set differences, breaks ties lexically, and stops early when no positive gain remains.

**Why selected:** the objective is monotone and submodular—adding a page cannot reduce coverage, and its extra benefit decreases as more sessions are covered. Under the cardinality constraint, standard greedy obtains at least `1 − 1/e ≈ 63.2%` of optimal coverage when the selections complete without resource interruption.

Proof sketch: if OPT uses K pages, one of them covers at least `1/K` of the remaining gap to OPT. Greedy gains at least that much. After K choices, the uncovered gap is at most `(1−1/K)^K OPT ≤ OPT/e`. For K=0, selecting nothing is optimal.

### Exact enumeration

Set `q = min(K, number_of_pages)`. Enumerate every q-page combination and evaluate its union. Exactly q suffices because adding pages cannot reduce coverage, so any smaller feasible solution can be padded.

For the fixture, evaluate AB, AC and BC. AC covers five sessions and is optimal. Before enumeration, the implementation calculates `binomial(m,q)` and rejects requests above the default 100,000-combination budget.

**Why selected:** supplies an exact reference on manageable instances. Greedy matching exact on one dataset does not prove greedy is always exact. The observed approximation ratio is `greedy_count / exact_count`; the theoretical bound concerns the whole problem class.

### Why is exact coverage difficult?

The decision version asks whether at most K page sets cover at least B sessions. A page list is a polynomially verifiable certificate. For a Vertex Cover reduction, make one session per graph edge and one page per vertex; that page contains sessions for its incident edges. With `B = number_of_edges`, covering every session with K pages is equivalent to selecting a K-vertex cover. The decision problem is NP-complete; the optimization problem is NP-hard.

## 10. Monte Carlo sampling

Implementation: [monte_carlo.py](../backend/algorithms/randomized/monte_carlo.py).

**Why selected:** measure how reducing the mining workload changes discovered patterns and runtime, using exact full-data mining as the reference.

1. Mine the full transaction collection first. If the reference is incomplete, do not claim an exact comparison.
2. For each fraction, draw `max(1, round(N × fraction))` transactions without replacement, unless the collection is empty.
3. Use seed `seed + trial`; default base seed 42. The same trial index reuses that seed across fractions.
4. Mine the sample at the same relative support and itemset-size bound.
5. Compare pattern sets and relative supports with the full-data result.
6. Aggregate completed trials per fraction using means and sample standard deviations.

```mermaid
flowchart TD
    Full["Full transactions"] --> Exact["Exact full-data mining reference"]
    Full --> Sample["Seeded sample without replacement"]
    Sample --> Mine["Exact mining within the sample"]
    Exact --> Compare["Compare pattern sets and support estimates"]
    Mine --> Compare
    Compare --> Metrics["Precision, recall, F1, support error and speedup"]
    Metrics --> Trials["Mean and standard deviation across completed trials"]
```

Definitions:

```text
TP = patterns found in both full and sampled frequent families
precision = TP / number_of_sampled_patterns
recall    = TP / number_of_full_patterns
F1        = 2 × precision × recall / (precision + recall)
speedup   = full_mining_elapsed_ns / sampled_mining_elapsed_ns
```

Mean absolute support error is computed over the union of discovered full/sample frequent patterns. Missing patterns are assigned support zero for this metric. It is not an error over all possible itemsets, and zero does not prove a missing pattern actually had zero support.

### Worked sampling example

From the shared five-transaction mining fixture, take the **illustrative chosen sample** `{AB, BC}`. This example does not claim that default seed 42 draws those exact transactions.

At support 0.4, the sample threshold is `ceil(0.4 × 2) = 1`. It finds A, B, C, AB and BC, but misses AC. Compared with the six full-data frequent patterns:

- TP=5, false positives=0, false negatives=1.
- Precision=1, recall=5/6, F1=10/11 ≈ 0.9091.
- Sample supports are A=0.5, B=1, C=0.5, AB=0.5, BC=0.5; missing AC is estimated as zero for the metric.
- Mean absolute support error is `(0.3+0.4+0.1+0.1+0.4+0.1)/6 ≈ 0.2333`.

A smaller sample can also produce false positives by making a globally infrequent pattern frequent within the sample. A 100% sample is a permutation of the full collection, so completed runs should agree on counts. This does not imply identical runtime or a speedup of exactly 1.

**Las Vegas versus Monte Carlo:** randomized Quick Sort retains exact completed answers while runtime varies. Sampled mining estimates full-data discoveries and may be wrong about that full-data family. Mining inside the selected sample is still exact when complete.

No formal finite-sample error-probability guarantee is implemented. Speedup excludes sampling/loading overhead and does not describe the complete application. The current sampling feature also pays for a full exact reference, so it is an evaluation tool, not an established end-to-end acceleration service.

## 11. Complexity and correctness

Let n be retained requests to sort, N the number of transactions, m distinct items, L total transaction memberships after per-transaction deduplication, Ck the number of size-k candidates, P the output pattern count, and q=min(K,m).

| Method | Time explanation | Space or qualification |
| --- | --- | --- |
| Merge Sort | `T(n)=2T(n/2)+O(n)=O(n log n)` | `O(n)` scratch/input copy plus `O(log n)` recursion |
| Randomized Quick Sort | Expected `O(n log n)`, worst `O(n²)` | `O(log n)` explicit stack plus `O(n)` input copy |
| Session scan | `O(n)` after sorting | Output pages/session data; per-session unique-page sorting adds work |
| Apriori | Singleton work `O(L)`; level-k containment can cost `O(N × Ck × k)`, plus joins/pruning | Candidate frontier and stored input/output; exponential worst case |
| ECLAT | Build index `O(L)` plus all visited TID intersections and suffix handling | Vertical sets, live recursive intersections and output; exponential worst case |
| FP-Growth | Counts and tree insertion plus per-path ordering and all conditional-tree work | Initial/conditional trees, links, recursion and output; exponential worst case |
| Rules | Per union U, enumerate `2^|U|−2` nontrivial splits, plus metric work and sorting | Generated rules are accumulated before the return limit |
| Frequency coverage | Conservative `O(L + m log m + K N)` | Page-to-session index plus covered IDs |
| Greedy coverage | Conservative `O(L + K m N)` | Page-to-session index plus covered IDs |
| Exact coverage | Conservative `O(L + binomial(m,q) × q × N)` | Index, current combination and union |
| Navigation aggregation | Scan session visits/pairs/triples, then rank distinct counts | Counters for observed pages, pairs and triples |
| Sampling | Full mining + each sample's selection/mining/comparison + aggregation | Full collection, reference, samples and mined results |

For Python set intersections, expected work depends on the smaller set's size; do not state that an intersection costs O(1). Sorting suffixes, paths or results adds overhead. The table gives useful explanatory bounds, not exact instruction counts or hardware predictions.

With m frequent items, as many as `2^m−1` nonempty itemsets can be frequent. An algorithm cannot emit an exponential-sized answer in universally polynomial total time. Bounds, support thresholds and explicit partial statuses are therefore part of the implementation.

### What correctness evidence means

- Sorting: outputs should be ordered permutations with the documented stability/tie behaviour.
- Mining: completed miners should match exact small-fixture support counts under identical settings.
- Rules: verify formulas from counted subsets, not just the number of emitted rules.
- Coverage: compare greedy/frequency union counts with exact enumeration on small cases.
- Sampling: verify metrics against known full/sample families and 100% agreement.
- Pipeline: check malformed input, timezone offsets, query stripping, static filtering, timeout boundaries and deterministic order.

Tests provide evidence for checked cases; they do not prove every input or establish full-month scalability.

## 12. Jobs, storage and reproducibility

### Persistent versus temporary state

| State | Location/lifetime |
| --- | --- |
| Raw uploads | Local `datasets/raw/` |
| Parsed access records | Processed dataset's `records.parquet` |
| Sessions | Processed dataset's `sessions.json` |
| Imported SPMF transactions | Processed dataset's `transactions.json` |
| Preparation settings/report | Processed dataset's `metadata.json` |
| Host salt | Local processed-data directory's `.host_salt` |
| Saved benchmark rows | `results/benchmarks.json` and CSV |
| Jobs and mining run results | Server memory; lost on restart |
| Application settings | `.env` read by launcher; defaults in `backend/config.py` |
| Python dependencies | `.venv`, separate from `.env` |

Each preparation creates a new dataset ID. Metadata is published only after preparation succeeds, keeping failed partial datasets out of the usable catalog. This is a local publication protocol, not a distributed transaction system or a guarantee against every disk-failure scenario.

### Bounds and cancellation

The worker pool has one worker and allows at most three outstanding queued/running jobs together; it retains a bounded job history. Work checks a shared `Control` object for cancellation, elapsed time and counted operations. Defaults include 120 seconds, 2,000,000 control operations and 100,000 emitted patterns. Preprocessing defaults to at most 100,000 raw lines; uploads default to 100 MiB.

These controls are cooperative. They do not immediately interrupt every native operation or blocking read. The worker keeps synchronous CPU work outside the API event loop but does not create hard process isolation or guarantee parallel CPU speedup.

A progress bar reaching its terminal state is not evidence of a successful result: inspect the status, error and output restrictions.

### Fair benchmarking

Implementation: [engine.py](../backend/benchmarks/engine.py).

- Compare algorithms on the same selected input prefix and configuration.
- Record requested and actual size; asking for more rows does not create data.
- Repeat timing runs and record median/min/max; operation statistics are descriptive counts, not hardware instructions.
- Run a **separate** `tracemalloc` execution for memory so its instrumentation does not distort the timing runs.
- Retain rejected/limited outcomes instead of treating them as successful timings.
- Sorting benchmarks can use real, shuffled, sorted, reverse or explicitly controlled duplicate-heavy orders; label those transformations.
- Persist rows with settings, seeds, statuses and available statistics.

`tracemalloc` measures traced Python allocations, not total process RSS or every native Arrow/DuckDB allocation. Historical rows do not include complete hardware metadata or per-run timestamps, so do not call the saved timings hardware-normalized. Sorting experiments use keys loaded from valid Parquet records, while preparation sorts the filtered behavioural records; those workloads are related but not identical.

## 13. Code map and verification

| Responsibility | Read this code |
| --- | --- |
| Defaults/limits | [backend/config.py](../backend/config.py) |
| HTTP validation and routes | [backend/main.py](../backend/main.py), [request models](../backend/models/requests.py) |
| Parse/normalize | [parser.py](../backend/pipeline/parser.py) |
| Behavioural filter | [cleaner.py](../backend/pipeline/cleaner.py) |
| Sessions | [sessionizer.py](../backend/pipeline/sessionizer.py) |
| Ingestion/storage/transactions | [repository.py](../backend/storage/repository.py) |
| Merge Sort | [merge_sort.py](../backend/algorithms/sorting/merge_sort.py) |
| Quick Sort | [randomized_quicksort.py](../backend/algorithms/sorting/randomized_quicksort.py) |
| Three miners | [Apriori](../backend/algorithms/mining/apriori.py), [ECLAT](../backend/algorithms/mining/eclat.py), [FP-Growth](../backend/algorithms/mining/fp_growth.py) |
| Shared support/status logic | [common.py](../backend/algorithms/mining/common.py) |
| Rules | [association_rules.py](../backend/algorithms/mining/association_rules.py) |
| Coverage methods | [coverage.py](../backend/algorithms/optimization/coverage.py) |
| Sampling | [monte_carlo.py](../backend/algorithms/randomized/monte_carlo.py) |
| Worker and controls | [jobs.py](../backend/services/jobs.py), [control.py](../backend/algorithms/control.py) |
| Analytics/navigation counters | [queries.py](../backend/analytics/queries.py) |
| Timing/memory evidence | [engine.py](../backend/benchmarks/engine.py), [experiment guide](EXPERIMENTS.md) |
| Graph focus interaction | [Navigation.tsx](../frontend/src/pages/Navigation.tsx), [graphAppearance.tsx](../frontend/src/components/navigation/graphAppearance.tsx) |
| Shell launcher | [run.sh](../run.sh), [manage.py](../scripts/manage.py) |

### Reproduce the mining fixture

From the project root:

```python
from backend.algorithms.mining import MINERS

transactions = [list("ABC"), list("AB"), list("AC"), list("BC"), list("A")]
results = {
    name: miner(transactions, min_support=0.4, max_itemset_size=3)
    for name, miner in MINERS.items()
}
assert all(result.status == "complete" for result in results.values())
assert len({frozenset(result.counts.items()) for result in results.values()}) == 1
for items, count in sorted(results["eclat"].counts.items(), key=lambda x: (len(x[0]), sorted(x[0]))):
    print("".join(sorted(items)), count, count / len(transactions))
```

Save a Python snippet to a temporary file and execute it with `.venv/bin/python`, or run it in a Python session using that environment. This fixture does not preprocess or replace a real dataset.

For repository tests, run `.venv/bin/pytest` from the root and `npm test` from `frontend/`. Frontend lint/build commands are `npm run lint` and `npm run build`. These commands are instructions, not a claim that a new full test run was performed while writing this guide.

## 14. Viva questions and answers

### Project and data

**1. What is the main contribution?**  
A complete local log-to-analysis pipeline with independently implemented DAA algorithms, explicit input semantics and reproducible comparison tooling. Visualizations expose the results; they are not the algorithmic contribution by themselves.

**2. Why a modular monolith?**  
The project runs locally without cloud dependencies, while module boundaries let algorithms be tested independently from storage, HTTP and UI.

**3. Does a `.log` extension mean the file is supported?**  
No. The contents must match the supported access-log or integer-transaction structure. Error logs and custom JSON need different parsing.

**4. What is the difference between parsing, normalization, filtering and aggregation?**  
Parsing extracts typed fields; normalization makes representations consistent; filtering chooses a subset; aggregation combines records into summaries. These steps answer different questions.

**5. Are query parameters always removed?**  
By default yes, but it is configurable. Removal improves grouping for query variants and can discard meaningful distinctions, so the preparation settings must be stated.

**6. Are all URLs lowercased and percent-decoded?**  
No. Path case, percent encoding and trailing-slash distinctions remain. Claim only the transformations implemented in `normalize_url`.

**7. Do you remove duplicate requests?**  
No. The preprocessing report counts duplicates based on stored fields, but retains request multiplicity. Per-session itemset conversion separately removes repeated items.

**8. Why keep 404 and 500 requests?**  
They are required for honest traffic/error analytics. The separate behavioural branch excludes them by default, rather than deleting them from all analysis.

**9. Is a hashed host a user?**  
No. It is a pseudonymous grouping key. NAT, proxies, bots and changing addresses can merge or split real people.

**10. What does a response-size dash mean?**  
Unknown, stored as NULL. Sums use known sizes; an unknown size is not evidence of zero bytes.

**11. Why UTC?**  
A common stored time basis makes cross-offset traffic buckets comparable. Parsing first preserves timezone awareness; Parquet stores UTC. Session JSON may retain the original offset in its serialized datetime strings.

**12. Why do request filters not alter session totals?**  
Sessions were computed during preprocessing from the full behavioural input. Overview filters affect request queries only. Changing session rules requires a new preparation.

### Sorting and sessions

**13. Why Merge Sort as the default?**  
Stable ordering, predictable `O(n log n)` cost and an easily explained correctness argument. The price is auxiliary memory.

**14. Is randomized Quick Sort always O(n log n)?**  
No. That is its expected bound; the worst case remains O(n²).

**15. Is your Quick Sort fully in-place?**  
Partitioning mutates a copied working list. Relative to caller input, that copy costs O(n), even though the explicit stack is O(log n).

**16. Why use the sequence field?**  
It resolves equal host/timestamp keys deterministically using original file order, and is checked by sessionization.

**17. Is the timeout measured from the start of a session?**  
No. It is the gap from the preceding retained request. A session can last longer than 30 minutes if consecutive gaps stay within the threshold.

**18. What happens at exactly 30 minutes?**  
The requests remain together; a strictly greater gap starts a new session.

### Mining and rules

**19. Why compare three miners instead of selecting only one?**  
They solve the same support-counting task using different representations. Agreement checks correctness; measured costs reveal workload-dependent tradeoffs.

**20. What is minimum support 10%?**  
An itemset must occur in at least `ceil(0.1 × N)` transactions. It is a transaction fraction, not a raw HTTP request fraction.

**21. Does a page visited ten times in one session have support count ten?**  
No. It contributes once to that transaction's itemset support. Its repeated visits still matter in ordered navigation.

**22. Why does Apriori pruning work?**  
A superset cannot occur more often than any subset. If a subset fails the threshold, its supersets also fail.

**23. If all pairs are frequent, must the triple be frequent?**  
No. In the shared fixture every pair occurs twice, while ABC occurs only once. Apriori still needs a support count for surviving candidates.

**24. How is ECLAT backtracking?**  
It recursively extends a prefix with later items, uses intersections to prune infrequent branches, and returns to explore alternatives.

**25. Why does ECLAT not repeatedly scan horizontal transactions?**  
After constructing vertical TID sets, support for extensions comes from set intersections. The initial construction still reads the transactions.

**26. Does FP-Growth avoid all combinatorial explosion?**  
No. It avoids an explicit Apriori candidate frontier, but conditional mining and the number of frequent outputs can still be exponential.

**27. What is the purpose of FP-tree header links?**  
They connect occurrences of the same item, letting the miner collect its weighted ancestor paths for conditional mining.

**28. What does a complete result with maximum size three mean?**  
All qualifying sets up to size three were found within that configured problem. Larger frequent sets may still exist.

**29. Why reject partial mining for rule generation?**  
Partial counts may omit needed subsets or unions. Computing rules from that incomplete family could be misleading.

**30. How do support, confidence and lift differ?**  
Support measures joint prevalence, confidence measures conditional co-occurrence, and lift compares that conditional rate with the consequent's base rate.

**31. Does high confidence imply a useful rule?**  
Not always. A very common consequent can make confidence high even without positive association. Check lift, support and domain context.

**32. Does A → B prove visit order or causation?**  
Not for an itemset rule. It is co-occurrence conditioning. A navigation edge uses adjacent ordered visits, but even that does not establish causation.

### Coverage and randomization

**33. Why is frequency selection sometimes worse than greedy?**  
Frequency ignores overlap; greedy chooses the largest current marginal gain among uncovered sessions.

**34. Is greedy optimal?**  
Not in general. For this monotone submodular cardinality problem it has the standard `1−1/e` lower bound, and exact solving checks small instances.

**35. Why not run exact coverage for every dataset?**  
There are `binomial(m,K)` combinations when K≤m. The configured combination budget rejects impractical enumerations before executing them.

**36. Why can exact search enumerate exactly K rather than every smaller size?**  
Adding pages cannot reduce coverage. A smaller feasible selection can be padded to `min(K,m)` without losing coverage.

**37. Is this a real cache simulator?**  
No. It models session reach. It does not implement eviction, byte budgets, freshness, network latency or measured hit rates.

**38. What is the difference between Las Vegas and Monte Carlo here?**  
Quick Sort randomizes work but retains exact completed output; sampled mining can differ from the full-data frequent family.

**39. Does 100% sampling always have speedup one?**  
No. Completed counts should agree, but runtime depends on order, measurement noise and overhead.

**40. Why can sampling produce false positives?**  
A pattern infrequent in the full dataset can be unusually common in a smaller sample and cross the same relative threshold.

**41. Why repeat seeded trials?**  
Seeds allow reruns, and multiple trials expose sample variability. A fixed seed alone is not evidence of representativeness.

### Implementation, measurement and honesty

**42. Why keep timing and memory profiling separate?**  
`tracemalloc` instrumentation changes execution cost. Separate runs avoid treating profiler overhead as normal timing.

**43. Does tracemalloc measure total RAM?**  
No. It tracks Python allocations and can miss native-library/process memory. It is not RSS.

**44. Is the operation count a machine-independent instruction count?**  
No. It counts implementation-defined checks/algorithm events, useful within the stated instrumentation but not every CPU instruction.

**45. What happens after cancellation or a limit?**  
The job/result reports its terminal status. Any retained partial patterns must be presented as partial; they are not complete evidence.

**46. Why does the API remain usable during algorithm jobs?**  
A bounded local worker runs the work outside the API event loop. This does not guarantee hard CPU isolation or eliminate Python thread/GIL constraints.

**47. What is implemented from scratch?**  
The sorting strategies, itemset miners, rule enumeration, coverage strategies and sampling comparison logic. Parsing uses standard tools; Parquet, DuckDB, FastAPI, React and graph rendering use libraries.

**48. Why does an edge turn orange?**  
It indicates the chosen connection. Its source/destination nodes become prominent, other paths fade, and the full paths/count appear in a detail strip. It has no HTTP-error meaning.

**49. How would you defend an algorithm disagreement?**  
First verify identical transactions, support, size bounds and completed statuses. Then reduce to a small fixture and compare exact counts. Do not hide discrepancies behind a chart or declare the fastest output correct.

**50. What would you improve next?**  
External-memory preparation, stronger input validation, broader static classification, process-isolated jobs, hardware-aware measurement metadata and more automated browser tests. These are proposals, not completed features.

## 15. Limitations, future work and revision sheet

### Claims to avoid

| Avoid saying | Say this instead |
| --- | --- |
| “Every host is one user.” | “A host pseudonym approximates a visitor.” |
| “We remove all errors and duplicates.” | “We preserve valid requests; behavioural filters are separate; duplicates are reported and retained.” |
| “All behavioural resources are HTML pages.” | “We apply a configurable status and extension heuristic.” |
| “ECLAT/FP-Growth is always fastest.” | “Performance depends on input density, support, output and implementation.” |
| “Quick Sort uses only O(log n) extra memory here.” | “The stack is O(log n), but the implementation also copies the input.” |
| “A rule is a prediction of the next click.” | “The rule measures co-occurrence; navigation measures observed adjacency.” |
| “Greedy gives the optimum.” | “Greedy has a guarantee and can be compared with exact on small instances.” |
| “Coverage is actual cache hit rate.” | “Coverage measures session reach under a page-count budget.” |
| “100% sampling must take identical time.” | “Completed results agree; measured runtime can differ.” |
| “The dataset fully streams through every stage.” | “General records stream to Parquet; behavioural sorting/mining stay memory-bounded.” |
| “The whole 3.46-million-request trace has been proven scalable.” | “Only the recorded bounded workloads establish measured evidence.” |
| “Everything is anonymous and secure.” | “Hosts are pseudonymized; data stays local, and paths can remain sensitive.” |

### Reasonable extensions

- External sorting and incremental session construction for larger inputs.
- More configurable log schemas and explicit virtual-host separation.
- Better MIME/extension classification, with effects on behavioural metrics documented.
- Compressed bitmaps for ECLAT, tested against the existing exact implementation.
- Cost-aware page selection with a byte budget; this is a different optimization model.
- Persistent job/run history and process-level cancellation/isolation.
- Per-run CPU/OS metadata, timestamps, RSS profiling and uncertainty-aware comparisons.
- Automated end-to-end tests and broader keyboard/accessibility checks.

### Last-minute revision

```text
Raw lines → Parse/normalize → All valid records → Parquet/DuckDB overview
                          → Behaviour filter → Custom sort → Sessions
Sessions ordered visits → Navigation pairs/triples, including repeats
Sessions unique sets    → Apriori / ECLAT / FP-Growth → Association rules
                       → Frequency / greedy / exact coverage
                       → Monte Carlo sample evaluation

Support threshold = ceil(relative_support × transaction_count)
Confidence A→B   = count(AB) / count(A)
Lift A→B         = confidence(A→B) / support(B)
Coverage         = reached_sessions / total_sessions
New session      = host changes OR inactivity gap > configured timeout

Default sorter: Merge Sort
Default miner: ECLAT
Default support: 10%; maximum itemset size: 3
Default session timeout: 30 minutes
Explain status, size restriction, actual input size and seed before a result.
```

For the academic narrative and saved real measurements, see the [project report](PROJECT_REPORT.md), [algorithm reference](ALGORITHMS.md), [experiment guide](EXPERIMENTS.md), [dataset notes](DATASETS.md), [syllabus mapping](SYLLABUS_MAPPING.md) and [limitations](LIMITATIONS.md). This guide's small teaching fixtures are deliberately separate from those measured results.
