import itertools
import math
import random
import pytest
from backend.algorithms.sorting.merge_sort import merge_sort
from backend.algorithms.sorting.randomized_quicksort import randomized_quicksort
from backend.algorithms.mining import MINERS
from backend.algorithms.control import Control
from backend.algorithms.mining.association_rules import generate_rules
from backend.algorithms.optimization.coverage import optimize
from backend.algorithms.randomized.monte_carlo import evaluate


@pytest.mark.parametrize("sorter", [merge_sort, randomized_quicksort])
@pytest.mark.parametrize(
    "values",
    [[], [1], [4] * 50, list(range(100)), list(range(100))[::-1], random.Random(1).choices(range(20), k=200)],
)
def test_sort(sorter, values):
    stats = {}
    assert sorter(values, stats=stats) == sorted(values)
    assert stats["comparisons"] >= 0


def test_stability():
    assert merge_sort([(1, "a"), (0, "b"), (1, "c")], key=lambda x: x[0]) == [(0, "b"), (1, "a"), (1, "c")]


def exhaustive(tx, support, cap):
    universe = sorted(set().union(*map(set, tx)))
    return {
        frozenset(c): count
        for size in range(1, min(cap, len(universe)) + 1)
        for c in itertools.combinations(universe, size)
        if (count := sum(set(c) <= set(t) for t in tx)) >= max(1, math.ceil(support * len(tx)))
    }


@pytest.mark.parametrize("seed", range(25))
def test_mining_exhaustive(seed):
    rng = random.Random(seed)
    tx = [rng.choices(list("abcde"), k=rng.randint(0, 8)) for _ in range(rng.randint(0, 20))]
    for support in [0.01, 0.2, 0.5, 1]:
        for cap in [1, 2, 3, 5]:
            expected = exhaustive(tx, support, cap)
            for miner in MINERS.values():
                result = miner(tx, support, cap)
                assert result.status == "complete"
                assert result.counts == expected


@pytest.mark.parametrize("miner", list(MINERS.values()))
def test_mining_limits(miner):
    with pytest.raises(ValueError):
        miner([], 0)
    control = Control(max_operations=2)
    assert miner([["a", "b"]] * 10, 0.1, control=control).status == "operation_limit"
    control = Control()
    control.event.set()
    assert miner([["a"]], 0.1, control=control).status == "cancelled"
    assert miner([["a", "b"]], 1, None).counts == {frozenset("a"): 1, frozenset("b"): 1, frozenset("ab"): 1}


def test_rules():
    result = MINERS["eclat"]([{"a", "b"}, {"a", "b"}, {"a"}, {"c"}], 0.25)
    rules = generate_rules(result.counts, 4, 0, 0)
    r = next(r for r in rules if r["antecedent"] == ["b"])
    assert r["confidence"] == 1
    assert r["lift"] == pytest.approx(4 / 3)
    assert generate_rules({}, 0) == []


@pytest.mark.parametrize("seed", range(20))
def test_coverage(seed):
    rng = random.Random(seed)
    tx = [set(rng.choices(list("abcdef"), k=3)) for _ in range(12)]
    for k in range(4):
        exact = optimize(tx, k, "exact")
        greedy = optimize(tx, k)
        expected = max(
            (
                len(set().union(*(set(i for i, t in enumerate(tx) if p in t) for p in c)))
                for c in itertools.combinations("abcdef", k)
            ),
            default=0,
        )
        assert exact["covered_sessions"] == expected
        assert len(greedy["selected_pages"]) <= k
        assert greedy["covered_sessions"] >= (1 - 1 / math.e) * expected
        assert greedy["covered_sessions"] == sum(bool(set(greedy["selected_pages"]) & t) for t in tx)


def test_coverage_edge_cases():
    assert optimize([], 3)["coverage"] == 0
    with pytest.raises(ValueError):
        optimize([], -1)
    with pytest.raises(ValueError):
        optimize([list("abcdef")], 3, "exact", combination_budget=2)


def test_sampling():
    result = evaluate([["a", "b"], ["a"], ["b"], ["a", "b"]], fractions=[1], trials=2)
    for row in result["trials"]:
        assert row["precision"] == row["recall"] == row["f1"] == 1
        assert row["mean_absolute_support_error"] == 0
