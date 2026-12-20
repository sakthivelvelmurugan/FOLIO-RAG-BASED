import numpy as np
import pytest
from app.services.ingest import parse
from app.services.vectorstore import LocalStore


def test_index(tmp_path):
    rows = parse("../a?.md", b"x" * 900)
    assert rows[0].source == "a_.md"
    assert [len(r.text) for r in rows] == [800, 250]
    LocalStore(tmp_path).add(rows, np.eye(2, 384, dtype="float32"))
    db = LocalStore(tmp_path)
    assert db.search(np.eye(1, 384, dtype="float32"), 1)[1] == [0]
    assert db.delete(rows[0].doc_id)
    assert not LocalStore(tmp_path).documents()


@pytest.mark.parametrize("name", ["a.exe", "a.pdf", "a.txt"])
def test_invalid(name):
    with pytest.raises(ValueError):
        parse(name, b"")
