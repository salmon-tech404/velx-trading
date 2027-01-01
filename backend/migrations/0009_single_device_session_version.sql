-- Single Device Session Management (Zalo-style)
-- Adds session_version to users for instant token invalidation across devices
-- Adds revoke_reason to refresh_tokens to track why a session was ended

ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS revoke_reason TEXT;
