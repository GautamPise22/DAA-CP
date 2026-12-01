.PHONY: setup backend frontend build test lint
setup:
	python -m venv .venv
	.venv/bin/pip install -e '.[dev]'
	cd frontend && npm ci
backend:
	.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8000
frontend:
	cd frontend && npm run dev
build:
	cd frontend && npm run build
test:
	.venv/bin/pytest -q
	cd frontend && npm test
lint:
	.venv/bin/ruff check backend scripts
	cd frontend && npm run lint && npm run typecheck

.PHONY: start stop restart status clear-cache logs
start:
	./run.sh start
stop:
	./run.sh stop
restart:
	./run.sh restart
status:
	./run.sh status
clear-cache:
	./run.sh clear-cache
logs:
	./run.sh logs
