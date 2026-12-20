from pathlib import Path
from threading import RLock
from typing import Protocol

import faiss
import numpy as np

from ..config import DATA
from ..schemas import Chunk, Document


class VectorStore(Protocol):
    def add(self, rows: list[Chunk], vectors: np.ndarray) -> None: ...
    def delete(self, doc_id: str) -> bool: ...
    def documents(self) -> list[Document]: ...
    def search(self, vector: np.ndarray, k: int) -> tuple[list[Chunk], list[int]]: ...


class LocalStore:
    def __init__(self, folder: Path):
        folder.mkdir(parents=True, exist_ok=True)
        self.path = folder / "index.npz"
        self.lock = RLock()
        self.rows: list[Chunk] = []
        self.index = faiss.IndexFlatIP(384)
        if self.path.exists():
            with np.load(self.path, allow_pickle=False) as data:
                self.rows = [Chunk.model_validate_json(s) for s in data["rows"]]
                self.index = faiss.deserialize_index(data["index"])

    def _save(self, rows: list[Chunk], index: faiss.Index) -> None:
        temp = self.path.with_suffix(".tmp.npz")
        np.savez(
            temp,
            rows=[r.model_dump_json() for r in rows],
            index=faiss.serialize_index(index),
        )
        temp.replace(self.path)
        self.rows, self.index = rows, index

    def add(self, rows: list[Chunk], vectors: np.ndarray) -> None:
        with self.lock:
            if any(r.source.casefold() == rows[0].source.casefold() for r in self.rows):
                raise ValueError("Delete the existing file or choose a different name.")
            index = faiss.clone_index(self.index)
            index.add(vectors)
            self._save(self.rows + rows, index)

    def delete(self, doc_id: str) -> bool:
        with self.lock:
            ids = [i for i, r in enumerate(self.rows) if r.doc_id == doc_id]
            if not ids:
                return False
            index = faiss.clone_index(self.index)
            index.remove_ids(np.asarray(ids, dtype="int64"))
            self._save([r for r in self.rows if r.doc_id != doc_id], index)
            return True

    def documents(self) -> list[Document]:
        docs: dict[str, Document] = {}
        for r in self.rows:
            if r.doc_id not in docs:
                docs[r.doc_id] = Document(doc_id=r.doc_id, filename=r.source, chunks=0)
            docs[r.doc_id].chunks += 1
        return list(docs.values())

    def search(self, vector: np.ndarray, k: int) -> tuple[list[Chunk], list[int]]:
        with self.lock:
            ids = self.index.search(vector, k)[1][0]
            return self.rows, [int(i) for i in ids if i >= 0]


store: VectorStore = LocalStore(DATA)
