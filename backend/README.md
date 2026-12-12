# Prelegal backend

FastAPI app that serves the `/api` routes and the static frontend export. On startup it
recreates the SQLite database (`DB_PATH`, default `backend/data/prelegal.db`) with a `users` table.

`POST /api/chat` drafts the Mutual NDA with an AI (LiteLLM, OpenRouter, Cerebras, structured
outputs; see `chat.py`). It needs `OPENROUTER_API_KEY` in the root `.env`; without it the
live-model test is skipped.

```bash
uv sync
uv run uvicorn prelegal_backend.main:app --port 8000   # serves ../frontend/out (STATIC_DIR)
uv run pytest
```
