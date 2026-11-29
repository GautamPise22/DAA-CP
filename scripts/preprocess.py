import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.storage.repository import preprocess, import_transactions
from backend.config import MAX_RECORDS

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("filename")
    p.add_argument("--limit", type=int, default=MAX_RECORDS)
    p.add_argument("--transactions", action="store_true")
    a = p.parse_args()
    result = import_transactions(a.filename, a.limit) if a.transactions else preprocess(a.filename, a.limit)
    print(json.dumps(result, indent=2))
