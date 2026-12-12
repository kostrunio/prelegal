# Prelegal backend

FastAPI app that serves the `/api` routes and the static frontend export. On startup it
recreates the SQLite database (`DB_PATH`, default `backend/data/prelegal.db`) with a `users` table.

```bash
uv sync
uv run uvicorn prelegal_backend.main:app --port 8000   # serves ../frontend/out (STATIC_DIR)
uv run pytest
```
