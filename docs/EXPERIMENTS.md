# Experimental methodology
## Protocol
Use identical immutable transaction/request prefixes for all algorithms within a configuration. Do not include acquisition, Parquet reading, preprocessing, or transaction construction in algorithm-only timers. The benchmark invocation includes algorithm input copying and output materialization consistently. Run five independent timings with time.perf_counter_ns and report median, minimum and maximum. Run one additional invocation under tracemalloc and report traced peak bytes separately. Timings are machine-specific observations, not algorithmic proofs.

Every row records algorithm, dataset ID, experiment, input/requested sizes, distinct item count, transactions, support, size cap, distribution, seed, run counts, timing, peak memory, output size, operations and completion status. Results are stored in results/benchmarks.csv and results/benchmarks.json. The local worker serializes expensive runs. Avoid other CPU workloads when collecting final submission measurements. Python allocation tracing excludes native allocations and process RSS.

## Experiments executed
The first actual run used a NASA prefix of 10,000 lines, 9,978 valid requests and 971 behavioral sessions. Three miners agreed on all 32 frequent patterns at 5% support, maximum size three. Per-miner outputs are recorded in results/validation.json.

- Mining: transaction sizes 250, 500, 971; supports .20, .10, .05; Apriori, ECLAT, FP-Growth; five timing runs each → 27 rows.
- Sorting: request sizes 1,000, 5,000, 9,978; real, shuffled, sorted, reverse and duplicate-heavy distributions; Merge Sort and Randomized Quick Sort; five timings each → 30 rows.
- Coverage: sizes 250 and 971; K=3; frequency, greedy and exact → six rows. Exact searches were rejected before enumeration at 1,633,355 and 14,686,780 combinations, above the 100,000 budget. Four polynomial configurations completed.
- Separate small real-session prefix coverage comparison was solved exactly with K=2; see validation.json. This is a manageable subset, not a full-dataset optimum.
- Sampling: 5%, 10%, 25%, 50%, 100%; five trials per fraction, seed 42 + trial; exact full-data reference at 5% support; full per-trial and aggregate results in validation.json.

Read the checked-in files for actual measured values rather than treating illustrative values as measurements. Prefix-size tests are not random representative samples of the month. Sampling trials, unlike scalability prefixes, use random sampling without replacement.

## Reproduce
Acquire and preprocess NASA using README commands. Substitute the new immutable ID:
```sh
python scripts/run_benchmarks.py DATASET_ID --experiment mining --sizes 250 500 971 --supports .2 .1 .05 --runs 5
python scripts/run_benchmarks.py DATASET_ID --experiment sorting --sizes 1000 5000 9978 --runs 5
python scripts/run_benchmarks.py DATASET_ID --experiment optimization --sizes 250 971 --runs 5
```
The sorting CLI defaults to real order. Use Algorithm Lab to select the four other distributions. Source checksum and preprocessing configuration are in the dataset metadata/provenance. A fresh machine receives new dataset IDs and host salt; counts remain reproducible with the same source and configuration.

## Interpretation
No strategy is universally fastest. Examine support thresholds, density, transaction length, output size and implementation operation counts. A repeated timing is not a statistical guarantee; report noise and limitations. Compare completed runs only. Display exact-search rejection, cancellation, timeout and operation limits explicitly. Approximation ratios require an exact solution on the same transactions and K; no ratio is inferred from a theoretical bound alone.

## Independent BMS experiments
10,000 real BMS-WebView-1 itemset transactions were imported independently of NASA sessionization. At 2% support, Apriori hits the default two-million-operation budget while ECLAT and FP-Growth complete. A separate validation invocation explicitly raises the operation budget to ten million so that all three can be compared at that threshold; its results and budget are stored in results/bms-validation.json. This is a validation override, not silent relaxation of the application limit. Benchmark runs retain the default limit and report operation_limit when reached. BMS size/support benchmark configurations use sizes 1,000 / 5,000 / 10,000 and supports .10 / .05 / .02, with five requested runs each (27 configurations).

## Consolidated results and current verification
[Project report, Section 9](PROJECT_REPORT.md#9-measured-results-and-discussion) contains tables derived directly from the saved JSON rows for NASA/BMS mining, sorting, the small exact-coverage comparison and sampling trials. There are 90 benchmark configurations: 86 complete, two rejected exact searches and two operation-limited Apriori runs. No benchmark was rerun as part of the 1 December 2026 report update.

Current tests were rerun on 1 December 2026: 71 backend tests and 13 frontend tests pass. Python/JavaScript lint, TypeScript and the production build were last validated during implementation. Original benchmark rows do not include CPU model, operating-system build or per-run timestamps; avoid treating the measurements as hardware-normalized evidence. The recorded 100% sampling mean speedup is below one despite exact pattern agreement, so equal-sized sampling is not claimed to accelerate mining.
