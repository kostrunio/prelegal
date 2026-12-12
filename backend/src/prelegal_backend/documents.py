"""The supported legal documents, loaded from templates/documents.json."""

import os
import re
from pathlib import Path

from pydantic import BaseModel, TypeAdapter

ROOT = Path(__file__).resolve().parents[3]
TEMPLATES_DIR = Path(os.environ.get("TEMPLATES_DIR", ROOT / "templates"))

TERM_TAG = re.compile(r'<span class="[a-z]+_link"[^>]*>(.+?)</span>')


class Field(BaseModel):
    name: str
    description: str
    date: bool = False


class Party(BaseModel):
    role: str
    description: str


class Document(BaseModel):
    """A supported document: its standard terms, the two party roles and the key terms to fill in."""

    id: str
    name: str
    description: str
    terms: str
    parties: tuple[Party, Party]
    fields: list[Field]

    def all_fields(self) -> list[Field]:
        """The party fields (company, signatory and notice address per role), then the key terms."""
        return [field for party in self.parties for field in party_fields(party)] + self.fields

    def referenced_terms(self) -> set[str]:
        """The cover page terms the standard terms refer to, e.g. "Customer" or "Governing Law"."""
        text = (TEMPLATES_DIR / self.terms).read_text()
        return set(TERM_TAG.findall(text))


def party_fields(party: Party) -> list[Field]:
    """The fields for one party, e.g. "Customer" (its company name) and "Customer Signatory Name"."""
    role = party.role
    return [
        Field(name=role, description=f"Company name of the {role}: {party.description}."),
        Field(name=f"{role} Signatory Name", description=f"Full name of the person signing for the {role}."),
        Field(name=f"{role} Signatory Title", description=f"Job title of the person signing for the {role}."),
        Field(name=f"{role} Notice Address", description=f"Email or postal address for notices to the {role}."),
    ]


def load_documents() -> dict[str, Document]:
    """The supported documents by id, in catalog order."""
    raw = (TEMPLATES_DIR / "documents.json").read_text()
    documents = TypeAdapter(list[Document]).validate_json(raw)
    return {document.id: document for document in documents}


DOCUMENTS = load_documents()
