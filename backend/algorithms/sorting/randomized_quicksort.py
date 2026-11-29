"""Seeded in-place three-way partitioning with a bounded explicit stack."""

from random import Random


def randomized_quicksort(values, key=lambda x: x, seed=42, stats=None, control=None):
    a, rng = list(values), Random(seed)
    stats = stats if stats is not None else {}
    stats.update(comparisons=0, stack_depth=0)
    stack = [(0, len(a) - 1)]
    while stack:
        stats["stack_depth"] = max(stats["stack_depth"], len(stack))
        lo, hi = stack.pop()
        while lo < hi:
            if control:
                control.check()
            pivot = key(a[rng.randint(lo, hi)])
            lt, i, gt = lo, lo, hi
            while i <= gt:
                stats["comparisons"] += 1
                if key(a[i]) < pivot:
                    a[lt], a[i] = a[i], a[lt]
                    lt += 1
                    i += 1
                else:
                    stats["comparisons"] += 1
                    if key(a[i]) > pivot:
                        a[i], a[gt] = a[gt], a[i]
                        gt -= 1
                    else:
                        i += 1
            # Continue with smaller partition; stack larger one: O(log n) stack.
            if lt - lo < hi - gt:
                if gt + 1 < hi:
                    stack.append((gt + 1, hi))
                hi = lt - 1
            else:
                if lo < lt - 1:
                    stack.append((lo, lt - 1))
                lo = gt + 1
    return a
