import asyncio
import ipaddress
import re
import socket

import httpx
from fastapi import HTTPException, Request

from ..schemas import Connection
from .llm import Provider

BASES = {
    "openai": "https://api.openai.com/v1",
    "groq": "https://api.groq.com/openai/v1",
    "gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
    "anthropic": "https://api.anthropic.com/v1",
    "deepseek": "https://api.deepseek.com",
    "openrouter": "https://openrouter.ai/api/v1",
    "mistral": "https://api.mistral.ai/v1",
    "ollama": "http://127.0.0.1:11434/v1",
}


async def endpoint(value: str) -> tuple[str, str]:
    try:
        url = httpx.URL(value.rstrip("/"))
        if (
            url.scheme != "https"
            or url.port is not None
            or url.userinfo
            or url.query
            or url.fragment
            or not re.fullmatch(r"[a-zA-Z0-9.-]+", url.host)
            or not re.fullmatch(r"/[a-zA-Z0-9._/-]*", url.path)
        ):
            raise ValueError
        records = await asyncio.wait_for(
            asyncio.get_running_loop().getaddrinfo(
                url.host, 443, type=socket.SOCK_STREAM
            ),
            5,
        )
        addresses = [ipaddress.ip_address(r[4][0]) for r in records]
        if not addresses or any(
            not a.is_global
            or a.is_multicast
            or a.is_reserved
            or a in [ipaddress.ip_address("168.63.129.16")]
            for a in addresses
        ):
            raise ValueError
        # Pin the validated address and preserve the TLS hostname.
        return str(url.copy_with(host=str(addresses[0]))).rstrip("/"), url.host
    except (ValueError, OSError, httpx.InvalidURL) as exc:
        raise HTTPException(
            400,
            "Use a public HTTPS API base URL on port 443 without credentials, query or fragment.",
        ) from exc


async def resolve(request: Request, c: Connection) -> Provider:
    key = request.headers.get("x-provider-key", "").strip()
    if c.provider == "ollama":
        if (
            not request.client
            or request.client.host not in ("127.0.0.1", "::1")
            or request.headers.get("origin", "")
            not in ("http://localhost:5173", "http://127.0.0.1:5173")
        ):
            raise HTTPException(403, "Ollama requires the local app on port 5173.")
        key = ""
    elif not key and c.provider != "custom":
        raise HTTPException(400, "Enter your provider API key.")
    if len(key) > 4096 or not key.isascii():
        raise HTTPException(400, "Invalid API key.")
    host = ""
    if c.provider == "custom":
        url, host = await endpoint(c.url)
    else:
        url = BASES[c.provider]
    return Provider(url, c.model, key, host, c.provider == "anthropic")
