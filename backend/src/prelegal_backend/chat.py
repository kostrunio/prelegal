"""AI chat that picks a supported legal document and fills in its fields from the conversation."""

import json
from typing import Literal

from litellm import completion
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from prelegal_backend.documents import DOCUMENTS, Document

MODEL = "openrouter/openai/gpt-oss-120b"
EXTRA_BODY = {"provider": {"order": ["cerebras"], "allow_fallbacks": False}}

NO_DOCUMENT = "none"
DocumentId = Literal[*DOCUMENTS]
DocumentChoice = Literal[NO_DOCUMENT, *DOCUMENTS]


class CamelModel(BaseModel):
    """Uses camelCase in JSON, matching the frontend's names."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class FieldUpdate(BaseModel):
    name: str
    value: str


class ModelTurn(CamelModel):
    """What the model returns: its message, the chosen document and the fields the user gave or changed."""

    reply: str
    document_id: DocumentChoice
    updates: list[FieldUpdate]


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(CamelModel):
    messages: list[Message]
    document_id: DocumentId | None
    fields: dict[str, str]
    today: str


class ChatResponse(CamelModel):
    reply: str
    document_id: DocumentId | None
    fields: dict[str, str]


INTRO = """You help the user draft one of these Common Paper legal agreements:
{catalog}

Chat in a friendly, concise way. If the user asks for a document that is not in this list,
explain that you can't generate it and offer the closest document from the list. Set
documentId only once the user wants one of these documents; until then use "{none}". In
your replies, refer to documents by their names only, never by their documentId."""

CHOOSING = """No document is chosen yet. Find out which agreement the user needs. Return no updates."""

DRAFTING = """The user is drafting the {name} (documentId "{id}"). If they ask for a different
document from the list, set documentId to it. Guide the user through the fields below, asking
about one or two at a time, starting with the fields that are still blank. Only once no field
is blank, say the agreement is complete and the user can download the PDF.

Fields:
{fields}

Current values (JSON):
{values}

Still blank: {blank}

In updates, return every field whose value the user has given anywhere in the conversation
(including the message where they chose the document) that is missing from or different in
the current values, using the exact field names above. Never invent values the user has not
given or agreed to; you may suggest values and use them once the user accepts."""


CHOSEN = """The user has just chosen the {name}. Put every field value they have given so far
in updates, then ask about the next fields."""


def describe(document: Document, today: str) -> str:
    """One line per field, with dates in YYYY-MM-DD."""
    lines = []
    for field in document.all_fields():
        date = f" Use YYYY-MM-DD; today is {today}." if field.date else ""
        lines.append(f"- {field.name}: {field.description}{date}")
    return "\n".join(lines)


def blank_fields(document: Document, fields: dict[str, str]) -> list[str]:
    """The names of the document's fields that have no value yet."""
    return [field.name for field in document.all_fields() if not fields.get(field.name, "").strip()]


def system_prompt(request: ChatRequest) -> str:
    """The instructions for the model: the catalog, then the chosen document's fields if any."""
    catalog = "\n".join(f'- "{d.id}": {d.name}. {d.description}' for d in DOCUMENTS.values())
    intro = INTRO.format(catalog=catalog, none=NO_DOCUMENT)
    if request.document_id is None:
        return f"{intro}\n\n{CHOOSING}"
    document = DOCUMENTS[request.document_id]
    drafting = DRAFTING.format(
        name=document.name,
        id=document.id,
        fields=describe(document, request.today),
        values=json.dumps(request.fields, indent=2),
        blank=", ".join(blank_fields(document, request.fields)) or "none, the agreement is complete",
    )
    return f"{intro}\n\n{drafting}"


def ask_llm(messages: list[dict]) -> ModelTurn:
    """Sends the conversation to the model and parses its structured reply."""
    response = completion(
        model=MODEL,
        messages=messages,
        response_format=ModelTurn,
        reasoning_effort="low",
        extra_body=EXTRA_BODY,
    )
    return ModelTurn.model_validate_json(response.choices[0].message.content)


def ask(request: ChatRequest, note: str | None = None) -> ModelTurn:
    """Asks the model for its next turn; `note` is an extra instruction after the conversation."""
    messages = [{"role": "system", "content": system_prompt(request)}]
    messages += [message.model_dump() for message in request.messages]
    if note:
        messages.append({"role": "system", "content": note})
    return ask_llm(messages)


def apply(request: ChatRequest, turn: ModelTurn) -> ChatResponse:
    """The fields after the turn: known updates merged in; a new document starts empty."""
    document_id = request.document_id if turn.document_id == NO_DOCUMENT else turn.document_id
    if document_id is None:
        return ChatResponse(reply=turn.reply, document_id=None, fields={})
    fields = request.fields if document_id == request.document_id else {}
    names = {field.name for field in DOCUMENTS[document_id].all_fields()}
    updates = {update.name: update.value for update in turn.updates if update.name in names}
    return ChatResponse(reply=turn.reply, document_id=document_id, fields={**fields, **updates})


def chat(request: ChatRequest) -> ChatResponse:
    """Answers the user's latest message and returns the chosen document and its fields."""
    turn = ask(request)
    response = apply(request, turn)
    if response.document_id != request.document_id:
        # The model only sees a document's fields once it is chosen: ask again with them,
        # so details the user already gave are filled in. Updates from both asks are kept.
        request = request.model_copy(
            update={"document_id": response.document_id, "fields": response.fields}
        )
        note = CHOSEN.format(name=DOCUMENTS[response.document_id].name)
        response = apply(request, ask(request, note))
    return response
