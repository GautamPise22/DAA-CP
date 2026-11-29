import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.benchmarks.engine import benchmark

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("dataset")
    p.add_argument("--experiment", choices=["mining", "sorting", "optimization"], default="mining")
    p.add_argument("--sizes", type=int, nargs="+", default=[1000, 10000, 50000, 100000, 500000])
    p.add_argument("--supports", type=float, nargs="+", default=[0.2, 0.1, 0.05, 0.02, 0.01])
    p.add_argument("--runs", type=int, default=5)
    a = p.parse_args()
    print(json.dumps(benchmark(a.dataset, a.experiment, a.sizes, a.supports, a.runs), indent=2))
