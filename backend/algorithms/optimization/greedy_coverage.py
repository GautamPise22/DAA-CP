from .coverage import optimize


def solve(transactions, k, **kwargs):
    return optimize(transactions, k, method="greedy", **kwargs)
