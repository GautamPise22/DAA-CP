"""Bounded Parquet ingestion, DuckDB queries, atomic metadata publication."""

import json
import os
from pathlib import Path
from time import perf_counter
from uuid import uuid4
import duckdb
import pyarrow as pa
import pyarrow.parquet as pq
from backend.config import RAW_DIR, PROCESSED_DIR, MAX_RECORDS, ensure_directories
from backend.pipeline.parser import lines, parse_line
from backend.pipeline.cleaner import behavioral
from backend.pipeline.sessionizer import sessionize
from backend.algorithms.sorting.merge_sort import merge_sort
from backend.algorithms.sorting.randomized_quicksort import randomized_quicksort

ensure_directories()

SCHEMA = pa.schema(
    [
        ("host_id", pa.string()),
        ("timestamp", pa.timestamp("us", tz="UTC")),
        ("method", pa.string()),
        ("endpoint", pa.string()),
        ("protocol", pa.string()),
        ("status", pa.int32()),
        ("response_bytes", pa.int64()),
        ("sequence", pa.int64()),
    ]
)


def dataset_path(dataset):
    if not dataset or any(
        c not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_" for c in dataset
    ):
        raise ValueError("Invalid dataset ID")
    path = PROCESSED_DIR / dataset
    if not (path / "metadata.json").exists():
        raise ValueError("Dataset not found or not yet preprocessed")
    return path


def catalog():
    processed = [json.loads(p.read_text()) for p in sorted(PROCESSED_DIR.glob("*/metadata.json"))]
    raw = [
        dict(name=p.name, size_bytes=p.stat().st_size)
        for p in sorted(RAW_DIR.iterdir())
        if p.is_file() and not p.name.startswith(".") and not p.name.endswith((".part", ".source.json"))
    ]
    return dict(datasets=processed, raw_files=raw)


def preprocess(
    filename,
    limit=MAX_RECORDS,
    timeout_minutes=30,
    remove_query=True,
    exclude_static=True,
    statuses=None,
    sorting="merge",
    control=None,
    progress=None,
):
    if Path(filename).name != filename:
        raise ValueError("Use a filename from the raw dataset directory")
    path = RAW_DIR / filename
    if not path.is_file():
        raise ValueError("Raw file not found")
    if not 1 <= limit <= MAX_RECORDS:
        raise ValueError(f"Record limit must be 1..{MAX_RECORDS}")
    if sorting not in ("merge", "quick"):
        raise ValueError("Unknown sorting algorithm")
    dataset = uuid4().hex[:12]
    dest = PROCESSED_DIR / dataset
    dest.mkdir()
    started = perf_counter()
    report = dict(
        total_records=0,
        parsed_records=0,
        malformed_records=0,
        filtered_records=0,
        dataset_size_bytes=path.stat().st_size,
        record_limit=limit,
        limit_reached=False,
    )
    buffer, mining_records = [], []
    salt_path = PROCESSED_DIR / ".host_salt"
    if not salt_path.exists():
        salt_path.write_text(os.urandom(32).hex())
        salt_path.chmod(0o600)
    salt = salt_path.read_text()
    try:
        with pq.ParquetWriter(dest / "records.parquet", SCHEMA, compression="zstd") as writer:
            for seq, line in enumerate(lines(path)):
                if seq >= limit:
                    report["limit_reached"] = True
                    break
                if control:
                    control.check()
                report["total_records"] += 1
                try:
                    record = parse_line(line, seq, remove_query, salt)
                except (ValueError, OverflowError):
                    report["malformed_records"] += 1
                    continue
                report["parsed_records"] += 1
                buffer.append(record)
                if behavioral(record, exclude_static, statuses):
                    mining_records.append(record)
                else:
                    report["filtered_records"] += 1
                if len(buffer) >= 4096:
                    writer.write_table(pa.Table.from_pylist(buffer, schema=SCHEMA))
                    buffer.clear()
                    if progress:
                        progress(min(0.65, seq / limit * 0.65), f"Parsed {seq + 1:,} records")
            if buffer:
                writer.write_table(pa.Table.from_pylist(buffer, schema=SCHEMA))
        if not report["parsed_records"]:
            raise ValueError("No valid access log records were found")
        if progress:
            progress(0.7, "Sorting behavioral requests")
        stats = {}
        sorter = merge_sort if sorting == "merge" else randomized_quicksort
        ordered = sorter(
            mining_records,
            key=lambda r: (r["host_id"], r["timestamp"], r["sequence"]),
            stats=stats,
            control=control,
        )
        sessions = list(sessionize(ordered, timeout_minutes, control))
        (dest / "sessions.json").write_text(json.dumps(sessions, default=str))
        con = duckdb.connect()
        try:
            con.read_parquet(str(dest / "records.parquet")).create_view("logs")
            hosts, endpoints = con.execute(
                "SELECT count(DISTINCT host_id), count(DISTINCT endpoint) FROM logs"
            ).fetchone()
            duplicates = con.execute(
                "SELECT coalesce(sum(n-1),0) FROM (SELECT count(*) n FROM logs GROUP BY host_id,timestamp,method,endpoint,protocol,status,response_bytes)"
            ).fetchone()[0]
        finally:
            con.close()
        report.update(
            unique_hosts=hosts,
            unique_endpoints=endpoints,
            duplicate_records=duplicates,
            processing_seconds=perf_counter() - started,
            total_sessions=len(sessions),
        )
        metadata = dict(
            id=dataset,
            name=filename,
            kind="access_logs",
            report=report,
            configuration=dict(
                timeout_minutes=timeout_minutes,
                remove_query=remove_query,
                exclude_static=exclude_static,
                statuses=statuses,
                sorting=sorting,
            ),
            sorting_statistics=stats,
        )
        (dest / "metadata.json").write_text(json.dumps(metadata, indent=2))
        return metadata
    except BaseException:
        # Unpublished partial files are never listed as usable datasets.
        (dest / "FAILED").write_text("Processing did not complete; safe to inspect or remove this directory.")
        raise


def sessions(dataset):
    path = dataset_path(dataset) / "sessions.json"
    if not path.exists():
        raise ValueError("Session and navigation analytics require an access log dataset")
    return json.loads(path.read_text())


def transactions(dataset):
    path = dataset_path(dataset)
    if (path / "transactions.json").exists():
        return json.loads((path / "transactions.json").read_text())
    return [s["unique_pages"] for s in sessions(dataset)]


def import_transactions(filename, limit=MAX_RECORDS, control=None):
    if Path(filename).name != filename:
        raise ValueError("Unsafe filename")
    from backend.pipeline.parser import lines

    if not 1 <= limit <= MAX_RECORDS:
        raise ValueError(f"Record limit must be 1..{MAX_RECORDS}")
    tx = []
    for line in lines(RAW_DIR / filename):
        if control:
            control.check()
        if line.startswith(("#", "%", "@")) or not line.strip():
            continue
        tokens = line.split()
        items = [v for v in tokens if v not in ("-1", "-2")]
        if not all(v.isdigit() for v in items):
            raise ValueError("Expected SPMF integer transactions")
        tx.append(sorted(set(items)))
        if len(tx) >= limit:
            break
    if not tx:
        raise ValueError("No transactions found")
    dataset = uuid4().hex[:12]
    dest = PROCESSED_DIR / dataset
    dest.mkdir()
    (dest / "transactions.json").write_text(json.dumps(tx))
    meta = dict(
        id=dataset, name=filename, kind="transactions", report=dict(total_sessions=len(tx), parsed_records=0)
    )
    (dest / "metadata.json").write_text(json.dumps(meta, indent=2))
    return meta
