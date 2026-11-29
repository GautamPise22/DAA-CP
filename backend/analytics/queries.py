from collections import Counter
import duckdb
from backend.storage.repository import dataset_path, sessions


def overview(dataset, start=None, end=None, method=None, status=None, endpoint=None):
    path = dataset_path(dataset) / "records.parquet"
    if not path.exists():
        raise ValueError("General analytics require an access log dataset")
    clauses, params = [], []
    for value, expression in [
        (start, "timestamp >= ?::TIMESTAMPTZ"),
        (end, "timestamp <= ?::TIMESTAMPTZ"),
        (method, "method = ?"),
        (status, "status = ?"),
        (endpoint, "endpoint = ?"),
    ]:
        if value is not None and value != "":
            clauses.append(expression)
            params.append(value)
    con = duckdb.connect()
    try:
        con.read_parquet(str(path)).create_view("raw")
        # Parameterized values, fixed SQL expressions; log text is never executable SQL.
        con.execute(
            "CREATE TEMP TABLE logs AS SELECT * FROM raw"
            + (" WHERE " + " AND ".join(clauses) if clauses else ""),
            params,
        )

        def rows(sql, names):
            return [dict(zip(names, row)) for row in con.execute(sql).fetchall()]

        row = con.execute(
            "SELECT count(*),count(DISTINCT host_id),count(DISTINCT endpoint), coalesce(sum(response_bytes),0), count(*) FILTER(WHERE status BETWEEN 200 AND 399), count(*) FILTER(WHERE status BETWEEN 400 AND 499),count(*) FILTER(WHERE status>=500) FROM logs"
        ).fetchone()
        total, hosts, endpoints, size, good, client, server = row
        return dict(
            total_requests=total,
            unique_hosts=hosts,
            unique_endpoints=endpoints,
            transferred_bytes=size,
            successful_percentage=100 * good / total if total else 0,
            client_error_percentage=100 * client / total if total else 0,
            server_error_percentage=100 * server / total if total else 0,
            traffic=rows(
                "SELECT strftime(date_trunc('hour',timestamp),'%Y-%m-%d %H:00') label,count(*) count FROM logs GROUP BY 1 ORDER BY 1",
                ["label", "count"],
            ),
            hourly=rows(
                "SELECT hour(timestamp) label,count(*) count FROM logs GROUP BY 1 ORDER BY 1",
                ["label", "count"],
            ),
            methods=rows(
                "SELECT method label,count(*) count FROM logs GROUP BY 1 ORDER BY 2 DESC", ["label", "count"]
            ),
            statuses=rows(
                "SELECT status label,count(*) count FROM logs GROUP BY 1 ORDER BY 1", ["label", "count"]
            ),
            endpoints=rows(
                "SELECT endpoint label,count(*) count FROM logs GROUP BY 1 ORDER BY 2 DESC,1 LIMIT 25",
                ["label", "count"],
            ),
            hosts=rows(
                "SELECT host_id label,count(*) count FROM logs GROUP BY 1 ORDER BY 2 DESC,1 LIMIT 10",
                ["label", "count"],
            ),
            response_sizes=rows(
                "SELECT CASE WHEN response_bytes IS NULL THEN 'Unknown' WHEN response_bytes<1024 THEN '<1 KB' WHEN response_bytes<102400 THEN '1–100 KB' ELSE '>=100 KB' END label,count(*) count FROM logs GROUP BY 1",
                ["label", "count"],
            ),
            timezone="UTC",
            session_statistics=session_statistics(dataset),
            session_scope="Sessions use the full preprocessed behavioral dataset; request filters affect request analytics only.",
        )
    finally:
        con.close()


def session_statistics(dataset):
    data = sessions(dataset)
    n = len(data)
    return dict(
        total_sessions=n,
        average_duration_seconds=sum(s["duration_seconds"] for s in data) / n if n else 0,
        average_requests=sum(s["request_count"] for s in data) / n if n else 0,
        entry_pages=Counter(s["pages"][0] for s in data).most_common(10),
        exit_pages=Counter(s["pages"][-1] for s in data).most_common(10),
        length_distribution=[
            dict(label=k, count=v) for k, v in sorted(Counter(s["request_count"] for s in data).items())
        ],
    )


def navigation(dataset, limit=15):
    data = sessions(dataset)
    edges, sequences, pages = Counter(), Counter(), Counter()
    for s in data:
        pages.update(s["pages"])
        edges.update(zip(s["pages"], s["pages"][1:]))
        for i in range(len(s["pages"]) - 2):
            sequences[tuple(s["pages"][i : i + 3])] += 1
    selected = {p for p, _ in pages.most_common(limit)}
    return dict(
        nodes=[dict(id=p, count=pages[p]) for p in sorted(selected)],
        edges=[
            dict(source=a, target=b, count=n)
            for (a, b), n in edges.most_common()
            if a in selected and b in selected
        ][:100],
        sequences=[dict(pages=list(p), count=n) for p, n in sequences.most_common(20)],
        statistics=session_statistics(dataset),
        node_limit=limit,
    )
