import os
import sqlite3


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_startup_creates_database(client):
    with sqlite3.connect(os.environ["DB_PATH"]) as conn:
        tables = conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    assert {("users",), ("sessions",), ("documents",)} <= set(tables)


def test_serves_login_page(client):
    response = client.get("/")
    assert response.status_code == 200
    assert "Sign in" in response.text


def test_serves_nested_page(client):
    response = client.get("/create/")
    assert response.status_code == 200
    assert "Document creator" in response.text
