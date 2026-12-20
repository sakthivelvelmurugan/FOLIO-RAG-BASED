import numpy as np
from app.services import retrieval
from app.services.ingest import parse
from app.services.vectorstore import LocalStore


def test_search(tmp_path, monkeypatch):
    assert retrieval.fuse([0, 1], [2, 1])[0] == 1
    db = LocalStore(tmp_path)
    for i, s in enumerate(["red fox", "blue jay", "blue jay", "white owl"]):
        db.add(parse(f"{i}.txt", s.encode()), np.eye(1, 384, i, dtype="float32"))
    monkeypatch.setattr(
        retrieval, "embed", lambda *a, **kw: np.eye(1, 384, 1, dtype="float32")
    )
    rows = retrieval.retrieve("jay", 4, db)
    assert rows[0].text == "blue jay" and len(rows) == 3
    monkeypatch.setenv("CONTEXT_TOKENS", "2")
    assert not retrieval.retrieve("jay", 1, db)
