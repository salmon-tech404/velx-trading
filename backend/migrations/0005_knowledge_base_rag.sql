-- ===========================================================================
-- Migration 0005: Knowledge Base RAG Documents, Chunks, and Vector Embeddings
-- Created: 2026-09-13
-- Description: Knowledge base schema for institutional trading books & documents
--              using Supabase pgvector (768 dimensions for Gemini Embeddings).
-- ===========================================================================

-- 0. Ensure pgvector extension is enabled
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. Documents Metadata Table
CREATE TABLE IF NOT EXISTS kb_documents (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_type TEXT NOT NULL,                         -- 'pdf' | 'epub' | 'docx' | 'txt' | 'md'
    file_size INTEGER NOT NULL DEFAULT 0,            -- in bytes
    total_chunks INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'processing',       -- 'processing' | 'ready' | 'failed'
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kb_documents_created ON kb_documents(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_kb_documents_status ON kb_documents(status);

-- 2. Document Text Chunks Table
CREATE TABLE IF NOT EXISTS kb_chunks (
    id TEXT PRIMARY KEY,                             -- '{document_id}:{chunk_index}'
    document_id TEXT NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    char_count INTEGER NOT NULL,
    metadata TEXT,                                   -- JSON string: { page, chapter, section }
    created_at TEXT NOT NULL,
    CONSTRAINT uq_kb_chunks_doc_idx UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_kb_chunks_doc_id ON kb_chunks(document_id);

-- 3. Vector Embeddings Table (pgvector 768-dim)
CREATE TABLE IF NOT EXISTS kb_vectors (
    chunk_id TEXT PRIMARY KEY REFERENCES kb_chunks(id) ON DELETE CASCADE,
    document_id TEXT NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
    embedding vector(768) NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kb_vectors_doc_id ON kb_vectors(document_id);

-- 4. HNSW High-Performance Cosine Distance Index
CREATE INDEX IF NOT EXISTS idx_kb_vectors_embedding ON kb_vectors USING hnsw (embedding vector_cosine_ops);
