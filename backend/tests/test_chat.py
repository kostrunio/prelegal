import os

import pytest

from prelegal_backend import chat


@pytest.fixture(autouse=True)
def _signed_in(signed_in):
    """Every chat request here is made by a signed-in user."""


def test_chat_requires_sign_in(client):
    client.post("/api/auth/signout")
    assert client.post("/api/chat", json=request_body("Hi")).status_code == 401


def request_body(message: str, document_id: str | None = None, fields: dict | None = None) -> dict:
    return {
        "messages": [
            {"role": "assistant", "content": "What agreement do you need?"},
            {"role": "user", "content": message},
        ],
        "documentId": document_id,
        "fields": fields or {},
        "today": "2026-12-12",
    }


def turn(document_id: str, **updates: str) -> chat.ModelTurn:
    return chat.ModelTurn(
        reply="Got it.",
        document_id=document_id,
        updates=[chat.FieldUpdate(name=name, value=value) for name, value in updates.items()],
    )


def fake_llm(monkeypatch, *turns: chat.ModelTurn) -> list[list[dict]]:
    """Replaces the model with one that returns `turns` in order; returns the messages it was sent."""
    sent = []
    remaining = list(turns)

    def ask_llm(messages):
        sent.append(messages)
        return remaining.pop(0)

    monkeypatch.setattr(chat, "ask_llm", ask_llm)
    return sent


def test_merges_only_known_updates(client, monkeypatch):
    fields = {"Customer": "Acme Inc", "Governing Law": "Delaware"}
    update = turn("csa", **{"Governing Law": "New York", "Pilot Period": "90 days"})
    sent = fake_llm(monkeypatch, update)

    response = client.post("/api/chat", json=request_body("New York law.", "csa", fields))

    assert response.status_code == 200
    assert response.json() == {
        "reply": "Got it.",
        "documentId": "csa",
        "fields": {"Customer": "Acme Inc", "Governing Law": "New York"},
    }
    assert sent[0][0]["role"] == "system"
    assert sent[0][1:] == request_body("x")["messages"][:1] + [{"role": "user", "content": "New York law."}]


def test_keeps_the_document_when_the_model_says_none(client, monkeypatch):
    fake_llm(monkeypatch, turn("none"))
    body = request_body("I need an employment contract too.", "csa", {"Customer": "Acme Inc"})

    response = client.post("/api/chat", json=body).json()

    assert response["documentId"] == "csa"
    assert response["fields"] == {"Customer": "Acme Inc"}


def test_no_document_yet_returns_no_fields(client, monkeypatch):
    fake_llm(monkeypatch, turn("none", Customer="Acme Inc"))
    response = client.post("/api/chat", json=request_body("I need an employment contract.")).json()
    assert response["documentId"] is None
    assert response["fields"] == {}


def test_choosing_a_document_asks_again_with_its_fields(client, monkeypatch):
    sent = fake_llm(monkeypatch, turn("csa"), turn("csa", Customer="Acme Inc"))

    response = client.post("/api/chat", json=request_body("A SaaS contract with Acme Inc.")).json()

    assert response["documentId"] == "csa"
    assert response["fields"] == {"Customer": "Acme Inc"}
    assert "No document is chosen yet" in sent[0][0]["content"]
    assert "Cloud Service Agreement" in sent[1][0]["content"]
    assert "- Subscription Period:" in sent[1][0]["content"]
    assert sent[1][-1]["role"] == "system"
    assert "just chosen the Cloud Service Agreement" in sent[1][-1]["content"]


def test_choosing_a_document_keeps_updates_from_both_asks(client, monkeypatch):
    sent = fake_llm(monkeypatch, turn("csa", Customer="Acme Inc"), turn("csa", Provider="Globex"))

    response = client.post("/api/chat", json=request_body("A SaaS contract, Acme buys from Globex.")).json()

    assert response["fields"] == {"Customer": "Acme Inc", "Provider": "Globex"}
    assert '"Customer": "Acme Inc"' in sent[1][0]["content"]


def test_switching_documents_starts_empty(client, monkeypatch):
    fake_llm(monkeypatch, turn("pilot"), turn("pilot", Customer="Acme Inc"))
    body = request_body("Make it a pilot instead.", "csa", {"Subscription Period": "12 months"})

    response = client.post("/api/chat", json=body).json()

    assert response["documentId"] == "pilot"
    assert response["fields"] == {"Customer": "Acme Inc"}


def test_system_prompt_lists_documents_fields_and_values():
    request = chat.ChatRequest.model_validate(request_body("Hi", "mutual-nda", {"Purpose": "Hiring"}))
    prompt = chat.system_prompt(request)
    assert '- "baa": Business Associate Agreement.' in prompt
    assert "- Effective Date: When the MNDA starts. Use YYYY-MM-DD; today is 2026-12-12." in prompt
    assert "- Party 1 Signatory Name:" in prompt
    assert "- Party 2: Company name of the Party 2: the other party sharing confidential information." in prompt
    assert '"Purpose": "Hiring"' in prompt
    assert "Still blank: Party 1, Party 1 Signatory Name," in prompt
    assert "Purpose," not in prompt.split("Still blank:")[1]


def test_system_prompt_says_when_nothing_is_blank():
    fields = {field.name: "x" for field in chat.DOCUMENTS["ai-addendum"].all_fields()}
    request = chat.ChatRequest.model_validate(request_body("Ok.", "ai-addendum", fields))
    assert "Still blank: none, the agreement is complete" in chat.system_prompt(request)


def test_rejects_unknown_document(client):
    assert client.post("/api/chat", json=request_body("Hi", "employment")).status_code == 422


@pytest.mark.skipif(not os.environ.get("OPENROUTER_API_KEY"), reason="needs OPENROUTER_API_KEY")
def test_live_model_picks_document_and_fills_fields(client):
    message = "I need an NDA between Acme Inc and Globex Ltd, governed by Delaware law."
    response = client.post("/api/chat", json=request_body(message))

    assert response.status_code == 200
    body = response.json()
    assert body["documentId"] == "mutual-nda"
    assert body["fields"]["Governing Law"] == "Delaware"
    assert {body["fields"]["Party 1"], body["fields"]["Party 2"]} == {"Acme Inc", "Globex Ltd"}
