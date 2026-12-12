"""FastAPI app: the /api routes plus the statically exported frontend."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from prelegal_backend.db import init_db

ROOT = Path(__file__).resolve().parents[3]
DB_PATH = Path(os.environ.get("DB_PATH", ROOT / "backend" / "data" / "prelegal.db"))
STATIC_DIR = Path(os.environ.get("STATIC_DIR", ROOT / "frontend" / "out"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db(DB_PATH)
    yield


app = FastAPI(title="Prelegal", lifespan=lifespan)


@app.get("/api/health")
def health() -> dict[str, str]:
    """Report that the backend is up."""
    return {"status": "ok"}


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="frontend")
