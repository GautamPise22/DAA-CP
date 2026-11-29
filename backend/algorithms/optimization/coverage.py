from itertools import combinations
from math import comb
from time import perf_counter_ns
from backend.algorithms.control import Control
from backend.config import COMBINATION_BUDGET


def optimize(transactions, k, method="greedy", combination_budget=COMBINATION_BUDGET, control=None):
    if k < 0:
        raise ValueError("K must be nonnegative")
    if method not in ("greedy", "exact", "frequency"):
        raise ValueError("Unknown coverage algorithm")
    control = control or Control()
    start = perf_counter_ns()
    index = {}
    for tid, tx in enumerate(transactions):
        control.check()
        for page in set(tx):
            index.setdefault(page, set()).add(tid)
    pages = sorted(index)
    k = min(k, len(pages))
    estimated = comb(len(pages), k)
    covered, selected, iterations = set(), [], []
    if method == "exact":
        if estimated > combination_budget:
            raise ValueError(
                f"Exact search requires {estimated:,} combinations; budget is {combination_budget:,}"
            )
        for candidate in combinations(pages, k):
            control.check()
            union = set().union(*(index[p] for p in candidate))
            if len(union) > len(covered) or not selected:
                selected, covered = list(candidate), union
    else:
        ranking = sorted(pages, key=lambda p: (-len(index[p]), p))
        for step in range(k):
            control.check()
            if method == "frequency":
                page = ranking[step]
            else:
                page = min(
                    (p for p in pages if p not in selected), key=lambda p: (-len(index[p] - covered), p)
                )
            gain = len(index[page] - covered)
            if method == "greedy" and gain == 0:
                break
            selected.append(page)
            covered |= index[page]
            iterations.append(dict(page=page, newly_covered=gain, total_covered=len(covered)))
    return dict(
        method=method,
        selected_pages=selected,
        covered_sessions=len(covered),
        total_sessions=len(transactions),
        coverage=len(covered) / len(transactions) if transactions else 0,
        iterations=iterations,
        elapsed_ns=perf_counter_ns() - start,
        combinations=estimated,
        status="complete",
    )
