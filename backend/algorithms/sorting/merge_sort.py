"""Stable recursive merge sort; no library sorting in the implementation."""


def merge_sort(values, key=lambda x: x, stats=None, control=None):
    stats = stats if stats is not None else {}
    stats.update(comparisons=0, recursion_depth=0)
    a = list(values)
    scratch = [None] * len(a)

    def visit(lo, hi, depth):
        if control:
            control.check()
        stats["recursion_depth"] = max(stats["recursion_depth"], depth)
        if hi - lo < 2:
            return
        mid = (lo + hi) // 2
        visit(lo, mid, depth + 1)
        visit(mid, hi, depth + 1)
        i, j = lo, mid
        for k in range(lo, hi):
            if i < mid and j < hi:
                stats["comparisons"] += 1
                take_left = key(a[i]) <= key(a[j])
            else:
                take_left = i < mid
            if take_left:
                scratch[k] = a[i]
                i += 1
            else:
                scratch[k] = a[j]
                j += 1
        a[lo:hi] = scratch[lo:hi]

    visit(0, len(a), 1)
    return a
