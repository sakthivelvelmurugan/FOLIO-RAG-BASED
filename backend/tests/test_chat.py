from app.main import app
from app.routers import chat
from app.services.ingest import parse
from fastapi.testclient import TestClient


class Mock:
    async def stream(self, system, prompt):
        yield "Blue "
        yield "jay [birds.txt p.1]"


class Broken:
    async def stream(self, system, prompt):
        yield "partial"
        raise RuntimeError()


def test_chat(monkeypatch):
    client = TestClient(app)
    monkeypatch.setattr(chat.llm, "clients", lambda first: [])
    assert client.post("/api/chat", json={"question": "bird?"}).status_code == 503
    monkeypatch.setattr(chat.llm, "clients", lambda first: [Broken(), Mock()])
    monkeypatch.setattr(chat, "retrieve", lambda q, k: parse("birds.txt", b"Blue jay"))
    result = client.post("/api/chat", json={"question": "bird?"}).text
    assert "event: reset" in result and "event: sources" in result
    assert result.count("event: token") == 3 and "event: done" in result


def test_local_followup():
    from app.schemas import Chat

    body = Chat(
        question="When does it open?",
        history=[{"role": "user", "content": "Describe Juniper Observatory"}],
    )
    assert "Juniper Observatory" in chat.search_question(body)
    assert "When does it open?" in chat.answer_prompt(body, "Friday")
    body.question = "How many books can I borrow?"
    assert chat.search_question(body) == body.question
