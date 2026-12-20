"""Loopback-only manual smoke fixture. Keep embeddings real, mock generation."""

import asyncio
from collections.abc import AsyncIterator

import uvicorn
from app.main import app
from app.services import llm


class Fixture:
    async def stream(self, system: str, prompt: str) -> AsyncIterator[str]:
        assert "Fridays at 8 PM" in prompt
        for token in ["Fridays ", "at 8 PM ", "[observatory.txt p.1]"]:
            yield token
            await asyncio.sleep(0.1)


llm.clients = lambda first: [Fixture()]
if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=18760)
