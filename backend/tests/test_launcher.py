"""Lifecycle tests use isolated checkouts and ephemeral loopback ports."""

import importlib.util
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time

import pytest

PROJECT = Path(__file__).resolve().parents[2]


def manager_for(root):
    spec = importlib.util.spec_from_file_location("test_logscope_manager", PROJECT / "scripts/manage.py")
    manager = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(manager)
    manager.ROOT = root
    manager.STATE = root / ".logscope"
    manager.SERVER = manager.STATE / "server.json"
    manager.LOG = manager.STATE / "server.log"
    return manager


def free_port():
    with socket.socket() as stream:
        stream.bind(("127.0.0.1", 0))
        return stream.getsockname()[1]


@pytest.fixture
def checkout(tmp_path):
    root = tmp_path / "project with spaces"
    for folder in ("backend", "scripts", "frontend/dist"):
        (root / folder).mkdir(parents=True, exist_ok=True)
    shutil.copyfile(PROJECT / "run.sh", root / "run.sh")
    shutil.copyfile(PROJECT / "scripts/manage.py", root / "scripts/manage.py")
    shutil.copyfile(PROJECT / "backend/config.py", root / "backend/config.py")
    (root / "backend/__init__.py").touch()
    (root / "backend/main.py").write_text("""async def app(scope, receive, send):
    if scope['type'] == 'lifespan':
        while True:
            event = await receive()
            if event['type'] == 'lifespan.startup':
                await send({'type': 'lifespan.startup.complete'})
            elif event['type'] == 'lifespan.shutdown':
                await send({'type': 'lifespan.shutdown.complete'})
                return
    else:
        await send({'type': 'http.response.start', 'status': 200, 'headers': []})
        await send({'type': 'http.response.body', 'body': b'{"status":"ok"}'})
""")
    (root / "frontend/dist/index.html").write_text("Test-only frontend")
    port = free_port()
    (root / ".env").write_text(f'LOGSCOPE_PORT={port}\nLOGSCOPE_VENV="{PROJECT / ".venv"}"\n')
    env = {k: v for k, v in os.environ.items() if not k.startswith("LOGSCOPE_")}

    def command(action, check=True):
        result = subprocess.run(
            ["bash", str(root / "run.sh"), action],
            cwd="/tmp",
            env=env,
            text=True,
            capture_output=True,
            timeout=35,
            check=False,
        )
        if check:
            assert result.returncode == 0, result.stdout + result.stderr
        return result

    yield root, port, command
    command("stop", check=False)


def test_environment_is_data_and_exports_win(tmp_path, monkeypatch):
    manager = manager_for(tmp_path)
    sentinel = tmp_path / "must-not-exist"
    (tmp_path / ".env").write_text(
        f'export LOGSCOPE_TEST_VALUE="space # text" # comment\n'
        f'LOGSCOPE_TEST_LITERAL="$(touch {sentinel})"\n'
        "LOGSCOPE_TEST_EXISTING=file\n"
    )
    for key in ("LOGSCOPE_TEST_VALUE", "LOGSCOPE_TEST_LITERAL"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("LOGSCOPE_TEST_EXISTING", "exported")
    manager.load_environment()
    assert os.environ["LOGSCOPE_TEST_VALUE"] == "space # text"
    assert os.environ["LOGSCOPE_TEST_LITERAL"].startswith("$(touch ")
    assert os.environ["LOGSCOPE_TEST_EXISTING"] == "exported"
    assert not sentinel.exists()
    monkeypatch.delenv("LOGSCOPE_TEST_VALUE")
    monkeypatch.delenv("LOGSCOPE_TEST_LITERAL")


def test_bad_environment_is_explicit(tmp_path):
    manager = manager_for(tmp_path)
    (tmp_path / ".env").write_text("BAD KEY=value\n")
    with pytest.raises(ValueError, match="line 1"):
        manager.load_environment()


def test_cache_cleanup_preserves_data_and_symlink_targets(tmp_path):
    manager = manager_for(tmp_path)
    for folder in ("backend/__pycache__", "scripts/__pycache__", "frontend/node_modules/.vite"):
        (tmp_path / folder).mkdir(parents=True)
        (tmp_path / folder / "cache.pyc").write_text("cache")
    for folder in ("datasets/raw", "datasets/processed", "results", ".venv", "frontend/dist"):
        (tmp_path / folder).mkdir(parents=True)
        (tmp_path / folder / "keep").write_text("preserve")
    (tmp_path / ".env").write_text("KEEP=1")
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "keep").write_text("preserve")
    (tmp_path / ".pytest_cache").symlink_to(outside, target_is_directory=True)
    manager.clear_cache()
    assert not (tmp_path / "backend/__pycache__").exists()
    assert not (tmp_path / "frontend/node_modules/.vite").exists()
    assert not (tmp_path / ".pytest_cache").is_symlink()
    assert (outside / "keep").read_text() == "preserve"
    assert (tmp_path / ".env").read_text() == "KEEP=1"
    assert len(list(tmp_path.rglob("keep"))) == 6


def test_start_idempotent_restart_and_stop(checkout):
    root, port, command = checkout
    assert command("status", False).returncode == 1
    assert f":{port}" in command("start").stdout
    first = json.loads((root / ".logscope/server.json").read_text())
    assert manager_for(root).same_process({k: first[k] for k in ("pid", "start_time")})
    assert "already" in command("start").stdout
    assert json.loads((root / ".logscope/server.json").read_text())["pid"] == first["pid"]
    assert "healthy" in command("status").stdout
    assert "started" in command("restart").stdout
    second = json.loads((root / ".logscope/server.json").read_text())
    assert second["pid"] != first["pid"]
    assert "Stopped" in command("stop").stdout
    assert command("status", False).returncode == 1
    assert "No LogScope" in command("stop").stdout


def test_port_conflict_never_kills_other_listener(checkout):
    _, port, command = checkout
    with socket.socket() as other:
        other.bind(("127.0.0.1", port))
        other.listen()
        result = command("start", False)
        assert result.returncode == 1
        assert "another process" in result.stderr
        assert other.getsockname()[1] == port


def test_stops_manually_started_project_server(checkout):
    root, port, command = checkout
    process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=root,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        manager = manager_for(root)
        deadline = time.monotonic() + 5
        while not manager.process_identity(process.pid) and time.monotonic() < deadline:
            time.sleep(0.05)
        assert manager.process_identity(process.pid)
        assert "Stopped" in command("stop").stdout
        assert process.wait(timeout=5) == 0 or process.returncode == -15
    finally:
        if process.poll() is None:
            process.terminate()
            process.wait(timeout=5)


def test_stop_ignores_uvicorn_from_another_checkout(checkout, tmp_path):
    root, _, command = checkout
    foreign = tmp_path / "other-project"
    (foreign / "backend").mkdir(parents=True)
    shutil.copyfile(root / "backend/main.py", foreign / "backend/main.py")
    (foreign / "backend/__init__.py").touch()
    process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(free_port()),
        ],
        cwd=foreign,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        manager = manager_for(foreign)
        deadline = time.monotonic() + 5
        while not manager.process_identity(process.pid) and time.monotonic() < deadline:
            time.sleep(0.05)
        assert manager.process_identity(process.pid)
        assert manager_for(root).process_identity(process.pid) is None
        assert "No LogScope" in command("stop").stdout
        assert process.poll() is None
    finally:
        if process.poll() is None:
            process.terminate()
        process.wait(timeout=5)


def test_stop_still_works_with_malformed_environment(checkout):
    root, _, command = checkout
    command("start")
    (root / ".env").write_text("INVALID CONFIG\n")
    assert "Stopped" in command("stop").stdout
