# Known limitations
- Hosts approximate users. NAT, shared hosts, changing addresses and bots invalidate individual identification. Host IDs are pseudonyms, not irreversible anonymization guarantees.
- Session timeout is a modeling choice; exactly 30 minutes remains in a session, strictly greater starts another. Ties preserve input sequence. General request filters leave precomputed behavioral sessions unchanged.
- General records stream to Parquet, but behavioral sorting and session transactions are in memory, bounded by the default 100,000-line preprocessing cap. Full 3.46 million record scalability has not been established.
- Mining has exponential output potential. Maximum itemset size defaults to three. Results explicitly report size restriction, cancellation, timeout and resource limits. No universal performance ranking is claimed.
- A single worker thread keeps CPU tasks outside the API event loop but is not a hard process isolation boundary. Cooperative checks cannot interrupt a blocking OS read or one large native operation immediately. Jobs and mining results are in server memory (100-job bounded history), lost on restart. Benchmark results and datasets persist.
- tracemalloc measures traced Python allocations, not total process RSS or all DuckDB/Arrow native memory. Memory profiling is deliberately separate from timing.
- Maximum Coverage models session reach, not HTTP cache hit rate or latency. Exact solving is limited by binomial combination count. It enumerates exactly min(K,m) sets because padding any smaller selection cannot reduce coverage.
- Sampling support errors use the union of full and sampled frequent patterns; a pattern absent from one result is estimated as zero. This is a discovery-focused metric, not an error over all possible itemsets. Precision/recall exclude pattern order.
- Navigation display caps nodes at 40 and edges at 100. Frequent sequences count observed contiguous triples, not arbitrary subsequences. These display limits do not alter mining.
- Uploaded files are untrusted; keep the server local. Query stripping reduces sensitive content but endpoint paths may still contain personal information.
- Educational examples are controlled fixtures, clearly separated from real measured experiments.
- UI pagination displays rows in local pages; some endpoints compute small full aggregates before returning them. Full-scale distributed analytics and multiple-user deployments are out of scope.

- Static-resource filtering uses an extension set in backend/pipeline/cleaner.py. It excludes common image/script/style extensions, but .xbm and .mpg are currently retained. Interpret “behavioral pages” as filtered resources, not a guarantee of HTML-only visits.
- Historical benchmark rows do not store CPU model, operating-system build or per-run measurement timestamps. Seeds, actual input sizes, thresholds, operations and results are recorded, but timings are not hardware-normalized. The documentation update reuses those saved timings rather than silently generating replacement experiments.
- Focused manual browser checks passed after the initial browser-service outage. They do not constitute an exhaustive automated end-to-end or accessibility regression suite.
