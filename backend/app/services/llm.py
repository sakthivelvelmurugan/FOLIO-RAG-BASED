import json
import os
from collections.abc import AsyncIterator
from typing import Protocol

import httpx

MISSING = "Choose a provider in Settings or set GROQ_API_KEY from console.groq.com/keys or GEMINI_API_KEY from aistudio.google.com/apikey in .env and restart the backend."


class LLMClient(Protocol):
    def stream(self, system: str, prompt: str) -> AsyncIterator[str]: ...


class Provider:
    def __init__(
        self, url: str, model: str, key: str, host: str = "", anthropic: bool = False
    ):
        self.url, self.model, self.key = url, model, key

        self.anthropic = anthropic
        self.headers = {"Authorization": "Bearer " + key} if key else {}
        if anthropic:
            self.headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
        self.extensions = {}
        if host:
            self.headers["Host"] = host
            self.extensions["sni_hostname"] = host

    async def models(self) -> list[str]:
        async with httpx.AsyncClient(timeout=12, trust_env=False) as client:
            res = await client.get(
                self.url + "/models", headers=self.headers, extensions=self.extensions
            )
            res.raise_for_status()
            return sorted(
                {
                    item["id"]
                    for item in res.json()["data"]
                    if isinstance(item.get("id"), str)
                }
            )

    async def stream(self, system: str, prompt: str) -> AsyncIterator[str]:
        payload = {
            "model": self.model,
            "stream": True,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
        }
        if self.anthropic:
            payload.update(
                system=system, max_tokens=2048, messages=payload["messages"][1:]
            )
        async with (
            httpx.AsyncClient(timeout=45, trust_env=False) as client,
            client.stream(
                "POST",
                self.url + ("/messages" if self.anthropic else "/chat/completions"),
                json=payload,
                headers=self.headers,
                extensions=self.extensions,
            ) as response,
        ):
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    return
                body = json.loads(data)
                if "error" in body:
                    raise RuntimeError
                if self.anthropic:
                    if body.get("type") == "message_stop":
                        return
                    if text := body.get("delta", {}).get("text"):
                        yield text
                    continue
                for choice in body.get("choices", []):
                    if text := choice.get("delta", {}).get("content"):
                        yield text
            raise RuntimeError("Stream interrupted")


def clients(first: str) -> list[LLMClient]:
    providers = [
        Provider(
            "https://api.groq.com/openai/v1",
            os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
            os.getenv("GROQ_API_KEY", ""),
        ),
        Provider(
            "https://generativelanguage.googleapis.com/v1beta/openai",
            os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite"),
            os.getenv("GEMINI_API_KEY", ""),
        ),
    ]
    if first == "gemini":
        providers.reverse()
    return [p for p in providers if p.key]


async def generate(
    pool: list[LLMClient], system: str, prompt: str
) -> AsyncIterator[str | None]:
    for client in pool:
        started = False
        try:
            async for token in client.stream(system, prompt):
                if not token:
                    continue
                started = True
                yield token
            if started:
                return
        except (httpx.HTTPError, RuntimeError, ValueError, TypeError, AttributeError):
            if started:
                yield None  # signal the UI to discard the incomplete answer
    raise RuntimeError("Generation failed. Check keys, model access and free quotas.")
