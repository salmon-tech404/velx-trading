-- ===========================================================================
-- Migration 0001: Initial Core Schema for Veltrix Trading
-- Created: 2026-09-13
-- Description: Sets up core relational tables, extensions, and indices.
-- ===========================================================================

-- 0. Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. Schema Migrations Log (Created first to track versions)
CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
);

-- 2. Users Table
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user', -- 'user' | 'admin'
    is_active INTEGER NOT NULL DEFAULT 1,
    email_verified INTEGER NOT NULL DEFAULT 0,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    created_at TEXT NOT NULL,
    last_login_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 3. Email Verifications
CREATE TABLE IF NOT EXISTS email_verifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    otp_code TEXT,
    attempts_count INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    verified_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_email_verif_token ON email_verifications(token_hash);
CREATE INDEX IF NOT EXISTS idx_email_verif_user_exp ON email_verifications(user_id, expires_at DESC);

-- 4. Password Reset Tokens
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_pw_reset_token ON password_reset_tokens(token_hash);

-- 5. User Refresh Tokens / Active Sessions
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    device_info TEXT,
    ip_address TEXT,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON refresh_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);

-- 6. User Encrypted API Keys (Binance Futures & Spot)
CREATE TABLE IF NOT EXISTS user_api_keys (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exchange TEXT NOT NULL DEFAULT 'binance',
    mode TEXT NOT NULL DEFAULT 'testnet', -- 'testnet' | 'mainnet'
    api_key_encrypted TEXT NOT NULL,
    api_secret_encrypted TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CONSTRAINT uq_user_api_key UNIQUE (user_id, exchange, mode)
);

-- 7. System Default Configs (Managed by Administrator)
CREATE TABLE IF NOT EXISTS system_default_config (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL, -- 'risk' | 'strategy' | 'llm'
    key TEXT NOT NULL,
    value TEXT NOT NULL, -- JSON-encoded string
    value_type TEXT NOT NULL, -- 'number' | 'string' | 'boolean' | 'json'
    min_val DOUBLE PRECISION,
    max_val DOUBLE PRECISION,
    description TEXT,
    updated_by_admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL,
    CONSTRAINT uq_sys_default_config UNIQUE (category, key)
);

CREATE INDEX IF NOT EXISTS idx_sys_config_cat ON system_default_config(category);

-- 8. System Config Audit Trail (History)
CREATE TABLE IF NOT EXISTS system_config_history (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    key TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    changed_by_admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sys_config_hist_cat ON system_config_history(category, created_at DESC);

-- 9. User Config Overrides (Fallback to System Defaults if Null)
CREATE TABLE IF NOT EXISTS user_config (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL, -- JSON-encoded string
    updated_at TEXT NOT NULL,
    CONSTRAINT uq_user_config UNIQUE (user_id, category, key)
);

CREATE INDEX IF NOT EXISTS idx_user_config_lookup ON user_config(user_id, category, key);

-- 10. Trades & Performance Analytics
CREATE TABLE IF NOT EXISTS trades (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL, -- 'LONG' | 'SHORT'
    entry_price DOUBLE PRECISION NOT NULL,
    exit_price DOUBLE PRECISION,
    leverage INTEGER DEFAULT 10,
    margin_usd DOUBLE PRECISION DEFAULT 50.0,
    pnl DOUBLE PRECISION DEFAULT 0.0,
    roi_pct DOUBLE PRECISION DEFAULT 0.0,
    opened_at BIGINT NOT NULL, -- unix ms timestamp
    closed_at BIGINT,          -- unix ms timestamp
    status TEXT NOT NULL,       -- 'OPEN' | 'CLOSED_TP' | 'CLOSED_SL' | 'TIMEOUT_VERTICAL_BARRIER'
    close_reason TEXT,
    kaufman_er DOUBLE PRECISION,
    rsi DOUBLE PRECISION,
    market_regime TEXT,
    market_score DOUBLE PRECISION,
    strategy TEXT
);

CREATE INDEX IF NOT EXISTS idx_trades_user_time ON trades(user_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status);
CREATE INDEX IF NOT EXISTS idx_trades_symbol ON trades(symbol);

-- 11. Admin Advisory Notes for Users
CREATE TABLE IF NOT EXISTS admin_user_notes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    admin_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_notes_user ON admin_user_notes(user_id);

-- 12. Security & Authentication Audit Logs
CREATE TABLE IF NOT EXISTS auth_audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    email TEXT NOT NULL,
    event_type TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    details TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_email_time ON auth_audit_logs(email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_event ON auth_audit_logs(event_type);
