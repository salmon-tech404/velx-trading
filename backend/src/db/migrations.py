"""Automated migration runner for SQLite database."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path

from src.db.connection import get_active_engine, get_db, get_db_path
from src.db.seed_data import align_quant_config_from_file, seed_initial_data

logger = logging.getLogger(__name__)

SCHEMA_FILE = Path(__file__).resolve().parent / "schema.sql"


def run_migrations() -> None:
    """Execute initial schema creation and migrations if not already applied."""
    if get_active_engine() == "postgres":
        logger.info("Active database is Supabase PostgreSQL. Verifying versioned migrations...")
        from src.db.migrate import run_migrations as run_versioned_migrations
        from src.db.migrate_supabase import (
            get_connection,
            seed_admin_and_configs,
            seed_closed_trades,
        )
        try:
            conn = get_connection()
            run_versioned_migrations(conn)
            admin_id = seed_admin_and_configs(conn)
            seed_closed_trades(conn, admin_id)
            conn.close()
            logger.info("Supabase PostgreSQL schema and seed data verified.")
        except Exception as exc:
            logger.error("Failed to run Supabase PostgreSQL migrations: %s", exc)

        try:
            align_quant_config_from_file()
        except Exception as exc:
            logger.error("Failed to import quant config file into PostgreSQL: %s", exc)
        return

    get_db_path()  # Ensure directory exists

    with get_db() as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        # Check if schema_migrations table exists
        cursor = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'"
        )
        has_migrations_table = cursor.fetchone() is not None

        if not has_migrations_table:
            logger.info("Initializing SQLite database schema from schema.sql...")
            with open(SCHEMA_FILE, "r", encoding="utf-8") as f:
                schema_sql = f.read()
            conn.executescript(schema_sql)

            # Record migration v1
            conn.execute(
                """
                INSERT INTO schema_migrations (version, name, applied_at)
                VALUES (1, 'initial_auth_and_admin_schema', ?)
                """,
                (datetime.now(timezone.utc).isoformat(),),
            )
            logger.info("Database schema initialized successfully.")

        # Ensure otp_code and attempts_count columns exist in email_verifications (Migration v2)
        try:
            cursor = conn.execute("PRAGMA table_info(email_verifications)")
            cols = [row[1] for row in cursor.fetchall()]
            if cols and "otp_code" not in cols:
                conn.execute("ALTER TABLE email_verifications ADD COLUMN otp_code TEXT")
                conn.execute("ALTER TABLE email_verifications ADD COLUMN attempts_count INTEGER NOT NULL DEFAULT 0")
                logger.info("Applied migration: added otp_code and attempts_count to email_verifications.")
        except Exception as exc:
            logger.warning("Auto-migration for otp_code skipped: %s", exc)

        # Multi-tenant data surfaces (Migration v3): per-account watchlist and
        # the entry-time parameter snapshot Strategy Lab analyses against.
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS user_watchlist (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    symbol TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    UNIQUE(user_id, symbol)
                )
                """
            )
            conn.execute("CREATE INDEX IF NOT EXISTS idx_user_watchlist_user ON user_watchlist(user_id)")
        except Exception as exc:
            logger.warning("Auto-migration for user_watchlist skipped: %s", exc)

        try:
            cursor = conn.execute("PRAGMA table_info(trades)")
            trade_cols = [row[1] for row in cursor.fetchall()]
            if trade_cols and "strategy_snapshot" not in trade_cols:
                conn.execute("ALTER TABLE trades ADD COLUMN strategy_snapshot TEXT")
                logger.info("Applied migration: added strategy_snapshot to trades.")
            if trade_cols and "telemetry_json" not in trade_cols:
                conn.execute("ALTER TABLE trades ADD COLUMN telemetry_json TEXT")
                logger.info("Applied migration: added telemetry_json to trades.")
        except Exception as exc:
            logger.warning("Auto-migration for strategy_snapshot skipped: %s", exc)

        # Single Device Session (Migration v4): session_version and revoke_reason
        try:
            cursor = conn.execute("PRAGMA table_info(users)")
            user_cols = [row[1] for row in cursor.fetchall()]
            if user_cols and "session_version" not in user_cols:
                conn.execute("ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1")
                logger.info("Applied migration: added session_version to users.")

            cursor = conn.execute("PRAGMA table_info(refresh_tokens)")
            rt_cols = [row[1] for row in cursor.fetchall()]
            if rt_cols and "revoke_reason" not in rt_cols:
                conn.execute("ALTER TABLE refresh_tokens ADD COLUMN revoke_reason TEXT")
                logger.info("Applied migration: added revoke_reason to refresh_tokens.")
        except Exception as exc:
            logger.warning("Auto-migration for single device session skipped: %s", exc)

    # Seed data
    try:
        seed_initial_data()
    except Exception as exc:
        logger.error("Failed to seed initial database data: %s", exc)

    # Must follow seeding: aligns system defaults with the config file the live
    # bot reads today, so the API cutover does not change trading behaviour.
    try:
        align_quant_config_from_file()
    except Exception as exc:
        logger.error("Failed to import quant config file into SQLite: %s", exc)
