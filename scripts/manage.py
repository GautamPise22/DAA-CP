"""Local lifecycle management for run.sh; no third-party bootstrap dependencies.

Linux / WSL process identity uses cwd, argv, and kernel start time. Environment
files are parsed as data, never sourced or evaluated as shell commands.
"""

from __future__ import annotations

import argparse
from contextlib import contextmanager
import fcntl
import importlib.util
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import signal
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / ".logscope"
SERVER = STATE / "server.json"
LOG = STATE / "server.log"


def load_environment():
    """Read KEY=value, optional export, quotes/comments; existing exports win."""
    path = ROOT / ".env"
    if not path.exists():
        return
    if not path.is_file():
        raise ValueError(".env must be a configuration file; the virtual environment is .venv/")
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].lstrip()
        key, separator, raw = line.partition("=")
        key = key.strip()
        if not separator or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", key):
            raise ValueError(f".env line {number}: expected KEY=value")
        lexer = shlex.shlex(raw, posix=True)
        lexer.whitespace_split = True
        lexer.commenters = "#"
        try:
            tokens = list(lexer)
        except ValueError as exc:
            raise ValueError(f".env line {number}: invalid quoting") from exc
        if len(tokens) > 1:
            raise ValueError(f".env line {number}: quote values containing spaces")
        os.environ.setdefault(key, tokens[0] if tokens else "")


def configuration():
    load_environment()
    spec = importlib.util.spec_from_file_location("logscope_launcher_config", ROOT / "backend/config.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    if not 1 <= module.SERVER_PORT <= 65535:
        raise ValueError("LOGSCOPE_PORT must be between 1 and 65535")
    if module.SERVER_HOST not in ("127.0.0.1", "localhost", "::1"):
        raise ValueError("LOGSCOPE_HOST must be 127.0.0.1, localhost, or ::1 for this local launcher")
    return module


def python_executable(config):
    path = config.VENV_DIR / "bin/python"
    if not path.is_file():
        raise ValueError("Virtual environment missing. Run ./run.sh setup first.")
    return str(path)


def process_identity(pid):
    """Return identity only for a live Uvicorn instance in this exact checkout."""
    try:
        proc = Path("/proc") / str(pid)
        if (proc / "cwd").resolve(strict=True) != ROOT:
            return None
        argv = (proc / "cmdline").read_bytes().decode(errors="replace").split("\0")
        if "backend.main:app" not in argv or not any(
            Path(arg).name in ("uvicorn", "uvicorn.exe") for arg in argv if arg
        ):
            return None
        # Fields after the final ')' start with state (field 3); starttime is 22.
        fields = (proc / "stat").read_text().rsplit(")", 1)[1].split()
        if fields[0] == "Z":
            return None
        return dict(pid=int(pid), start_time=fields[19])
    except (OSError, ValueError, IndexError):
        return None


def servers():
    if not Path("/proc").is_dir():
        raise ValueError("Safe process management requires Linux / WSL with /proc.")
    return [
        identity
        for proc in Path("/proc").iterdir()
        if proc.name.isdigit() and (identity := process_identity(int(proc.name)))
    ]


def same_process(identity):
    return process_identity(identity["pid"]) == identity


def base_url(config):
    host = config.SERVER_HOST
    return f"http://[{host}]:{config.SERVER_PORT}" if ":" in host else f"http://{host}:{config.SERVER_PORT}"


def healthy(config):
    try:
        # Local health checks bypass any machine-wide HTTP proxy settings.
        opener = build_opener(ProxyHandler({}))
        with opener.open(Request(base_url(config) + "/api/health"), timeout=0.5) as response:
            data = json.load(response)
            return response.status == 200 and data.get("status") == "ok"
    except (URLError, OSError, ValueError):
        return False


def port_available(config):
    family = socket.AF_INET6 if ":" in config.SERVER_HOST else socket.AF_INET
    with socket.socket(family) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind((config.SERVER_HOST, config.SERVER_PORT))
            return True
        except OSError:
            return False


@contextmanager
def lifecycle_lock():
    STATE.mkdir(exist_ok=True)
    with (STATE / "manage.lock").open("a") as stream:
        fcntl.flock(stream, fcntl.LOCK_EX)
        yield


def checked(command, **kwargs):
    subprocess.run(command, cwd=ROOT, check=True, **kwargs)


def build_frontend():
    npm = shutil.which("npm")
    if not npm:
        raise ValueError("Node.js and npm are required to build the frontend.")
    if not (ROOT / "frontend/node_modules").is_dir():
        raise ValueError("Frontend dependencies missing. Run ./run.sh setup first.")
    subprocess.run([npm, "run", "build"], cwd=ROOT / "frontend", check=True)


def ensure_environment_file():
    if not (ROOT / ".env").exists():
        shutil.copyfile(ROOT / ".env.example", ROOT / ".env")
        (ROOT / ".env").chmod(0o600)
        print("Created .env from .env.example.")


def setup(config):
    if sys.version_info < (3, 11):
        raise ValueError("Python 3.11+ is required.")
    if not (config.VENV_DIR / "bin/python").exists():
        checked([sys.executable, "-m", "venv", str(config.VENV_DIR)])
    checked([python_executable(config), "-m", "pip", "install", "-e", ".[dev]"])
    npm = shutil.which("npm")
    if not npm:
        raise ValueError("Install Node.js 20.19+ and npm, then run setup again.")
    subprocess.run([npm, "ci"], cwd=ROOT / "frontend", check=True)
    build_frontend()
    print("Setup complete. Run ./run.sh start.")


def start(config):
    current = servers()
    if current:
        print("This checkout already has a running server: PID " + ", ".join(str(p["pid"]) for p in current))
        if healthy(config):
            print("Open " + base_url(config))
        else:
            print("It may use a different port or be starting. Use status or restart.")
        return
    executable = python_executable(config)
    # Refuse port conflicts rather than killing arbitrary processes by port.
    if not port_available(config):
        raise ValueError(
            f"Port {config.SERVER_PORT} is in use by another process. Change LOGSCOPE_PORT in .env; nothing was stopped."
        )
    checked([executable, "-c", "import uvicorn, fastapi, duckdb, pyarrow, multipart"])
    if not (ROOT / "frontend/dist/index.html").is_file():
        build_frontend()
    environment = dict(os.environ, PYTHONUNBUFFERED="1")
    with LOG.open("ab") as stream:
        process = subprocess.Popen(
            [
                executable,
                "-m",
                "uvicorn",
                "backend.main:app",
                "--host",
                config.SERVER_HOST,
                "--port",
                str(config.SERVER_PORT),
            ],
            cwd=ROOT,
            env=environment,
            stdin=subprocess.DEVNULL,
            stdout=stream,
            stderr=subprocess.STDOUT,
            start_new_session=True,
            close_fds=True,
        )
    deadline = time.monotonic() + 20
    identity = None
    while time.monotonic() < deadline:
        identity = process_identity(process.pid)
        if process.poll() is not None:
            raise ValueError(f"Server exited during startup. See {LOG}")
        if identity and healthy(config):
            SERVER.write_text(json.dumps(dict(**identity, url=base_url(config)), indent=2))
            print(f"LogScope started (PID {process.pid}).\nOpen {base_url(config)}\nLog: {LOG}")
            return
        time.sleep(0.15)
    if identity and same_process(identity):
        terminate(identity)
    raise ValueError(f"Server did not become healthy within 20 seconds. See {LOG}")


def terminate(identity):
    if not same_process(identity):
        return
    try:
        os.kill(identity["pid"], signal.SIGTERM)
        deadline = time.monotonic() + 10
        while same_process(identity) and time.monotonic() < deadline:
            time.sleep(0.1)
        if same_process(identity):
            os.kill(identity["pid"], signal.SIGKILL)
            deadline = time.monotonic() + 2
            while same_process(identity) and time.monotonic() < deadline:
                time.sleep(0.05)
        if same_process(identity):
            raise ValueError(f"Could not stop PID {identity['pid']}")
    except ProcessLookupError:
        pass


def stop():
    current = servers()
    for identity in current:
        terminate(identity)
        print(f"Stopped this checkout's server (PID {identity['pid']}).")
    SERVER.unlink(missing_ok=True)
    if not current:
        print("No LogScope server is running in this checkout.")


def status(config):
    current = servers()
    if not current:
        print("LogScope is stopped.")
        return 1
    print("Running project server PID(s): " + ", ".join(str(p["pid"]) for p in current))
    print(base_url(config) + (" — healthy" if healthy(config) else " — not responding on configured address"))
    return 0


def clear_cache():
    paths = [ROOT / name for name in (".pytest_cache", ".ruff_cache", ".mypy_cache", ".coverage", "htmlcov")]
    paths += [ROOT / "frontend" / name for name in (".vite", "node_modules/.vite", "tsconfig.tsbuildinfo")]
    for name in ("backend", "scripts"):
        directory = ROOT / name
        if directory.is_symlink():
            continue
        for current, dirs, files in os.walk(directory, followlinks=False):
            # Never descend into a symlink or a cache being removed.
            for cache in ("__pycache__",):
                if cache in dirs:
                    paths.append(Path(current) / cache)
                    dirs.remove(cache)
            dirs[:] = [d for d in dirs if not (Path(current) / d).is_symlink()]
            paths.extend(Path(current) / f for f in files if f.endswith((".pyc", ".pyo")))
    count = 0
    for path in paths:
        # An intermediate symlink (e.g. node_modules) must not redirect cleanup.
        if any(parent.is_symlink() for parent in path.parents if parent != ROOT and ROOT in parent.parents):
            continue
        if path.is_symlink():
            path.unlink()
            count += 1
        elif path.is_dir():
            shutil.rmtree(path)
            count += 1
        elif path.is_file():
            path.unlink()
            count += 1
    print(
        f"Cleared {count} project cache locations. Datasets, results, .env, .venv, dependencies and the frontend build are preserved."
    )


def main():
    parser = argparse.ArgumentParser(description="Run LogScope in .venv with .env settings (Linux / WSL).")
    parser.add_argument(
        "command",
        nargs="?",
        default="start",
        choices=["setup", "start", "run", "stop", "restart", "status", "clear-cache", "build", "logs"],
    )
    args = parser.parse_args()
    os.chdir(ROOT)
    try:
        # Stopping and cache cleanup remain usable even if .env is malformed.
        if args.command == "clear-cache":
            clear_cache()
            return 0
        with lifecycle_lock():
            if args.command == "stop":
                stop()
                return 0
            if args.command == "logs":
                print(LOG.read_text(errors="replace")[-16000:] if LOG.exists() else "No launcher log yet.")
                return 0
            if args.command in ("setup", "start", "run", "restart"):
                ensure_environment_file()
            config = configuration()
            if args.command == "setup":
                setup(config)
            elif args.command == "build":
                build_frontend()
            elif args.command == "status":
                return status(config)
            elif args.command == "restart":
                stop()
                start(config)
            else:
                start(config)
        return 0
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        print(f"LogScope: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
