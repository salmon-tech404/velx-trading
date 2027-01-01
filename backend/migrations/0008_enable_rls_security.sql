-- Security Hardening: Enable Row Level Security (RLS) on all public tables.
--
-- Supabase exposes public schema tables to PostgREST by default.
-- When RLS is disabled, any request using the project URL and public anon key
-- can read or modify tables (rls_disabled_in_public).
-- Enabling RLS blocks unauthorized public PostgREST access while allowing our backend
-- (connecting via direct PostgreSQL connection pool as table owner/postgres)
-- to operate seamlessly without restrictions.

ALTER TABLE IF EXISTS users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS email_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS user_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS system_default_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS system_config_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS user_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS user_watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS admin_user_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS auth_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS square_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS bot_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS kb_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS kb_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS kb_vectors ENABLE ROW LEVEL SECURITY;
