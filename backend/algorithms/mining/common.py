from dataclasses import dataclass
from math import ceil
from time import perf_counter_ns
from backend.algorithms.control import Control, Stopped


@dataclass
class MiningResult:
    counts: dict
    transaction_count: int
    min_count: int
    elapsed_ns: int
    statistics: dict
    status: str
    max_itemset_size: int | None

    def as_dict(self):
        return dict(
            itemsets=[
                dict(items=sorted(k), count=v, support=v / self.transaction_count)
                for k, v in sorted(self.counts.items(), key=lambda p: (len(p[0]), sorted(p[0])))
            ],
            transaction_count=self.transaction_count,
            min_count=self.min_count,
            elapsed_ns=self.elapsed_ns,
            statistics=self.statistics,
            status=self.status,
            max_itemset_size=self.max_itemset_size,
            size_restricted=self.max_itemset_size is not None,
        )


def execute(algorithm, transactions, min_support, max_itemset_size=3, control=None):
    if not 0 < min_support <= 1:
        raise ValueError("min_support must be in (0, 1]")
    if max_itemset_size is not None and not 1 <= max_itemset_size <= 20:
        raise ValueError("max_itemset_size must be 1..20 or None")
    tx = [frozenset(t) for t in transactions]
    threshold = max(1, ceil(min_support * len(tx)))
    counts, stats = {}, {}
    control = control or Control()
    start, status = perf_counter_ns(), "complete"

    def emit(items, count):
        control.check()
        if len(counts) >= control.max_patterns:
            raise Stopped("pattern_limit")
        counts[frozenset(items)] = count

    try:
        algorithm(tx, threshold, max_itemset_size, emit, stats, control)
    except Stopped as exc:
        status = str(exc)
    stats["frequent_itemsets"] = len(counts)
    stats["operations"] = control.operations
    return MiningResult(
        counts, len(tx), threshold, perf_counter_ns() - start, stats, status, max_itemset_size
    )
