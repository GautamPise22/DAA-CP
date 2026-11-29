"""Timing and memory measured in separate executions on identical inputs."""

import csv
import json
import statistics
import tracemalloc
from random import Random
from time import perf_counter_ns, monotonic
from uuid import uuid4
from backend.config import RESULTS_DIR, JOB_TIMEOUT
from backend.algorithms.control import Control, Stopped
from backend.algorithms.mining import MINERS
from backend.algorithms.sorting.merge_sort import merge_sort
from backend.algorithms.sorting.randomized_quicksort import randomized_quicksort
from backend.algorithms.optimization.coverage import optimize
from backend.storage.repository import transactions, dataset_path
import pyarrow.parquet as pq


def benchmark(
    dataset,
    experiment="mining",
    sizes=(1000,),
    supports=(0.1,),
    runs=5,
    seed=42,
    max_itemset_size=3,
    distributions=("real",),
    control=None,
    progress=None,
):
    control = control or Control(timeout=JOB_TIMEOUT)
    tx = transactions(dataset)
    raw = None
    if experiment == "sorting":
        raw = pq.read_table(
            dataset_path(dataset) / "records.parquet", columns=["host_id", "timestamp", "sequence"]
        ).to_pylist()
    rows = []
    configs = [
        (n, s, d)
        for n in sizes
        for s in (supports if experiment == "mining" else [None])
        for d in (distributions if experiment == "sorting" else ["real"])
    ]
    for ci, (requested, support, distribution) in enumerate(configs):
        source = (raw if raw is not None else tx)[:requested]
        distinct = len({item for t in tx[:requested] for item in t})
        if experiment == "sorting":
            values = [(r["host_id"], r["timestamp"].isoformat(), r["sequence"]) for r in source]
            rng = Random(seed)
            if distribution == "random":
                rng.shuffle(values)
            elif distribution == "sorted":
                values = merge_sort(values)
            elif distribution == "reverse":
                values = list(reversed(merge_sort(values)))
            elif distribution == "duplicates":
                values = [values[i % min(5, len(values))] for i in range(len(values))] if values else []
            algorithms = ["merge_sort", "randomized_quicksort"]
        elif experiment == "optimization":
            algorithms = ["frequency", "greedy", "exact"]
        else:
            algorithms = list(MINERS)
        for algorithm in algorithms:
            timings, operation_counts, output_size, status, peak = [], {}, 0, "complete", None
            reason = None

            def invoke(local):
                stats = {}
                if experiment == "sorting":
                    answer = (
                        merge_sort(values, stats=stats, control=local)
                        if algorithm == "merge_sort"
                        else randomized_quicksort(values, seed=seed, stats=stats, control=local)
                    )
                    return len(answer), stats, "complete"
                if experiment == "optimization":
                    answer = optimize(source, 3, algorithm, control=local)
                    return (
                        len(answer["selected_pages"]),
                        {"covered_sessions": answer["covered_sessions"]},
                        answer["status"],
                    )
                answer = MINERS[algorithm](source, support, max_itemset_size, local)
                return len(answer.counts), answer.statistics, answer.status

            try:
                for _ in range(runs):
                    control.check()
                    local = Control(
                        timeout=max(0.001, control.timeout - (monotonic() - control.started)),
                        event=control.event,
                    )
                    start = perf_counter_ns()
                    output_size, operation_counts, status = invoke(local)
                    elapsed = perf_counter_ns() - start
                    if status != "complete":
                        break
                    timings.append(elapsed)
                if status == "complete":
                    control.check()
                    tracemalloc.start()
                    try:
                        _, _, memory_status = invoke(
                            Control(
                                timeout=max(0.001, control.timeout - (monotonic() - control.started)),
                                event=control.event,
                            )
                        )
                        peak = tracemalloc.get_traced_memory()[1]
                        if memory_status != "complete":
                            status = "memory_profile_" + memory_status
                    finally:
                        tracemalloc.stop()
            except Stopped as exc:
                status = str(exc)
            except ValueError as exc:
                status, reason = "rejected", str(exc)
            row = dict(
                id=uuid4().hex,
                dataset=dataset,
                experiment=experiment,
                algorithm=algorithm,
                distribution=distribution,
                requested_size=requested,
                input_size=len(source),
                distinct_items=distinct,
                transaction_count=len(tx[:requested]),
                min_support=support,
                max_itemset_size=max_itemset_size,
                seed=seed,
                requested_runs=runs,
                completed_runs=len(timings),
                median_ns=statistics.median(timings) if timings else None,
                min_ns=min(timings) if timings else None,
                max_ns=max(timings) if timings else None,
                peak_memory_bytes=peak,
                output_size=output_size,
                operations=operation_counts,
                status=status,
                reason=reason,
            )
            rows.append(row)
            persist(rows[-1:])
            if progress:
                progress((ci + 1) / len(configs), f"Measured {algorithm}: {status}")
            if status in ("cancelled", "timed_out"):
                return rows
    return rows


def results():
    path = RESULTS_DIR / "benchmarks.json"
    return json.loads(path.read_text()) if path.exists() else []


def persist(rows):
    all_rows = results() + rows
    target = RESULTS_DIR / "benchmarks.json"
    temporary = target.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(all_rows, indent=2))
    temporary.replace(target)
    with (RESULTS_DIR / "benchmarks.csv").open("w", newline="") as stream:
        writer = csv.DictWriter(
            stream, fieldnames=list(dict.fromkeys(key for row in all_rows for key in row))
        )
        writer.writeheader()
        writer.writerows({**r, "operations": json.dumps(r["operations"])} for r in all_rows)
