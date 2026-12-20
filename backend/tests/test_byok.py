import httpx
import pytest
from app.main import app
from app.routers import chat
from app.services.ingest import parse
from fastapi.testclient import TestClient

client = TestClient(app)


@pytest.mark.parametrize("name", ["anthropic", "openai", "custom"])
def test_byok(name, monkeypatch):
    seen = []

    def respond(req):
        seen.append(req)
        assert b"fixture-key" not in req.content
        if name == "custom":
            assert req.url.host == "1.1.1.1"
        if req.method == "GET":
            return httpx.Response(200, json={"data": [{"id": "sample"}]})
        if name == "anthropic":
            assert req.headers["x-api-key"] == "fixture-key"
            return httpx.Response(
                200,
                text='data: {"delta":{"text":"hello"}}\n\ndata: {"type":"message_stop"}\n\n',
            )
        assert req.headers["authorization"] == "Bearer fixture-key"
        return httpx.Response(
            200,
            text='data: {"choices":[{"delta":{"content":"hello"}}]}\n\ndata: [DONE]\n\n',
        )

    real = httpx.AsyncClient
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kw: real(transport=httpx.MockTransport(respond), **kw),
    )
    monkeypatch.setattr(chat, "retrieve", lambda q, k: parse("sample.txt", b"hello"))
    config = {"provider": name, "model": "sample", "url": "https://1.1.1.1/v1"}
    headers = {"X-Provider-Key": "fixture-key"}
    assert client.post(
        "/api/providers/models", json=config, headers=headers
    ).json() == {"models": ["sample"]}
    assert client.post("/api/providers/test", json=config, headers=headers).json() == {
        "ok": True
    }
    result = client.post(
        "/api/chat",
        json={
            "question": "what?",
            "history": [{"role": "user", "content": "hello"}],
            "connection": config,
        },
        headers=headers,
    )
    assert "hello" in result.text and len(seen) == 3
    assert "fixture-key" not in result.text


def test_reject():
    for config in [
        {"provider": "custom", "url": "https://127.0.0.1/v1"},
        {"provider": "openai"},
        {"provider": "custom", "url": "http://example.com"},
    ]:
        assert client.post("/api/providers/models", json=config).status_code == 400
