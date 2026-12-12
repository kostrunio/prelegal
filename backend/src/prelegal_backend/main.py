"""FastAPI app: the /api routes plus the statically exported frontend."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from prelegal_backend import chat
from prelegal_backend.db import init_db

ROOT = Path(__file__).resolve().parents[3]
load_dotenv(ROOT / ".env")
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


@app.post("/api/chat", response_model_by_alias=True)
def document_chat(request: chat.ChatRequest) -> chat.ChatResponse:
    """Answer the user's message and return the chosen document and its fields."""
    return chat.chat(request)


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="frontend")
