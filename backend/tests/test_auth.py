import os
import sqlite3

from conftest import sign_up
from fastapi.testclient import TestClient

from prelegal_backend.auth import hash_password, verify_password


def test_password_hash_verifies_only_the_same_password():
    stored = hash_password("correct horse")
    assert "correct horse" not in stored
    assert verify_password("correct horse", stored)
    assert not verify_password("wrong horse", stored)


def test_sign_up_signs_the_user_in(client):
    response = sign_up(client, "Ada@Example.com")
    assert response.status_code == 201
    assert response.json() == {"id": 1, "email": "ada@example.com"}
    assert "httponly" in response.headers["set-cookie"].lower()
    assert client.get("/api/auth/me").json() == {"id": 1, "email": "ada@example.com"}


def test_sign_up_rejects_a_taken_email(client):
    sign_up(client)
    response = sign_up(client, "ADA@example.com")
    assert response.status_code == 409
    assert response.json()["detail"] == "An account with this email already exists."


def test_sign_up_rejects_short_passwords_and_bad_emails(client):
    assert sign_up(client, password="short").status_code == 422
    assert sign_up(client, email="not-an-email").status_code == 422
    assert sign_up(client, password="x" * 129).status_code == 422


def test_sign_in_after_sign_out(client):
    sign_up(client)
    assert client.post("/api/auth/signout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401

    response = client.post("/api/auth/signin", json={"email": "ada@example.com", "password": "correct horse"})
    assert response.status_code == 200
    assert client.get("/api/auth/me").json()["email"] == "ada@example.com"


def test_sign_in_rejects_wrong_password_and_unknown_email(client):
    sign_up(client)
    client.post("/api/auth/signout")
    for email, password in [("ada@example.com", "wrong horse"), ("bob@example.com", "correct horse")]:
        response = client.post("/api/auth/signin", json={"email": email, "password": password})
        assert response.status_code == 401
        assert response.json()["detail"] == "Wrong email or password."


def test_sign_out_ends_the_session_on_the_server(client):
    sign_up(client)
    token = client.cookies["session"]
    client.post("/api/auth/signout")
    client.cookies.set("session", token)
    assert client.get("/api/auth/me").status_code == 401


def test_sign_up_is_committed_before_the_response_is_sent(client):
    """The browser uses the session cookie straight away, so it must already be stored."""
    committed = []
    app = client.app

    async def check_on_response(scope, receive, send):
        async def checking_send(message):
            if message["type"] == "http.response.start":
                with sqlite3.connect(os.environ["DB_PATH"]) as conn:
                    committed.append(conn.execute("SELECT COUNT(*) FROM sessions").fetchone()[0])
            await send(message)

        await app(scope, receive, checking_send)

    with TestClient(check_on_response) as checked:
        sign_up(checked)

    assert committed == [1]
