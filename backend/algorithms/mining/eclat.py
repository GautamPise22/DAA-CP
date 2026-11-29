"""Vertical TID sets with depth-first backtracking and support pruning."""

from collections import defaultdict
from .common import execute


def _run(tx, threshold, max_size, emit, stats, control):
    stats.update(intersections=0, search_nodes=0, pruned_branches=0, recursion_depth=0)
    vertical = defaultdict(set)
    for tid, t in enumerate(tx):
        control.check()
        for item in t:
            vertical[item].add(tid)

    def search(prefix, suffix):
        stats["recursion_depth"] = max(stats["recursion_depth"], len(prefix) + 1)
        for idx, (item, tids) in enumerate(suffix):
            control.check()
            stats["search_nodes"] += 1
            pattern = prefix + (item,)
            emit(pattern, len(tids))
            if max_size is not None and len(pattern) >= max_size:
                continue
            extension = []
            for other, other_tids in suffix[idx + 1 :]:
                control.check()
                stats["intersections"] += 1
                common = tids & other_tids
                if len(common) >= threshold:
                    extension.append((other, common))
                else:
                    stats["pruned_branches"] += 1
            if extension:
                search(pattern, extension)

    search((), [(i, tids) for i, tids in sorted(vertical.items()) if len(tids) >= threshold])


def mine(transactions, min_support, max_itemset_size=3, control=None):
    return execute(_run, transactions, min_support, max_itemset_size, control)
