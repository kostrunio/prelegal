from conftest import sign_up

DRAFT = {
    "documentId": "csa",
    "fields": {"Customer": "Acme Inc."},
    "messages": [{"role": "user", "content": "A CSA for Acme."}],
}


def test_requires_sign_in(client):
    assert client.get("/api/documents").status_code == 401
    assert client.post("/api/documents", json=DRAFT).status_code == 401


def test_saves_and_reopens_a_document(signed_in):
    saved = signed_in.post("/api/documents", json=DRAFT)
    assert saved.status_code == 201
    id = saved.json()["id"]

    document = signed_in.get(f"/api/documents/{id}").json()
    assert {k: document[k] for k in DRAFT} == DRAFT
    assert document["updatedAt"]


def test_updates_a_document(signed_in):
    id = signed_in.post("/api/documents", json=DRAFT).json()["id"]
    changed = {**DRAFT, "fields": {"Customer": "Globex"}}

    assert signed_in.put(f"/api/documents/{id}", json=changed).status_code == 200
    assert signed_in.get(f"/api/documents/{id}").json()["fields"] == {"Customer": "Globex"}


def test_lists_newest_first_without_the_chat(signed_in):
    first = signed_in.post("/api/documents", json=DRAFT).json()["id"]
    second = signed_in.post("/api/documents", json={**DRAFT, "documentId": "pilot"}).json()["id"]

    listed = signed_in.get("/api/documents").json()
    assert [d["id"] for d in listed] == [second, first]
    assert "messages" not in listed[0]


def test_users_only_see_their_own_documents(signed_in):
    id = signed_in.post("/api/documents", json=DRAFT).json()["id"]
    signed_in.post("/api/auth/signout")
    sign_up(signed_in, "bob@example.com")

    assert signed_in.get("/api/documents").json() == []
    assert signed_in.get(f"/api/documents/{id}").status_code == 404
    assert signed_in.put(f"/api/documents/{id}", json=DRAFT).status_code == 404


def test_rejects_unknown_document_types(signed_in):
    assert signed_in.post("/api/documents", json={**DRAFT, "documentId": "lease"}).status_code == 422
