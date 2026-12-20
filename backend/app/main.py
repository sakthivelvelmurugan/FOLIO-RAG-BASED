from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from starlette.concurrency import run_in_threadpool

from .config import ORIGINS, limiter
from .routers import chat, documents
from .services.embeddings import embed
from .services.vectorstore import store


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    if store.documents():
        await run_in_threadpool(embed, ["warmup"], query=True)
    yield


app = FastAPI(title="Folio", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type", "X-Provider-Key"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(documents.router)

app.include_router(chat.router)
