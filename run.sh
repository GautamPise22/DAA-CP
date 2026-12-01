#!/usr/bin/env bash
# LogScope launcher for Linux / WSL. Works from any working directory.
set -euo pipefail
PROJECT_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
if command -v python3 >/dev/null 2>&1; then
  BOOTSTRAP_PYTHON="$(command -v python3)"
elif command -v python >/dev/null 2>&1; then
  BOOTSTRAP_PYTHON="$(command -v python)"
else
  echo "Python 3.11+ is required to manage LogScope." >&2
  exit 1
fi
exec "$BOOTSTRAP_PYTHON" "$PROJECT_ROOT/scripts/manage.py" "$@"
