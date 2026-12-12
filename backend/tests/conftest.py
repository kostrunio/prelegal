"""Points the app at a temporary database and a stub frontend before it is imported."""

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

_tmp = Path(tempfile.mkdtemp())
(_tmp / "out" / "nda").mkdir(parents=True)
(_tmp / "out" / "index.html").write_text("<h1>Sign in</h1>")
(_tmp / "out" / "nda" / "index.html").write_text("<h1>Mutual NDA creator</h1>")
os.environ["DB_PATH"] = str(_tmp / "data" / "prelegal.db")
os.environ["STATIC_DIR"] = str(_tmp / "out")


@pytest.fixture
def client():
    """A client for the app, with its startup (database creation) run."""
    from prelegal_backend.main import app

    with TestClient(app) as client:
        yield client
