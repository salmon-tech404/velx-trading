"""Institutional Document Chunking, Gemini Vector Embedding, and Hybrid RAG Retrieval Engine."""

from __future__ import annotations

import asyncio
import json
import logging
import math
import os
import time
from typing import Any, Dict, List, Optional

import httpx
from src.db.connection import get_active_engine, get_db

logger = logging.getLogger(__name__)

EMBEDDING_MODEL = "gemini-embedding-001"
VECTOR_DIMENSION = 768


class EmbeddingService:
    """Singleton service for document chunking, Gemini vectorization, and pgvector search."""

    def __init__(self):
        self._api_key: Optional[str] = None

    def get_api_key(self) -> str:
        """Resolve Gemini Embedding API key with fallback precedence."""
        if self._api_key:
            return self._api_key

        key = (
            os.getenv("GEMINI_EMBEDDING_API_KEY", "").strip()
            or os.getenv("GEMINI_API_KEY", "").strip()
        )
        if not key:
            try:
                from src.services.key_manager import key_manager
                key = key_manager.get_key("GEMINI_EMBEDDING_API_KEY") or key_manager.get_key("GEMINI_API_KEY") or ""
            except Exception:
                pass
        return key

    # -------------------------------------------------------------------------
    # 1. Text Chunking
    # -------------------------------------------------------------------------
    def chunk_text(
        self,
        full_text: str,
        segments: Optional[List[Dict[str, Any]]] = None,
        chunk_size: int = 1000,
        chunk_overlap: int = 150,
    ) -> List[Dict[str, Any]]:
        """Split text into overlapping semantic chunks with metadata tracking."""
        if not full_text.strip():
            return []

        # If structural segments (pages/sections) are provided, chunk within each segment
        chunks: List[Dict[str, Any]] = []

        if segments and len(segments) > 1:
            chunk_idx = 0
            for seg in segments:
                page_num = seg.get("page", 1)
                section_title = seg.get("title", f"Trang {page_num}")
                seg_text = seg.get("text", "").strip()
                if not seg_text:
                    continue

                sub_chunks = self._recursive_split(seg_text, chunk_size, chunk_overlap)
                for sc in sub_chunks:
                    chunks.append({
                        "chunk_index": chunk_idx,
                        "content": sc,
                        "char_count": len(sc),
                        "metadata": {
                            "page": page_num,
                            "section": section_title,
                        },
                    })
                    chunk_idx += 1
            if chunks:
                return chunks

        # Fallback to splitting entire text
        raw_chunks = self._recursive_split(full_text, chunk_size, chunk_overlap)
        return [
            {
                "chunk_index": idx,
                "content": c,
                "char_count": len(c),
                "metadata": {"page": 1, "section": "Tài liệu"},
            }
            for idx, c in enumerate(raw_chunks)
        ]

    def _recursive_split(self, text: str, chunk_size: int, chunk_overlap: int) -> List[str]:
        """Split text recursively along natural sentence and paragraph boundaries."""
        text = text.strip()
        if len(text) <= chunk_size:
            return [text] if text else []

        separators = ["\n\n", "\n", ". ", "? ", "! ", "; ", ", ", " "]
        return self._split_text_with_separators(text, separators, chunk_size, chunk_overlap)

    def _split_text_with_separators(
        self, text: str, separators: List[str], chunk_size: int, chunk_overlap: int
    ) -> List[str]:
        if not text:
            return []
        if len(text) <= chunk_size:
            return [text]

        chosen_sep = ""
        next_separators: List[str] = []
        for i, s in enumerate(separators):
            if s in text:
                chosen_sep = s
                next_separators = separators[i + 1 :]
                break

        if not chosen_sep:
            step = max(1, chunk_size - chunk_overlap)
            return [text[i : i + chunk_size] for i in range(0, len(text), step)]

        splits = text.split(chosen_sep)
        final_chunks: List[str] = []
        current_pieces: List[str] = []
        current_len = 0

        for piece in splits:
            if not piece.strip():
                continue
            if len(piece) > chunk_size and next_separators:
                sub_pieces = self._split_text_with_separators(piece, next_separators, chunk_size, chunk_overlap)
            else:
                sub_pieces = [piece]

            for sp in sub_pieces:
                sp_len = len(sp) + (len(chosen_sep) if current_pieces else 0)
                if current_len + sp_len > chunk_size and current_pieces:
                    combined = chosen_sep.join(current_pieces).strip()
                    if combined:
                        final_chunks.append(combined)

                    overlap_len = 0
                    overlap_pieces: List[str] = []
                    for item in reversed(current_pieces):
                        if overlap_len + len(item) <= chunk_overlap:
                            overlap_pieces.insert(0, item)
                            overlap_len += len(item) + len(chosen_sep)
                        else:
                            break
                    current_pieces = overlap_pieces
                    current_len = sum(len(x) for x in current_pieces) + (len(chosen_sep) * max(0, len(current_pieces) - 1))

                current_pieces.append(sp)
                current_len += len(sp) + (len(chosen_sep) if len(current_pieces) > 1 else 0)

        if current_pieces:
            combined = chosen_sep.join(current_pieces).strip()
            if combined:
                final_chunks.append(combined)

        return final_chunks

    # -------------------------------------------------------------------------
    # 2. Gemini Vector Embedding Generation
    # -------------------------------------------------------------------------
    async def embed_query(self, text: str) -> List[float]:
        """Embed a single query string for semantic similarity search."""
        embs = await self.embed_texts([text])
        if not embs:
            raise RuntimeError("Failed to generate embedding for query.")
        return embs[0]

    async def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """Embed a list of text strings using Gemini Embedding API (768 dimensions)."""
        key = self.get_api_key()
        if not key:
            raise ValueError("Chưa cấu hình GEMINI_EMBEDDING_API_KEY trong .env hoặc Cài đặt.")

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{EMBEDDING_MODEL}:embedContent?key={key}"
        semaphore = asyncio.Semaphore(4)  # Limit concurrency to 4 requests
        results: List[Optional[List[float]]] = [None] * len(texts)

        async def _embed_single(idx: int, t: str) -> None:
            async with semaphore:
                payload = {
                    "content": {"parts": [{"text": t[:8000]}]},
                    "outputDimensionality": VECTOR_DIMENSION,
                }
                for attempt in range(3):
                    try:
                        async with httpx.AsyncClient(timeout=15.0) as client:
                            resp = await client.post(url, json=payload)
                            if resp.status_code == 200:
                                data = resp.json()
                                vals = data.get("embedding", {}).get("values", [])
                                if len(vals) == VECTOR_DIMENSION:
                                    results[idx] = vals
                                    return
                            elif resp.status_code == 429:
                                await asyncio.sleep(1.0 * (attempt + 1))
                                continue
                            else:
                                logger.error("Gemini embedding returned HTTP %d: %s", resp.status_code, resp.text)
                    except Exception as e:
                        logger.warning("Embedding error on attempt %d: %s", attempt + 1, e)
                        await asyncio.sleep(0.5 * (attempt + 1))

        tasks = [_embed_single(i, text) for i, text in enumerate(texts)]
        await asyncio.gather(*tasks)

        # Verify all embeddings succeeded
        for i, res in enumerate(results):
            if res is None:
                raise RuntimeError(f"Không thể tạo vector embedding cho đoạn văn số {i + 1}.")

        return [r for r in results if r is not None]

    # -------------------------------------------------------------------------
    # 3. Database Ingestion & Persistence
    # -------------------------------------------------------------------------
    async def process_and_store_document(
        self,
        document_id: str,
        title: str,
        filename: str,
        file_bytes: bytes,
    ) -> Dict[str, Any]:
        """Full pipeline: Parse document -> Chunk -> Vectorize -> Persist to DB."""
        from src.services.document_parser import DocumentParser

        now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        ext = os.path.splitext(filename)[1].lower().replace(".", "") or "txt"
        file_size = len(file_bytes)

        # 1. Insert initial document record with status 'processing'
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO kb_documents (id, title, filename, file_type, file_size, total_chunks, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, 0, 'processing', ?, ?)
                ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, updated_at = EXCLUDED.updated_at;
                """,
                (document_id, title, filename, ext, file_size, now_iso, now_iso),
            )
            conn.commit()

        try:
            # 2. Extract text
            full_text, segments = DocumentParser.extract_text(file_bytes, filename)
            if not full_text.strip():
                raise ValueError("Tài liệu không chứa nội dung văn bản có thể trích xuất.")

            # 3. Chunk text
            chunks = self.chunk_text(full_text, segments, chunk_size=1000, chunk_overlap=150)
            if not chunks:
                raise ValueError("Không thể phân đoạn tài liệu thành các khối kiến thức.")

            # 4. Generate Vector Embeddings via Gemini
            chunk_texts = [c["content"] for c in chunks]
            embeddings = await self.embed_texts(chunk_texts)

            # 5. Persist Chunks and Vectors in Database
            engine = get_active_engine()
            with get_db() as conn:
                for chunk, emb in zip(chunks, embeddings):
                    chunk_id = f"{document_id}:{chunk['chunk_index']}"
                    meta_json = json.dumps(chunk["metadata"], ensure_ascii=False)

                    # Insert chunk
                    conn.execute(
                        """
                        INSERT INTO kb_chunks (id, document_id, chunk_index, content, char_count, metadata, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content;
                        """,
                        (chunk_id, document_id, chunk["chunk_index"], chunk["content"], chunk["char_count"], meta_json, now_iso),
                    )

                    # Insert vector
                    if engine == "postgres":
                        # Form pgvector literal string: '[0.123, 0.456, ...]'
                        vec_literal = f"[{','.join(f'{x:.6f}' for x in emb)}]"
                        conn.execute(
                            """
                            INSERT INTO kb_vectors (chunk_id, document_id, embedding, created_at)
                            VALUES (?, ?, ?::vector, ?)
                            ON CONFLICT (chunk_id) DO UPDATE SET embedding = EXCLUDED.embedding;
                            """,
                            (chunk_id, document_id, vec_literal, now_iso),
                        )
                    else:
                        # SQLite stores as JSON string
                        conn.execute(
                            """
                            INSERT INTO kb_vectors (chunk_id, document_id, embedding, created_at)
                            VALUES (?, ?, ?, ?)
                            ON CONFLICT (chunk_id) DO UPDATE SET embedding = EXCLUDED.embedding;
                            """,
                            (chunk_id, document_id, json.dumps(emb), now_iso),
                        )

                # Update document status to 'ready'
                conn.execute(
                    """
                    UPDATE kb_documents
                    SET total_chunks = ?, status = 'ready', updated_at = ?
                    WHERE id = ?;
                    """,
                    (len(chunks), now_iso, document_id),
                )
                conn.commit()

            return {
                "success": True,
                "document_id": document_id,
                "title": title,
                "total_chunks": len(chunks),
                "status": "ready",
            }
        except Exception as exc:
            logger.error("Failed to process document %s: %s", filename, exc, exc_info=True)
            with get_db() as conn:
                conn.execute(
                    "UPDATE kb_documents SET status = 'failed', error_message = ?, updated_at = ? WHERE id = ?;",
                    (str(exc)[:500], now_iso, document_id),
                )
                conn.commit()
            return {
                "success": False,
                "document_id": document_id,
                "error": str(exc),
            }

    # -------------------------------------------------------------------------
    # 4. Semantic Similarity Search (Hybrid RAG Vector Search)
    # -------------------------------------------------------------------------
    async def search_similar_chunks(
        self,
        query: str,
        top_k: int = 4,
        min_similarity: float = 0.25,
    ) -> List[Dict[str, Any]]:
        """Search knowledge base chunks matching query vector."""
        clean_q = query.strip()
        if not clean_q:
            return []

        try:
            query_vector = await self.embed_query(clean_q)
        except Exception as e:
            logger.warning("Could not generate query embedding: %s", e)
            return []

        engine = get_active_engine()
        results: List[Dict[str, Any]] = []

        if engine == "postgres":
            vec_literal = f"[{','.join(f'{x:.6f}' for x in query_vector)}]"
            sql = """
                SELECT 
                    c.id AS chunk_id,
                    c.document_id,
                    c.chunk_index,
                    c.content,
                    c.metadata,
                    d.title AS document_title,
                    d.filename AS document_filename,
                    1 - (v.embedding <=> %s::vector) AS similarity
                FROM kb_vectors v
                JOIN kb_chunks c ON c.id = v.chunk_id
                JOIN kb_documents d ON d.id = c.document_id
                WHERE d.status = 'ready'
                ORDER BY v.embedding <=> %s::vector ASC
                LIMIT %s;
            """
            with get_db() as conn:
                cursor = conn.execute(sql, (vec_literal, vec_literal, top_k))
                rows = cursor.fetchall()
                for r in rows:
                    row_dict = dict(r)
                    sim = float(row_dict.get("similarity", 0.0))
                    if sim >= min_similarity:
                        meta = row_dict.get("metadata")
                        if isinstance(meta, str):
                            try:
                                meta = json.loads(meta)
                            except Exception:
                                meta = {}
                        results.append({
                            "chunk_id": row_dict["chunk_id"],
                            "document_id": row_dict["document_id"],
                            "document_title": row_dict["document_title"],
                            "document_filename": row_dict.get("document_filename", ""),
                            "chunk_index": row_dict["chunk_index"],
                            "content": row_dict["content"],
                            "metadata": meta,
                            "similarity": round(sim, 4),
                        })
        else:
            # SQLite fallback: in-memory cosine similarity
            with get_db() as conn:
                cursor = conn.execute(
                    """
                    SELECT c.id AS chunk_id, c.document_id, c.chunk_index, c.content, c.metadata,
                           d.title AS document_title, d.filename AS document_filename, v.embedding
                    FROM kb_vectors v
                    JOIN kb_chunks c ON c.id = v.chunk_id
                    JOIN kb_documents d ON d.id = c.document_id
                    WHERE d.status = 'ready';
                    """
                )
                rows = cursor.fetchall()
                scored = []
                for r in rows:
                    r_dict = dict(r)
                    raw_emb = r_dict.get("embedding", "")
                    try:
                        emb = json.loads(raw_emb) if isinstance(raw_emb, str) else raw_emb
                        sim = self._cosine_sim(query_vector, emb)
                        if sim >= min_similarity:
                            meta = r_dict.get("metadata")
                            if isinstance(meta, str):
                                try:
                                    meta = json.loads(meta)
                                except Exception:
                                    meta = {}
                            scored.append({
                                "chunk_id": r_dict["chunk_id"],
                                "document_id": r_dict["document_id"],
                                "document_title": r_dict["document_title"],
                                "document_filename": r_dict.get("document_filename", ""),
                                "chunk_index": r_dict["chunk_index"],
                                "content": r_dict["content"],
                                "metadata": meta,
                                "similarity": round(sim, 4),
                            })
                    except Exception:
                        continue
                scored.sort(key=lambda x: x["similarity"], reverse=True)
                results = scored[:top_k]

        return results

    def _cosine_sim(self, a: List[float], b: List[float]) -> float:
        """Compute cosine similarity between two float vectors."""
        dot = sum(x * y for x, y in zip(a, b))
        norm_a = math.sqrt(sum(x * x for x in a))
        norm_b = math.sqrt(sum(y * y for y in b))
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return dot / (norm_a * norm_b)

    # -------------------------------------------------------------------------
    # 5. Document Management Utilities
    # -------------------------------------------------------------------------
    def list_documents(self) -> List[Dict[str, Any]]:
        """List all knowledge base documents with chunk statistics."""
        with get_db() as conn:
            cursor = conn.execute(
                """
                SELECT id, title, filename, file_type, file_size, total_chunks, status, error_message, created_at, updated_at
                FROM kb_documents
                ORDER BY created_at DESC;
                """
            )
            rows = cursor.fetchall()
            return [dict(r) for r in rows]

    def delete_document(self, document_id: str) -> bool:
        """Delete document and cascade remove all its chunks and vectors."""
        with get_db() as conn:
            # Delete vectors, chunks, and document
            conn.execute("DELETE FROM kb_vectors WHERE document_id = ?;", (document_id,))
            conn.execute("DELETE FROM kb_chunks WHERE document_id = ?;", (document_id,))
            conn.execute("DELETE FROM kb_documents WHERE id = ?;", (document_id,))
            conn.commit()
            return True


embedding_service = EmbeddingService()
