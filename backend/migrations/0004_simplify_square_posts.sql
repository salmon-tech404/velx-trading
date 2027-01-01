-- ===========================================================================
-- Migration 0004: Simplify Square Posts Table
-- Created: 2026-09-13
-- Description: Re-architect square_posts to store only post title and timestamp
--              to prevent database storage bloat and unnecessary overhead.
-- ===========================================================================

DROP TABLE IF EXISTS square_posts;

CREATE TABLE IF NOT EXISTS square_posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_square_posts_created ON square_posts(created_at DESC);
