import json
import re

import pytest

from prelegal_backend.documents import DOCUMENTS, TEMPLATES_DIR

CATALOG = json.loads((TEMPLATES_DIR.parent / "catalog.json").read_text())
TERM_TAG = re.compile(r'<span class="[a-z]+_link"[^>]*>(.+?)</span>')


def referenced_terms(document) -> set[str]:
    """The cover page terms the standard terms refer to, e.g. "Customer" or "Governing Law"."""
    return set(TERM_TAG.findall((TEMPLATES_DIR / document.terms).read_text()))


def test_every_catalog_template_is_a_document():
    covered = {document.terms for document in DOCUMENTS.values()} | {"Mutual-NDA-coverpage.md"}
    assert {template["filename"] for template in CATALOG["templates"]} == covered


def covers(term: str, names: set[str]) -> bool:
    """Whether a referenced term, e.g. "Customer's", "Subscription Periods" or "Deliverable", has a field."""
    term = term.replace("’", "'").removesuffix("'s")
    if {term, term.removesuffix("s"), f"{term}s"} & names:
        return True
    # "Notice Address" is covered by each party's notice address field.
    return any(name.endswith(f" {term}") for name in names)


@pytest.mark.parametrize("document", DOCUMENTS.values(), ids=DOCUMENTS.keys())
def test_every_referenced_term_has_a_field(document):
    names = {field.name for field in document.all_fields()}
    missing = {term for term in referenced_terms(document) if not covers(term, names)}
    assert missing == set()


@pytest.mark.parametrize("document", DOCUMENTS.values(), ids=DOCUMENTS.keys())
def test_field_names_are_unique(document):
    names = [field.name for field in document.all_fields()]
    assert len(names) == len(set(names))


def test_party_fields_come_first():
    names = [field.name for field in DOCUMENTS["csa"].all_fields()]
    assert names[:5] == [
        "Customer",
        "Customer Signatory Name",
        "Customer Signatory Title",
        "Customer Notice Address",
        "Provider",
    ]
