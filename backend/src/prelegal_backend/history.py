"""The signed-in user's saved documents: their chat and fields, so they can be reopened."""

import json
import sqlite3

from fastapi import APIRouter, HTTPException

from prelegal_backend.auth import CurrentUser, Db
from prelegal_backend.chat import CamelModel, DocumentId, Message

router = APIRouter(prefix="/api/documents")


class DocumentDraft(CamelModel):
    document_id: DocumentId
    fields: dict[str, str]
    messages: list[Message]


class DocumentSummary(CamelModel):
    id: int
    document_id: DocumentId
    fields: dict[str, str]
    updated_at: str


class SavedDocument(DocumentSummary):
    messages: list[Message]


def to_summary(row: sqlite3.Row) -> DocumentSummary:
    return DocumentSummary(
        id=row["id"],
        document_id=row["document_id"],
        fields=json.loads(row["fields"]),
        updated_at=row["updated_at"],
    )


def to_saved(row: sqlite3.Row) -> SavedDocument:
    return SavedDocument(**to_summary(row).model_dump(), messages=json.loads(row["messages"]))


def columns(draft: DocumentDraft) -> tuple[str, str, str]:
    """The draft's document_id, fields and messages, as stored."""
    messages = [message.model_dump() for message in draft.messages]
    return draft.document_id, json.dumps(draft.fields), json.dumps(messages)


def find(db: sqlite3.Connection, user_id: int, id: int) -> sqlite3.Row:
    """The user's document with this id; 404 when it is missing or someone else's."""
    row = db.execute(
        "SELECT * FROM documents WHERE id = ? AND user_id = ?", (id, user_id)
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Document not found.")
    return row


@router.get("", response_model_by_alias=True)
def list_documents(user: CurrentUser, db: Db) -> list[DocumentSummary]:
    """The user's documents, most recently updated first."""
    rows = db.execute(
        "SELECT id, document_id, fields, updated_at FROM documents WHERE user_id = ? "
        "ORDER BY updated_at DESC, id DESC",
        (user.id,),
    )
    return [to_summary(row) for row in rows]


@router.get("/{id}", response_model_by_alias=True)
def get_document(id: int, user: CurrentUser, db: Db) -> SavedDocument:
    """One of the user's documents, with its chat."""
    return to_saved(find(db, user.id, id))


@router.post("", status_code=201, response_model_by_alias=True)
def create_document(draft: DocumentDraft, user: CurrentUser, db: Db) -> SavedDocument:
    """Saves a new document for the user."""
    cursor = db.execute(
        "INSERT INTO documents (user_id, document_id, fields, messages) VALUES (?, ?, ?, ?)",
        (user.id, *columns(draft)),
    )
    return to_saved(find(db, user.id, cursor.lastrowid))


@router.put("/{id}", response_model_by_alias=True)
def update_document(id: int, draft: DocumentDraft, user: CurrentUser, db: Db) -> SavedDocument:
    """Replaces one of the user's documents with its latest version."""
    find(db, user.id, id)
    db.execute(
        "UPDATE documents SET document_id = ?, fields = ?, messages = ?, "
        "updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (*columns(draft), id),
    )
    return to_saved(find(db, user.id, id))