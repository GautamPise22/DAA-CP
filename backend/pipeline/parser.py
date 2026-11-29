"""Streaming Apache Common/Combined parser. Raw hosts never leave this module."""

import gzip
import hashlib
import re
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

LINE = re.compile(
    r'^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([^"\r\n]*)"\s+(\d{3})\s+(\d+|-)(?:\s+"[^"\r\n]*"\s+"[^"\r\n]*")?\s*$'
)


def normalize_url(url, remove_query=True):
    parts = urlsplit(url)
    path = re.sub(r"/+", "/", parts.path or "/")
    return path if remove_query or not parts.query else path + "?" + parts.query


def parse_line(line, sequence=0, remove_query=True, salt="logscope-local"):
    match = LINE.match(line)
    if not match:
        raise ValueError("Malformed access record")
    host, timestamp, request, status, size = match.groups()
    fields = request.split()
    if len(fields) != 3 or not fields[2].startswith("HTTP/"):
        raise ValueError("Malformed HTTP request")
    method, url, protocol = fields
    return dict(
        host_id=hashlib.sha256((salt + host).encode()).hexdigest()[:20],
        timestamp=datetime.strptime(timestamp, "%d/%b/%Y:%H:%M:%S %z"),
        method=method,
        endpoint=normalize_url(url, remove_query),
        protocol=protocol,
        status=int(status),
        response_bytes=None if size == "-" else int(size),
        sequence=sequence,
    )


def lines(path):
    opener = gzip.open if Path(path).suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8", errors="replace") as stream:
        while line := stream.readline(1_048_577):
            if len(line) > 1_048_576:
                raise ValueError("Record exceeds 1 MiB line limit")
            yield line
