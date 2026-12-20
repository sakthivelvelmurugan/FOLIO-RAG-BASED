import os
import re
from collections import defaultdict

from rank_bm25 import BM25Okapi

from ..schemas import Chunk
from .embeddings import embed
from .vectorstore import VectorStore, store


def words(text: str) -> list[str]:
    return re.findall(r"\w+", text.casefold())


def fuse(*lists: list[int]) -> list[int]:
    scores: dict[int, float] = defaultdict(float)
    for ids in lists:
        for rank, i in enumerate(ids, 1):
            scores[i] += 1 / (60 + rank)
    return sorted(scores, key=scores.get, reverse=True)


def retrieve(query: str, k: int, db: VectorStore = store) -> list[Chunk]:
    depth = max(20, k * 4)
    rows, semantic = db.search(embed([query], query=True), depth)
    if not rows:
        return []
    tokens = [words(r.text) or [""] for r in rows]
    terms = words(query)
    bm = BM25Okapi(tokens).get_scores(terms)
    matches = [i for i, t in enumerate(tokens) if set(terms).intersection(t)]
    ranked = fuse(semantic, sorted(matches, key=lambda i: bm[i], reverse=True)[:depth])
    if os.getenv("RERANK", "false").lower() == "true":
        # Boost query term coverage while preserving the fused rank signal.
        scores = {
            i: 1 / (rank + 1)
            + len(set(terms).intersection(tokens[i])) / max(1, len(set(terms)))
            for rank, i in enumerate(ranked)
        }
        ranked.sort(key=scores.get, reverse=True)
    result: list[Chunk] = []
    seen: list[set] = []
    budget = int(os.getenv("CONTEXT_TOKENS", "3000"))
    for i in ranked:
        t = tokens[i]
        shingles = set(zip(t, t[1:], t[2:])) or set(t)
        if any(len(s & shingles) >= 0.85 * len(s | shingles) for s in seen):
            continue
        row = rows[i]
        cost = len(f"[{row.source} p.{row.page}]\n{row.text}\n\n".encode())
        if cost <= budget:
            result.append(row)
            seen.append(shingles)
            budget -= cost
        if len(result) == k:
            break
    return result
