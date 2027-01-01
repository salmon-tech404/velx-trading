-- Veltrix Trading Relational Database Schema (SQLite)

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user', -- 'user' | 'admin'
    is_active INTEGER NOT NULL DEFAULT 1,
    email_verified INTEGER NOT NULL DEFAULT 0,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    session_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    last_login_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- 2. Email Verifications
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

-- 3. Password Reset Tokens
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_pw_reset_token ON password_reset_tokens(token_hash);

-- 4. User Refresh Tokens / Active Sessions
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    device_info TEXT,
    ip_address TEXT,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    revoke_reason TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON refresh_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);

-- 5. User Encrypted API Keys
CREATE TABLE IF NOT EXISTS user_api_keys (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exchange TEXT NOT NULL DEFAULT 'binance',
    mode TEXT NOT NULL DEFAULT 'testnet', -- 'testnet' | 'mainnet'
    api_key_encrypted TEXT NOT NULL,
    api_secret_encrypted TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, exchange, mode)
);

-- 6. System Default Configs (Managed by Admin)
CREATE TABLE IF NOT EXISTS system_default_config (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL, -- 'risk' | 'strategy' | 'llm'
    key TEXT NOT NULL,
    value TEXT NOT NULL, -- JSON-encoded string
    value_type TEXT NOT NULL, -- 'number' | 'string' | 'boolean' | 'json'
    min_val REAL,
    max_val REAL,
    description TEXT,
    updated_by_admin_id TEXT REFERENCES users(id),
    updated_at TEXT NOT NULL,
    UNIQUE(category, key)
);

CREATE INDEX IF NOT EXISTS idx_sys_config_cat ON system_default_config(category);

-- 7. System Config Audit Trail (History)
CREATE TABLE IF NOT EXISTS system_config_history (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    key TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    changed_by_admin_id TEXT REFERENCES users(id),
    reason TEXT,
    created_at TEXT NOT NULL
);

-- 8. User Config Overrides (Fallback to System Defaults if Null)
CREATE TABLE IF NOT EXISTS user_config (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL, -- JSON-encoded string
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, category, key)
);

CREATE INDEX IF NOT EXISTS idx_user_config_lookup ON user_config(user_id, category, key);

-- 9. Trades & Performance Analytics
CREATE TABLE IF NOT EXISTS trades (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL, -- 'LONG' | 'SHORT'
    entry_price REAL NOT NULL,
    exit_price REAL,
    leverage INTEGER DEFAULT 10,
    margin_usd REAL DEFAULT 50.0,
    pnl REAL DEFAULT 0.0,
    roi_pct REAL DEFAULT 0.0,
    opened_at INTEGER NOT NULL, -- unix ms
    closed_at INTEGER,          -- unix ms
    status TEXT NOT NULL,       -- 'OPEN' | 'CLOSED_TP' | 'CLOSED_SL' | 'TIMEOUT_VERTICAL_BARRIER'
    close_reason TEXT,
    kaufman_er REAL,
    rsi REAL,
    market_regime TEXT,
    market_score REAL,
    strategy TEXT,
    decision_ref TEXT, -- governance ledger record_hash of the entry decision snapshot (data/decision_ledger.jsonl)
    -- Effective risk/quant parameters at entry time. Stored per trade because
    -- system defaults keep changing: without the snapshot, post-mortem analysis
    -- would judge an old trade against today's settings.
    strategy_snapshot TEXT,
    -- Verbatim quant telemetry payload (z-score, ATR%, barrier hit, breadth...)
    -- which has no dedicated column above.
    telemetry_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_trades_user_time ON trades(user_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status);

-- Per-account symbol watchlist (replaces the browser-only "qa-watchlist" list).
CREATE TABLE IF NOT EXISTS user_watchlist (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, symbol)
);

CREATE INDEX IF NOT EXISTS idx_user_watchlist_user ON user_watchlist(user_id);

-- 10. Admin Advisory Notes for Users
CREATE TABLE IF NOT EXISTS admin_user_notes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    admin_id TEXT NOT NULL REFERENCES users(id),
    note TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_notes_user ON admin_user_notes(user_id);

-- 11. Security & Authentication Audit Logs
CREATE TABLE IF NOT EXISTS auth_audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    email TEXT NOT NULL,
    event_type TEXT NOT NULL, -- 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOCKED_OUT', 'REGISTER', 'VERIFY_EMAIL', 'PASSWORD_RESET_REQUEST', 'PASSWORD_RESET_SUCCESS', 'PASSWORD_CHANGE', 'LOGOUT', 'FORCE_LOGOUT'
    ip_address TEXT,
    user_agent TEXT,
    details TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_email_time ON auth_audit_logs(email, created_at DESC);

-- 12. Schema Migrations Log
CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
);

-- 13. Square Posts (Lightweight Audit Log)
CREATE TABLE IF NOT EXISTS square_posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_square_posts_created ON square_posts(created_at DESC);

-- 14. Bot Autopilot Activity Events Table
CREATE TABLE IF NOT EXISTS bot_events (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'INFO',
    message TEXT NOT NULL,
    details TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bot_events_type ON bot_events(event_type);
CREATE INDEX IF NOT EXISTS idx_bot_events_time ON bot_events(created_at DESC);

-- 15. Knowledge Base RAG Documents
CREATE TABLE IF NOT EXISTS kb_documents (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_type TEXT NOT NULL,
    file_size INTEGER NOT NULL DEFAULT 0,
    total_chunks INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'processing',
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kb_documents_created ON kb_documents(created_at DESC);

-- 16. Knowledge Base Chunks
CREATE TABLE IF NOT EXISTS kb_chunks (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    char_count INTEGER NOT NULL,
    metadata TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_kb_chunks_doc ON kb_chunks(document_id);

-- 17. Knowledge Base Vectors (Stored as JSON text for SQLite compatibility)
CREATE TABLE IF NOT EXISTS kb_vectors (
    chunk_id TEXT PRIMARY KEY REFERENCES kb_chunks(id) ON DELETE CASCADE,
    document_id TEXT NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
    embedding TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kb_vectors_doc ON kb_vectors(document_id);


