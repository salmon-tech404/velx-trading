"""Admin Knowledge Base RAG API Routes.

Endpoints for managing documents, generating Gemini embeddings,
and searching pgvector in Supabase PostgreSQL.
"""

from __future__ import annotations

import logging
import os
import uuid
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field

from src.auth.dependencies import require_admin
from src.services.embedding_service import embedding_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/admin/knowledge",
    tags=["Admin Knowledge Base RAG"],
    dependencies=[Depends(require_admin)],
)

ALLOWED_EXTENSIONS = {".pdf", ".epub", ".docx", ".txt", ".md"}
MAX_FILE_SIZE = 25 * 1024 * 1024  # 25MB


class KnowledgeSearchRequest(BaseModel):
    query: str = Field(..., description="Semantic search query")
    top_k: int = Field(4, ge=1, le=20, description="Number of results to return")
    min_similarity: float = Field(0.2, ge=0.0, le=1.0, description="Minimum cosine similarity threshold")


@router.get("/documents", summary="List all knowledge base documents")
async def list_knowledge_documents() -> Dict[str, Any]:
    """Retrieve all uploaded documents and their processing status."""
    try:
        docs = embedding_service.list_documents()
        return {"success": True, "documents": docs, "total": len(docs)}
    except Exception as exc:
        logger.error("Failed to list knowledge documents: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Không thể lấy danh sách tài liệu: {str(exc)}",
        )


@router.post("/upload", summary="Upload and embed document (PDF, EPUB, DOCX, TXT)")
async def upload_and_embed_document(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
) -> Dict[str, Any]:
    """Upload a document file, extract text, chunk, and embed with Gemini into pgvector."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="Tên tập tin không hợp lệ.")

    filename = file.filename
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Định dạng tập tin không được hỗ trợ ({ext}). Hệ thống chỉ hỗ trợ PDF, EPUB, DOCX, TXT, MD.",
        )

    try:
        file_bytes = await file.read()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Không thể đọc nội dung file: {exc}")

    if not file_bytes or len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Tập tin tải lên rỗng (0 bytes).")

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"Dung lượng tập tin ({round(len(file_bytes) / (1024 * 1024), 2)}MB) vượt quá giới hạn 25MB.",
        )

    doc_id = f"doc_{uuid.uuid4().hex[:12]}"
    doc_title = (title or "").strip() or os.path.splitext(filename)[0]

    try:
        result = await embedding_service.process_and_store_document(
            document_id=doc_id,
            title=doc_title,
            filename=filename,
            file_bytes=file_bytes,
        )
        if not result.get("success"):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=result.get("error", "Xử lý tài liệu thất bại."),
            )
        return {"success": True, "data": result}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Error embedding document %s: %s", filename, exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi phân tích hoặc nhúng vector tài liệu: {str(exc)}",
        )


@router.delete("/documents/{document_id}", summary="Delete document and its vectors")
async def delete_knowledge_document(document_id: str) -> Dict[str, Any]:
    """Permanently remove a document and its associated chunks and vector embeddings."""
    try:
        embedding_service.delete_document(document_id)
        return {
            "success": True,
            "document_id": document_id,
            "message": "Đã xoá tài liệu và các vector thành công.",
        }
    except Exception as exc:
        logger.error("Failed to delete document %s: %s", document_id, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Không thể xoá tài liệu: {str(exc)}",
        )


@router.post("/search", summary="Test vector similarity search on knowledge base")
async def search_knowledge(req: KnowledgeSearchRequest) -> Dict[str, Any]:
    """Execute vector cosine similarity search against embedded documents."""
    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Câu truy vấn tìm kiếm không được để trống.")

    try:
        chunks = await embedding_service.search_similar_chunks(
            query=req.query.strip(),
            top_k=req.top_k,
            min_similarity=req.min_similarity,
        )
        return {
            "success": True,
            "query": req.query,
            "count": len(chunks),
            "results": chunks,
        }
    except Exception as exc:
        logger.error("Knowledge vector search failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi tìm kiếm tương đồng vector: {str(exc)}",
        )
