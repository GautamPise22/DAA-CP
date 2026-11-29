"""Download actual datasets. Failure is explicit; no synthetic fallback."""

import argparse
import gzip
import hashlib
import json
import sys
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.config import RAW_DIR

SOURCES = {
    "nasa": [
        ("https://ita.ee.lbl.gov/traces/NASA_access_log_Jul95.gz", "NASA_access_log_Jul95.gz"),
        (
            "https://raw.githubusercontent.com/greymd/NASA-HTTP/master/NASA_access_log_Jul95.gz",
            "NASA_access_log_Jul95.gz",
        ),
    ],
    "bms": [
        (
            "https://www.philippe-fournier-viger.com/spmf/publicdatasets/BMS1_itemset_mining.txt",
            "BMS1_itemset.txt",
        )
    ],
}


def download(dataset, limit=None):
    errors = []
    for url, name in SOURCES[dataset]:
        target = RAW_DIR / (name + ".part")
        try:
            with urlopen(
                Request(url, headers={"User-Agent": "LogScope academic project"}), timeout=40
            ) as response:
                total = int(response.headers.get("Content-Length", 0))
                if limit:
                    source = gzip.GzipFile(fileobj=response) if name.endswith(".gz") else response
                    final_name = (
                        name.removesuffix(".gz") + f".first-{limit}.log"
                        if dataset == "nasa"
                        else name + f".first-{limit}.txt"
                    )
                    target = RAW_DIR / (final_name + ".part")
                    with target.open("wb") as out:
                        for index, line in enumerate(source):
                            if index >= limit:
                                break
                            out.write(line)
                            if (index + 1) % 10000 == 0:
                                print(f"{index + 1:,} records", flush=True)
                else:
                    final_name = name
                    received = 0
                    with target.open("wb") as out:
                        while chunk := response.read(1024 * 1024):
                            received += len(chunk)
                            if received > 512 * 1024**2:
                                raise ValueError("Download exceeds 512 MB safety bound")
                            out.write(chunk)
                            print(f"{received:,} / {total or 'unknown'} bytes", flush=True)
            opener = gzip.open if final_name.endswith(".gz") else open
            with opener(target, "rt", errors="replace") as check:
                first = next(check).strip()
                if dataset == "nasa":
                    from backend.pipeline.parser import parse_line

                    parse_line(first)
                elif not all(t.isdigit() or t in ("-1", "-2") for t in first.split()):
                    raise ValueError("Not an SPMF transaction file")
                if final_name.endswith(".gz"):
                    for _ in check:
                        pass  # Verify gzip trailer/CRC before publishing.
            final = RAW_DIR / final_name
            if final.exists():
                raise ValueError(f"{final.name} already exists; refusing to overwrite")
            target.rename(final)
            hasher = hashlib.sha256()
            with final.open("rb") as verified:
                while chunk := verified.read(1024 * 1024):
                    hasher.update(chunk)
            digest = hasher.hexdigest()
            provenance = dict(dataset=dataset, source=url, file=final_name, sha256=digest, record_limit=limit)
            (RAW_DIR / (final_name + ".source.json")).write_text(json.dumps(provenance, indent=2))
            print(json.dumps(provenance, indent=2))
            return final
        except Exception as exc:
            target.unlink(missing_ok=True)
            errors.append(f"{url}: {exc}")
    raise RuntimeError(
        "All sources failed:\n"
        + "\n".join(errors)
        + "\nPlace the dataset manually in datasets/raw/. No fake data was created."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset", choices=SOURCES, required=True)
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    if args.limit is not None and args.limit < 1:
        parser.error("--limit must be positive")
    try:
        download(args.dataset, args.limit)
    except Exception as exc:
        parser.exit(1, str(exc) + "\n")
