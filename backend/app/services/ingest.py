import re
from io import BytesIO
from uuid import uuid4

from pypdf import PdfReader

from ..schemas import Chunk
from .chunking import split


def parse(filename: str, data: bytes) -> list[Chunk]:
    name = re.sub(r"[^\w .-]", "_", re.split(r"[\\/]", filename)[-1]).strip(". ")[-120:]
    ext = name.lower().split(".")[-1]
    if "." not in name or ext not in ("pdf", "md", "txt"):
        raise ValueError("Choose a PDF, TXT or MD file.")
    doc_id = uuid4().hex
    try:
        if ext == "pdf":
            if not data.startswith(b"%PDF-"):
                raise ValueError
            pages = (p.extract_text() for p in PdfReader(BytesIO(data)).pages)
        else:
            if b"\0" in data or data.startswith(b"%PDF-"):
                raise ValueError
            pages = [data.decode("utf-8-sig")]
        rows = [
            Chunk(doc_id=doc_id, source=name, page=i, text=t)
            for i, page in enumerate(pages, 1)
            for t in split(page)
        ]
    except Exception as exc:
        raise ValueError("Use an unlocked PDF or UTF-8 text.") from exc
    if not rows:
        raise ValueError("No text found. Scanned PDFs require OCR first.")
    return rows
