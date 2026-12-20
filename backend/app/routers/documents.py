from fastapi import APIRouter, HTTPException, Request, UploadFile

from ..config import LIMIT, limiter
from ..schemas import Document
from ..services.embeddings import embed
from ..services.ingest import parse
from ..services.vectorstore import store

router = APIRouter(prefix="/api/documents")


@router.get("")
@limiter.limit("60/minute")
def documents(request: Request) -> list[Document]:
    return store.documents()


@router.post("")
@limiter.limit("10/minute")
def upload(request: Request, file: UploadFile) -> Document:
    data = file.file.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise HTTPException(413, "Maximum file size is 20 MB.")
    try:
        rows = parse(file.filename or "", data)
        store.add(rows, embed([r.text for r in rows]))
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    return Document(doc_id=rows[0].doc_id, filename=rows[0].source, chunks=len(rows))


@router.delete("/{doc_id}")
@limiter.limit("30/minute")
def delete(request: Request, doc_id: str) -> dict[str, bool]:
    if not store.delete(doc_id):
        raise HTTPException(404, "Document not found.")
    return {"deleted": True}
