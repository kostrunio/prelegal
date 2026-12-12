"""Points the app at a temporary database, a stub frontend and the real templates before it is imported."""

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

_tmp = Path(tempfile.mkdtemp())
(_tmp / "out" / "create").mkdir(parents=True)
(_tmp / "out" / "index.html").write_text("<h1>Sign in</h1>")
(_tmp / "out" / "create" / "index.html").write_text("<h1>Document creator</h1>")
os.environ["DB_PATH"] = str(_tmp / "data" / "prelegal.db")
os.environ["STATIC_DIR"] = str(_tmp / "out")
os.environ["TEMPLATES_DIR"] = str(Path(__file__).resolve().parents[2] / "templates")


@pytest.fixture
def client():
    """A client for the app, with its startup (database creation) run."""
    from prelegal_backend.main import app

    with TestClient(app) as client:
        yield client


def sign_up(client, email: str = "ada@example.com", password: str = "correct horse"):
    """Registers a user; the client keeps their session cookie."""
    return client.post("/api/auth/signup", json={"email": email, "password": password})


@pytest.fixture
def signed_in(client):
    """A client signed in as a newly registered user."""
    sign_up(client)
    return client
