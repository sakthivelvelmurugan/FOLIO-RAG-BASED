import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "backend"))
from app.services.embeddings import embed
from app.services.ingest import parse
from app.services.retrieval import retrieve
from app.services.vectorstore import LocalStore


def run() -> None:
    with TemporaryDirectory(dir=root / "data") as folder:
        db = LocalStore(Path(folder))
        for file in sorted((root / "samples").glob("*")):
            rows = parse(file.name, file.read_bytes())
            db.add(rows, embed([r.text for r in rows]))
        questions = json.loads((root / "eval/questions.json").read_text())
        ranks = []
        for q, expected in questions:
            results = retrieve(q, 3, db)
            rank = next(
                (i for i, r in enumerate(results, 1) if r.source == expected), 0
            )
            print(rank or "miss", q)
            ranks.append(rank)
        print("k   Hit@k   MRR@k")
        for k in [1, 3]:
            hits = [r for r in ranks if 0 < r <= k]
            print(
                f"{k}   {len(hits) / len(ranks):.3f}   {sum(1 / r for r in hits) / len(ranks):.3f}"
            )


if __name__ == "__main__":
    run()
