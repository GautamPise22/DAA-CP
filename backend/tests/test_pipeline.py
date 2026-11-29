from datetime import timedelta
import pytest
from backend.pipeline.parser import parse_line, normalize_url
from backend.pipeline.cleaner import behavioral
from backend.pipeline.sessionizer import sessionize
from backend.algorithms.sorting.merge_sort import merge_sort

LINE = 'host1 - - [01/Jul/1995:00:00:01 -0400] "GET /history//apollo/?x=1 HTTP/1.0" 200 6245'


def test_parser():
    r = parse_line(LINE)
    assert r["timestamp"].utcoffset() == timedelta(hours=-4)
    assert r["endpoint"] == "/history/apollo/"
    assert r["host_id"] != "host1"
    assert r["response_bytes"] == 6245
    assert parse_line(LINE + ' "-" "browser"')["status"] == 200
    assert parse_line(LINE.replace("6245", "-"))["response_bytes"] is None
    assert normalize_url("/a?q=x", False) == "/a?q=x"
    assert parse_line(LINE.replace(" 200 ", " 404 "))["status"] == 404
    assert not behavioral(parse_line(LINE.replace(" 200 ", " 404 ")))
    with pytest.raises(ValueError):
        parse_line("invalid")
    with pytest.raises(ValueError):
        parse_line(LINE.replace("Jul", "Bad"))


def test_static():
    r = parse_line(LINE.replace("/history//apollo/?x=1", "/asset.gif"))
    assert not behavioral(r)
    assert behavioral(r, False)


def test_sessions():
    r = parse_line(LINE)
    records = [
        dict(r, sequence=0),
        dict(r, sequence=1, timestamp=r["timestamp"] + timedelta(minutes=30)),
        dict(r, sequence=2, timestamp=r["timestamp"] + timedelta(minutes=61)),
        dict(r, host_id="zzz", sequence=3),
    ]
    data = list(sessionize(merge_sort(records, key=lambda x: (x["host_id"], x["timestamp"], x["sequence"]))))
    assert len(data) == 3
    assert data[0]["request_count"] == 2
    assert len(data[0]["unique_pages"]) == 1
    assert len(data[0]["pages"]) == 2
    assert len({s["id"] for s in data}) == 3
    with pytest.raises(ValueError):
        list(sessionize(list(reversed(records))))


def test_compressed_and_bounded_lines(tmp_path):
    import gzip
    from backend.pipeline.parser import lines

    path = tmp_path / "records.gz"
    with gzip.open(path, "wt") as stream:
        stream.write(LINE + "\n")
    assert parse_line(next(lines(path)))["status"] == 200
    huge = tmp_path / "huge.log"
    huge.write_text("x" * 1_048_577)
    with pytest.raises(ValueError, match="line limit"):
        list(lines(huge))
