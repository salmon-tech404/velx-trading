"""Tests for Document Parsing, Gemini Embedding, Supabase pgvector, and Dual-Source RAG."""

import os
import pytest
from src.services.document_parser import DocumentParser
from src.services.embedding_service import embedding_service
from src.services.market_ai_service import MarketAISynthesisService


def test_document_parser_txt_and_md():
    content = "# Quantitative Trading\n\nKaufman Adaptive Moving Average (KAMA) adapts to market noise."
    raw_bytes = content.encode("utf-8")
    text, segments = DocumentParser.extract_text(raw_bytes, "strategy.md")
    assert "Quantitative Trading" in text
    assert "Kaufman Adaptive Moving Average" in text
    assert len(segments) >= 1


def test_document_chunking_with_metadata():
    long_text = "Câu 1. " * 300  # ~2100 chars
    chunks = embedding_service.chunk_text(long_text, chunk_size=800, chunk_overlap=100)
    assert len(chunks) >= 2
    assert chunks[0]["chunk_index"] == 0
    assert "content" in chunks[0]
    assert "metadata" in chunks[0]


@pytest.mark.asyncio
async def test_gemini_query_embedding_dimension():
    # Verify Gemini embedding produces exactly 768 dimensional vector
    vector = await embedding_service.embed_query("Kiểm tra mô hình embedding 768 chiều")
    assert isinstance(vector, list)
    assert len(vector) == 768
    assert all(isinstance(x, float) for x in vector[:10])


@pytest.mark.asyncio
async def test_document_ingestion_and_pgvector_search():
    sample_text = (
        "Hệ thống Veltrix sử dụng chỉ báo KAMA kết hợp quét thanh khoản Liquidity Sweep "
        "để tối ưu hóa điểm vào lệnh và quản lý rủi ro bằng ATR Stop Loss."
    )
    doc_id = "test_qc_rag_doc_001"
    res = await embedding_service.process_and_store_document(
        document_id=doc_id,
        title="Veltrix Liquidity Sweep & KAMA Guide",
        filename="QC_Test_Doc.txt",
        file_bytes=sample_text.encode("utf-8"),
    )
    assert res.get("success") is True
    assert res.get("total_chunks") >= 1

    # Test pgvector cosine similarity search
    results = await embedding_service.search_similar_chunks("chỉ báo KAMA và Liquidity Sweep", top_k=2)
    assert len(results) >= 1
    top_match = results[0]
    assert "KAMA" in top_match["content"] or "Liquidity" in top_match["content"]
    assert top_match["similarity"] > 0.4

    # Clean up test document
    deleted = embedding_service.delete_document(doc_id)
    assert deleted is True


@pytest.mark.asyncio
async def test_market_ai_dual_source_synthesis():
    # Insert a temporary knowledge document
    doc_id = "test_dual_rag_002"
    await embedding_service.process_and_store_document(
        document_id=doc_id,
        title="Chiến Lược Quản Lý Rủi Ro Định Lượng Veltrix",
        filename="Risk_Management_Veltrix.txt",
        file_bytes="Nguyên tắc quản trị rủi ro ATR 14 chu kỳ và Fractional Kelly tại Veltrix.".encode("utf-8"),
    )

    try:
        service = MarketAISynthesisService()
        result = await service.analyze(
            query="Phân tích cách quản trị vốn và cắt lỗ theo ATR",
            lang="vi"
        )
        assert "knowledge_citations" in result
        citations = result["knowledge_citations"]
        assert len(citations) >= 1
        assert any("Veltrix" in c["document_title"] for c in citations)
    finally:
        embedding_service.delete_document(doc_id)
        try:
            embedding_service.delete_document("test_playbook_001")
        except Exception:
            pass
