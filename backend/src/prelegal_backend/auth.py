"""Sign up, sign in and sign out, with sessions kept in an HttpOnly cookie."""

import hashlib
import hmac
import secrets
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, EmailStr, Field

from prelegal_backend.db import get_db

COOKIE = "session"
router = APIRouter(prefix="/api/auth")
# scope="function" commits before the response is sent, so a client acting on it
# (e.g. using a new session cookie) never reads the database before the commit.
Db = Annotated[sqlite3.Connection, Depends(get_db, scope="function")]


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class NewAccount(Credentials):
    password: str = Field(min_length=8, max_length=128)


class User(BaseModel):
    id: int
    email: str


def hash_password(password: str) -> str:
    """A salted scrypt hash, stored as 'salt$hash' in hex."""
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    """Whether password matches a hash from hash_password."""
    salt, digest = stored.split("$")
    candidate = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1)
    return hmac.compare_digest(candidate.hex(), digest)


def start_session(db: sqlite3.Connection, response: Response, user_id: int) -> None:
    """Creates a session for the user and sets its cookie."""
    token = secrets.token_urlsafe(32)
    db.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user_id))
    response.set_cookie(COOKIE, token, httponly=True, samesite="lax")


def current_user(db: Db, session: Annotated[str | None, Cookie()] = None) -> User:
    """The signed-in user; 401 when the session cookie is missing or unknown."""
    row = db.execute(
        "SELECT users.id, users.email FROM sessions JOIN users ON users.id = sessions.user_id "
        "WHERE sessions.token = ?",
        (session,),
    ).fetchone()
    if row is None:
        raise HTTPException(401, "Please sign in.")
    return User(id=row["id"], email=row["email"])


CurrentUser = Annotated[User, Depends(current_user)]


@router.post("/signup", status_code=201)
def sign_up(credentials: NewAccount, response: Response, db: Db) -> User:
    """Registers a new user and signs them in."""
    email = credentials.email.lower()
    try:
        cursor = db.execute(
            "INSERT INTO users (email, password_hash) VALUES (?, ?)",
            (email, hash_password(credentials.password)),
        )
    except sqlite3.IntegrityError:
        raise HTTPException(409, "An account with this email already exists.") from None
    start_session(db, response, cursor.lastrowid)
    return User(id=cursor.lastrowid, email=email)


@router.post("/signin")
def sign_in(credentials: Credentials, response: Response, db: Db) -> User:
    """Signs in a registered user."""
    email = credentials.email.lower()
    row = db.execute("SELECT id, password_hash FROM users WHERE email = ?", (email,)).fetchone()
    if row is None or not verify_password(credentials.password, row["password_hash"]):
        raise HTTPException(401, "Wrong email or password.")
    start_session(db, response, row["id"])
    return User(id=row["id"], email=email)


@router.post("/signout", status_code=204)
def sign_out(response: Response, db: Db, session: Annotated[str | None, Cookie()] = None) -> None:
    """Ends the current session."""
    db.execute("DELETE FROM sessions WHERE token = ?", (session,))
    response.delete_cookie(COOKIE)


@router.get("/me")
def me(user: CurrentUser) -> User:
    """The signed-in user."""
    return user
