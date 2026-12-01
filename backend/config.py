"""Single source of application limits and local paths."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SERVER_HOST = os.getenv("LOGSCOPE_HOST", "127.0.0.1")
SERVER_PORT = int(os.getenv("LOGSCOPE_PORT", "8000"))
VENV_DIR = Path(os.getenv("LOGSCOPE_VENV", ROOT / ".venv")).resolve()
DATA_DIR = Path(os.getenv("LOGSCOPE_DATA_DIR", ROOT / "datasets")).resolve()
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
RESULTS_DIR = Path(os.getenv("LOGSCOPE_RESULTS_DIR", ROOT / "results")).resolve()
MAX_RECORDS = int(os.getenv("LOGSCOPE_MAX_RECORDS", "100000"))
JOB_TIMEOUT = float(os.getenv("LOGSCOPE_JOB_TIMEOUT", "120"))
MAX_UPLOAD_BYTES = int(os.getenv("LOGSCOPE_MAX_UPLOAD_MB", "100")) * 1024**2
MAX_OPERATIONS = 2_000_000
MAX_PATTERNS = 100_000
COMBINATION_BUDGET = 100_000


def ensure_directories():
    for directory in (RAW_DIR, PROCESSED_DIR, RESULTS_DIR):
        directory.mkdir(parents=True, exist_ok=True)
