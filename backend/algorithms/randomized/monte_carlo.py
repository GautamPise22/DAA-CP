from random import Random
from statistics import mean, stdev
from backend.algorithms.mining import MINERS
from backend.algorithms.control import Control


def evaluate(
    transactions,
    min_support=0.1,
    max_itemset_size=3,
    algorithm="eclat",
    fractions=(0.05, 0.1, 0.25, 0.5, 1.0),
    trials=5,
    seed=42,
    control=None,
):
    control = control or Control()
    miner = MINERS[algorithm]
    full = miner(transactions, min_support, max_itemset_size, control)
    if full.status != "complete":
        return dict(status=full.status, exact=full.as_dict(), trials=[], aggregates=[])
    truth, rows = set(full.counts), []
    for fraction in fractions:
        if not 0 < fraction <= 1:
            raise ValueError("Sampling fraction must be in (0,1]")
        for trial in range(trials):
            control.check()
            trial_seed = seed + trial
            sample = (
                Random(trial_seed).sample(transactions, max(1, round(len(transactions) * fraction)))
                if transactions
                else []
            )
            result = miner(sample, min_support, max_itemset_size, control)
            found = set(result.counts)
            tp = len(truth & found)
            precision = tp / len(found) if found else (1.0 if not truth else 0.0)
            recall = tp / len(truth) if truth else 1.0
            union = truth | found
            error = (
                mean(
                    abs(
                        result.counts.get(p, 0) / max(1, len(sample))
                        - full.counts.get(p, 0) / max(1, len(transactions))
                    )
                    for p in union
                )
                if union
                else 0
            )
            rows.append(
                dict(
                    fraction=fraction,
                    trial=trial,
                    seed=trial_seed,
                    sample_size=len(sample),
                    precision=precision,
                    recall=recall,
                    f1=2 * precision * recall / (precision + recall) if precision + recall else 0,
                    mean_absolute_support_error=error,
                    elapsed_ns=result.elapsed_ns,
                    speedup=full.elapsed_ns / max(1, result.elapsed_ns),
                    status=result.status,
                )
            )
    aggregates = []
    for fraction in fractions:
        group = [r for r in rows if r["fraction"] == fraction]
        entry = dict(fraction=fraction, completed_trials=sum(r["status"] == "complete" for r in group))
        for metric in ("precision", "recall", "f1", "mean_absolute_support_error", "elapsed_ns", "speedup"):
            values = [r[metric] for r in group if r["status"] == "complete"]
            entry[metric] = mean(values) if values else None
            entry[metric + "_stddev"] = stdev(values) if len(values) > 1 else 0
        aggregates.append(entry)
    return dict(
        status="complete" if all(r["status"] == "complete" for r in rows) else "partial",
        approximate=True,
        error_domain="union of exact and sampled frequent patterns; absent patterns estimated as zero",
        exact=full.as_dict(),
        trials=rows,
        aggregates=aggregates,
    )
