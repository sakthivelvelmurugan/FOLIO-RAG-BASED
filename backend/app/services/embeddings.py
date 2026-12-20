from functools import lru_cache
from typing import TYPE_CHECKING

import numpy as np

if TYPE_CHECKING:
    from fastembed import TextEmbedding
from ..config import DATA


@lru_cache
def model() -> "TextEmbedding":
    from fastembed import TextEmbedding

    return TextEmbedding(
        "BAAI/bge-small-en-v1.5",
        cache_dir=str(DATA / "models"),
        providers=["CPUExecutionProvider"],
        threads=4,
    )


def embed(texts: list[str], query: bool = False) -> np.ndarray:
    encode = model().query_embed if query else model().passage_embed
    return np.asarray(list(encode(texts)), dtype="float32")
