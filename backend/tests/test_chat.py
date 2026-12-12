import os

import pytest

from prelegal_backend import chat

EMPTY_PARTY = {"name": "", "title": "", "company": "", "noticeAddress": ""}
FIELDS = {
    "purpose": "Evaluating a business relationship.",
    "effectiveDate": "2026-12-12",
    "mndaTermType": "fixed",
    "mndaTermYears": "1",
    "confidentialityType": "fixed",
    "confidentialityYears": "1",
    "governingLaw": "",
    "jurisdiction": "",
    "modifications": "",
    "parties": [EMPTY_PARTY, EMPTY_PARTY],
}


def request_body(message: str) -> dict:
    return {
        "messages": [
            {"role": "assistant", "content": "Who are the two parties?"},
            {"role": "user", "content": message},
        ],
        "fields": FIELDS,
        "today": "2026-12-12",
    }


def test_chat_returns_reply_and_fields(client, monkeypatch):
    sent = []

    def fake_llm(messages):
        sent.extend(messages)
        fields = {**FIELDS, "governingLaw": "Delaware"}
        return chat.ChatTurn.model_validate({"reply": "Got it.", "fields": fields})

    monkeypatch.setattr(chat, "ask_llm", fake_llm)
    response = client.post("/api/chat", json=request_body("Delaware law."))

    assert response.status_code == 200
    assert response.json() == {"reply": "Got it.", "fields": {**FIELDS, "governingLaw": "Delaware"}}
    assert sent[0]["role"] == "system"
    assert sent[1:] == request_body("Delaware law.")["messages"]


def test_system_prompt_includes_today_and_fields():
    request = chat.ChatRequest.model_validate(request_body("Hi"))
    prompt = chat.system_prompt(request)
    assert "Today is 2026-12-12" in prompt
    assert '"mndaTermYears": "1"' in prompt


def test_chat_rejects_wrong_number_of_parties(client):
    body = request_body("Hi")
    body["fields"] = {**FIELDS, "parties": [EMPTY_PARTY]}
    assert client.post("/api/chat", json=body).status_code == 422


@pytest.mark.skipif(not os.environ.get("OPENROUTER_API_KEY"), reason="needs OPENROUTER_API_KEY")
def test_live_model_fills_fields(client):
    message = "The parties are Acme Inc and Globex Ltd, governed by Delaware law."
    response = client.post("/api/chat", json=request_body(message))

    assert response.status_code == 200
    fields = response.json()["fields"]
    assert fields["governingLaw"] == "Delaware"
    assert [p["company"] for p in fields["parties"]] == ["Acme Inc", "Globex Ltd"]
