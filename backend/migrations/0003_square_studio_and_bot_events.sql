-- ===========================================================================
-- Migration 0003: Square Studio Posts and Bot Activity Events
-- Created: 2026-09-13
-- Description: Adds tables for Binance Square publication history and Bot Autopilot event logs.
-- ===========================================================================

-- 1. Square Studio Publications Table
CREATE TABLE IF NOT EXISTS square_posts (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    symbol TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    image_url TEXT,
    tags TEXT,
    status TEXT NOT NULL DEFAULT 'published', -- 'draft' | 'published' | 'failed'
    views INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0,
    published_at BIGINT, -- unix ms timestamp
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_square_posts_symbol ON square_posts(symbol);
CREATE INDEX IF NOT EXISTS idx_square_posts_status ON square_posts(status);
CREATE INDEX IF NOT EXISTS idx_square_posts_created ON square_posts(created_at DESC);

-- 2. Bot Autopilot Activity Events Table
CREATE TABLE IF NOT EXISTS bot_events (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL, -- 'HEARTBEAT' | 'ORDER_SKIPPED' | 'CIRCUIT_BREAKER' | 'ORDER_PLACED' | 'CONFIG_CHANGED'
    level TEXT NOT NULL DEFAULT 'INFO', -- 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL'
    message TEXT NOT NULL,
    details TEXT, -- JSON-encoded details
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bot_events_type ON bot_events(event_type);
CREATE INDEX IF NOT EXISTS idx_bot_events_time ON bot_events(created_at DESC);
