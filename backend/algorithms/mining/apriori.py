"""Level-wise candidate join and downward-closure pruning."""

from collections import Counter
from itertools import combinations
from .common import execute


def _run(tx, threshold, max_size, emit, stats, control):
    stats.update(candidates_generated=0, candidates_pruned=0, database_scans=1)
    singles = Counter()
    for t in tx:
        control.check()
        singles.update(t)
    level = {frozenset([i]) for i, n in singles.items() if n >= threshold}
    for s in level:
        emit(s, singles[next(iter(s))])
    size = 2
    while level and (max_size is None or size <= max_size):
        ordered = sorted(tuple(sorted(s)) for s in level)
        candidates = set()
        for idx, left in enumerate(ordered):
            for right in ordered[idx + 1 :]:
                control.check()
                if left[:-1] != right[:-1]:
                    break
                candidate = frozenset(left + right[-1:])
                stats["candidates_generated"] += 1
                if all(frozenset(s) in level for s in combinations(candidate, size - 1)):
                    candidates.add(candidate)
                else:
                    stats["candidates_pruned"] += 1
        counts = Counter()
        stats["database_scans"] += 1
        for t in tx:
            for c in candidates:
                control.check()
                if c <= t:
                    counts[c] += 1
        level = {s for s, n in counts.items() if n >= threshold}
        for s in level:
            emit(s, counts[s])
        size += 1


def mine(transactions, min_support, max_itemset_size=3, control=None):
    return execute(_run, transactions, min_support, max_itemset_size, control)
