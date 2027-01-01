-- Multi-tenant data surfaces.
--
-- 1. user_watchlist: the watchlist used to live only in the browser's
--    localStorage, so it could not follow an account across devices and an
--    admin could never see what a trader was tracking.
-- 2. trades.strategy_snapshot: the effective risk/quant parameters at entry
--    time. System defaults keep changing, so without a per-trade snapshot a
--    post-mortem would judge an old trade against today's settings.

CREATE TABLE IF NOT EXISTS user_watchlist (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, symbol)
);

CREATE INDEX IF NOT EXISTS idx_user_watchlist_user ON user_watchlist(user_id);

ALTER TABLE trades ADD COLUMN IF NOT EXISTS strategy_snapshot TEXT;

-- The trades columns cover the accounting fields only; the quant telemetry the
-- attribution engine reads (z-score, ATR%, barrier hit, breadth...) has no
-- column of its own, so the original payload is kept verbatim alongside.
ALTER TABLE trades ADD COLUMN IF NOT EXISTS telemetry_json TEXT;
