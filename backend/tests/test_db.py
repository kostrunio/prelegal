import sqlite3

from prelegal_backend.db import init_db


def columns(path, table="users"):
    with sqlite3.connect(path) as conn:
        return [row[1] for row in conn.execute(f"PRAGMA table_info({table})")]


def test_init_db_creates_users_table(tmp_path):
    path = tmp_path / "nested" / "app.db"
    init_db(path)
    assert columns(path) == ["id", "email", "password_hash", "created_at"]


def test_init_db_starts_from_scratch(tmp_path):
    path = tmp_path / "app.db"
    init_db(path)
    with sqlite3.connect(path) as conn:
        conn.execute("INSERT INTO users (email, password_hash) VALUES ('a@b.c', 'x')")
    init_db(path)
    with sqlite3.connect(path) as conn:
        assert conn.execute("SELECT COUNT(*) FROM users").fetchone() == (0,)
