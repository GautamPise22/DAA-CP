import time
import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.services.jobs import jobs
from backend.tests.test_pipeline import LINE


@pytest.fixture
def client(tmp_path, monkeypatch):
    from backend.storage import repository as repo
    import backend.main as main

    raw, processed = tmp_path / "raw", tmp_path / "processed"
    raw.mkdir()
    processed.mkdir()
    monkeypatch.setattr(repo, "RAW_DIR", raw)
    monkeypatch.setattr(repo, "PROCESSED_DIR", processed)
    monkeypatch.setattr(main, "RAW_DIR", raw)
    with TestClient(app) as c:
        yield c


def wait(client, job):
    for _ in range(200):
        result = client.get("/api/jobs/" + job["id"]).json()
        if result["status"] not in ("running", "queued"):
            return result
        time.sleep(0.01)
    pytest.fail("Job did not complete")


def test_real_workflow(client):
    assert client.get("/api/health").json()["status"] == "ok"
    assert client.get("/api/datasets").json()["datasets"] == []
    content = "\n".join(
        [LINE, LINE.replace(" 200 ", " 404 "), "bad", LINE.replace("/history//apollo/?x=1", "/home")]
    )
    response = client.post("/api/datasets/import", files={"file": ("../../nasa.log", content)})
    assert response.status_code == 200
    name = response.json()["filename"]
    assert "/" not in name
    job = client.post("/api/datasets/preprocess", json={"filename": name}).json()
    result = wait(client, job)
    assert result["status"] == "complete", result
    data = result["result"]
    assert data["report"]["malformed_records"] == 1
    assert data["report"]["parsed_records"] == 3
    assert data["report"]["filtered_records"] == 1
    ident = data["id"]
    overview = client.get("/api/analytics/overview", params={"dataset": ident}).json()
    assert overview["total_requests"] == 3
    assert overview["client_error_percentage"] == pytest.approx(100 / 3)
    assert (
        client.get("/api/analytics/overview", params={"dataset": ident, "status": 404}).json()[
            "total_requests"
        ]
        == 1
    )
    assert client.get("/api/sessions", params={"dataset": ident}).json()["total"] == 1
    assert client.get("/api/navigation/graph", params={"dataset": ident}).json()["edges"]
    mining = wait(client, client.post("/api/mining/run", json={"dataset": ident, "comparison": True}).json())
    assert mining["status"] == "complete"
    assert len(mining["result"]["algorithms"]) == 3
    rules = client.post("/api/association-rules", json={"run_id": mining["id"], "min_lift": 0}).json()
    assert rules["rules"]
    assert client.get(f"/api/datasets/{ident}/preview").json()["records"]
    assert client.post("/api/mining/run", json={"dataset": ident, "min_support": 0}).status_code == 422
    assert client.post("/api/datasets/import", files={"file": ("x.txt", "<html>")}).status_code == 400
    assert client.get("/api/analytics/overview", params={"dataset": "../../etc"}).status_code == 400


def test_cancel(client):
    def work(c, p):
        while True:
            c.check()
            time.sleep(0.001)

    job = jobs.submit(work)
    assert client.post("/api/jobs/" + job["id"] + "/cancel").status_code == 200
    assert wait(client, job)["status"] == "cancelled"


def test_transaction_experiments(client, tmp_path, monkeypatch):
    from backend.benchmarks import engine
    import backend.main as main

    destination = tmp_path / "results"
    destination.mkdir()
    monkeypatch.setattr(engine, "RESULTS_DIR", destination)
    monkeypatch.setattr(main, "RESULTS_DIR", destination)
    imported = client.post(
        "/api/datasets/import", files={"file": ("bms.txt", "1 2\n1 3\n1 2 3\n2 3\n")}
    ).json()
    processed = wait(
        client,
        client.post(
            "/api/datasets/preprocess",
            json={"filename": imported["filename"], "kind": "transactions", "limit": 100},
        ).json(),
    )
    assert processed["status"] == "complete"
    dataset = processed["result"]["id"]
    assert client.get("/api/analytics/overview", params={"dataset": dataset}).status_code == 400
    optimization = wait(
        client, client.post("/api/optimization/run", json={"dataset": dataset, "k": 2, "exact": True}).json()
    )
    assert optimization["status"] == "complete"
    assert len(optimization["result"]["results"]) == 3
    assert all(row["approximation_ratio"] == 1 for row in optimization["result"]["results"])
    sampling = wait(
        client,
        client.post("/api/sampling/run", json={"dataset": dataset, "fractions": [1], "trials": 2}).json(),
    )
    assert sampling["result"]["aggregates"][0]["f1"] == 1
    measured = wait(
        client,
        client.post(
            "/api/benchmarks/run", json={"dataset": dataset, "sizes": [4], "supports": [0.5], "runs": 1}
        ).json(),
    )
    assert measured["status"] == "complete"
    rows = client.get("/api/benchmarks/results").json()["rows"]
    assert len(rows) == 3
    assert all(row["median_ns"] > 0 and row["peak_memory_bytes"] > 0 for row in rows)
    assert "median_ns" in client.get("/api/benchmarks/export").text
    assert len(client.get("/api/benchmarks/export?format=json").json()) == 3
    assert client.get("/api/jobs/missing").status_code == 400
    assert client.get("/api/sessions?dataset=x&limit=0").status_code == 422
