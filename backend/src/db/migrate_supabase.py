"""Automated Migration and Seeding Runner for Supabase PostgreSQL.

Executes postgres_schema.sql, seeds default admin, system configurations,
closed trades history, and synchronizes any local SQLite accounts to Supabase.
"""

from __future__ import annotations

import json
import logging
import os
import sqlite3
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("supabase_migration")

# Path discovery
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
DOTENV_PATH = BACKEND_DIR / ".env"
SCHEMA_FILE = Path(__file__).resolve().parent / "postgres_schema.sql"
SQLITE_DB_PATH = BACKEND_DIR / "data" / "vibe_trading.db"
CLOSED_TRADES_FILE = BACKEND_DIR / "data" / "trades" / "closed_trades.json"

# Load environment
load_dotenv(DOTENV_PATH)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_connection():
    """Obtain a direct PostgreSQL connection to Supabase."""
    # Prefer DIRECT_URL (Port 5432 - Direct session) for DDL migrations
    conn_url = os.getenv("DIRECT_URL") or os.getenv("DATABASE_URL")
    if not conn_url:
        raise ValueError(
            "Neither DIRECT_URL nor DATABASE_URL found in backend/.env. "
            "Please configure your Supabase PostgreSQL connection string."
        )
    return psycopg2.connect(conn_url, connect_timeout=15)


def run_ddl_migrations(conn) -> None:
    """Execute postgres_schema.sql to create tables, extensions, and indices."""
    logger.info("Reading PostgreSQL schema file: %s", SCHEMA_FILE.name)
    with open(SCHEMA_FILE, "r", encoding="utf-8") as f:
        schema_sql = f.read()

    with conn.cursor() as cur:
        logger.info("Executing DDL migration on Supabase PostgreSQL (schema public)...")
        cur.execute(schema_sql)

        # Record migration
        cur.execute(
            """
            INSERT INTO schema_migrations (version, name, applied_at)
            VALUES (1, 'supabase_initial_schema_v1', %s)
            ON CONFLICT (version) DO NOTHING;
            """,
            (utc_now(),),
        )
    conn.commit()
    logger.info("✓ DDL schema migration completed successfully.")


def seed_admin_and_configs(conn) -> str:
    """Idempotently seed default admin and system quant configurations."""
    now_str = utc_now()
    admin_id = str(uuid.uuid4())

    from src.auth.crypto import hash_password
    from src.auth.secret_store import initial_admin_credentials

    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        # 1. Seed Admin (first run only)
        cur.execute("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1;")
        existing_admin = cur.fetchone()
        if not existing_admin:
            admin_email, admin_password = initial_admin_credentials()
            cur.execute(
                """
                INSERT INTO users (id, email, password_hash, role, is_active, email_verified, created_at)
                VALUES (%s, %s, %s, 'admin', 1, 1, %s)
                RETURNING id;
                """,
                (admin_id, admin_email, hash_password(admin_password), now_str),
            )
            logger.info("✓ Seeded Administrator account: %s", admin_email)
        else:
            admin_id = existing_admin["id"]
            logger.info("Administrator account already exists: %s", admin_id)

        # 2. Seed Risk Parameters
        risk_defaults = [
            ("marginPerTradeUsd", 50.0, "number", 10.0, 1000.0, "Số tiền ký quỹ (Margin USD) cho mỗi vị thế"),
            ("defaultLeverage", 10, "number", 1.0, 125.0, "Mức đòn bẩy mặc định cho Binance Futures"),
            ("maxOpenPositions", 5, "number", 1.0, 20.0, "Số lượng vị thế tối đa được mở đồng thời"),
            ("minSetupScore", 75, "number", 10.0, 99.0, "Điểm setup tối thiểu để kích hoạt lệnh"),
            ("cooldownSeconds", 60, "number", 5.0, 3600.0, "Thời gian giãn cách (cooldown) giữa các lệnh"),
            ("maxConsecutiveLosses", 3, "number", 1.0, 10.0, "Ngưỡng số lệnh thua liên tiếp để kích hoạt ngắt mạch Circuit Breaker"),
        ]

        for key, val, vtype, min_v, max_v, desc in risk_defaults:
            cur.execute(
                """
                INSERT INTO system_default_config (id, category, key, value, value_type, min_val, max_val, description, updated_by_admin_id, updated_at)
                VALUES (%s, 'risk', %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (category, key) DO NOTHING;
                """,
                (str(uuid.uuid4()), key, json.dumps(val), vtype, min_v, max_v, desc, admin_id, now_str),
            )

        # 3. Seed Strategy Parameters
        strategy_params = {
            "kaufmanErMin": 0.50,
            "choppyErMin": 0.60,
            "zScoreLongMax": 1.20,
            "zScoreShortMin": -1.20,
            "rsiLongMin": 38.0,
            "rsiLongMax": 65.0,
            "rsiShortMin": 35.0,
            "rsiShortMax": 62.0,
            "minSetupScore": 75,
            "minChoppyScore": 80,
            "macroShortLock": 65,
            "antiKnifeScore": 50,
            "extremeFearScore": 30,
            "scalpTp": 25.0,
            "timeDecayMin": 15,
            "timeDecayPnl": -10.0,
            "verticalTimeout": 30,
            "breakevenRoi": 10.0,
            "hardCircuit": -35.0,
            "dynamicSlFloor": 3.5,
            "maxSameDir": 3,
            "maxSlots": 5,
            "defaultLeverage": 10,
            "marginPerTrade": 50.0,
            "atrWhiplashCap": 3.5,
        }

        for skey, sval in strategy_params.items():
            cur.execute(
                """
                INSERT INTO system_default_config (id, category, key, value, value_type, min_val, max_val, description, updated_by_admin_id, updated_at)
                VALUES (%s, 'strategy', %s, %s, 'number', NULL, NULL, %s, %s, %s)
                ON CONFLICT (category, key) DO NOTHING;
                """,
                (str(uuid.uuid4()), skey, json.dumps(sval), f"Quant Strategy Parameter: {skey}", admin_id, now_str),
            )

        # 4. Seed LLM Parameters
        llm_defaults = [
            ("modelProvider", "gemini-2.0-flash", "string", "Mô hình suy luận định lượng chính"),
            ("temperature", 0.2, "number", "Độ ngẫu nhiên nhiệt độ suy luận"),
            ("maxTokens", 1500, "number", "Giới hạn độ dài token phản hồi phân tích"),
            ("enableRagGrounding", True, "boolean", "Kích hoạt kiểm chứng tài liệu Quant Hub"),
        ]

        for lkey, lval, lvtype, ldesc in llm_defaults:
            cur.execute(
                """
                INSERT INTO system_default_config (id, category, key, value, value_type, min_val, max_val, description, updated_by_admin_id, updated_at)
                VALUES (%s, 'llm', %s, %s, %s, NULL, NULL, %s, %s, %s)
                ON CONFLICT (category, key) DO NOTHING;
                """,
                (str(uuid.uuid4()), lkey, json.dumps(lval), lvtype, ldesc, admin_id, now_str),
            )

    conn.commit()
    logger.info("✓ Seeded system default configurations (Risk, Strategy, LLM).")
    return admin_id


def seed_closed_trades(conn, admin_id: str) -> None:
    """Seed closed trades history from closed_trades.json into trades table."""
    if not CLOSED_TRADES_FILE.exists():
        logger.warning("closed_trades.json not found at %s. Skipping trade seed.", CLOSED_TRADES_FILE)
        return

    try:
        with open(CLOSED_TRADES_FILE, "r", encoding="utf-8") as f:
            trades_data = json.load(f)
    except Exception as exc:
        logger.error("Failed to load closed_trades.json: %s", exc)
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id FROM system_default_config WHERE category = '_meta' AND key = 'closedTradesSeedImported'"
        )
        if cur.fetchone():
            return

    logger.info("Seeding %d closed trades from closed_trades.json...", len(trades_data))
    count = 0
    with conn.cursor() as cur:
        for t in trades_data:
            trade_id = t.get("id") or str(uuid.uuid4())
            symbol = t.get("symbol", "BTCUSDT")
            side = t.get("direction", "LONG").upper()
            entry_price = float(t.get("entryPrice", 0.0))
            exit_price = float(t.get("exitPrice", 0.0)) if t.get("exitPrice") is not None else None
            pnl = float(t.get("realizedPnlUsd") or t.get("pnl") or 0.0)
            roi = float(t.get("realizedPnlPct") or t.get("pnlPct") or 0.0)
            opened_at = int(t.get("openedAt") or 0)
            closed_at = int(t.get("closedAt") or opened_at + 3600000)
            status = t.get("status", "CLOSED_TP")
            close_reason = t.get("closeReason")
            kaufman_er = float(t.get("kaufmanEr", 0.5)) if t.get("kaufmanEr") is not None else None
            rsi = float(t.get("rsi", 50.0)) if t.get("rsi") is not None else None
            regime = t.get("marketRegime")
            score = float(t.get("marketScore", 70.0)) if t.get("marketScore") is not None else None
            strategy = t.get("strategy", "KAMA Scalping")

            cur.execute(
                """
                INSERT INTO trades (
                    id, user_id, symbol, side, entry_price, exit_price, leverage, margin_usd,
                    pnl, roi_pct, opened_at, closed_at, status, close_reason,
                    kaufman_er, rsi, market_regime, market_score, strategy
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO NOTHING;
                """,
                (
                    trade_id, admin_id, symbol, side, entry_price, exit_price, 10, 50.0,
                    pnl, roi, opened_at, closed_at, status, close_reason,
                    kaufman_er, rsi, regime, score, strategy,
                ),
            )
            count += 1

        cur.execute(
            """
            INSERT INTO system_default_config (id, category, key, value, value_type, description, updated_by_admin_id, updated_at)
            VALUES (%s, '_meta', 'closedTradesSeedImported', 'true', 'string', 'One-time initial closed trades seed completed', %s, NOW())
            ON CONFLICT (category, key) DO NOTHING;
            """,
            (str(uuid.uuid4()), admin_id),
        )

    conn.commit()
    logger.info("✓ Successfully seeded %d trades into Supabase trades table.", count)


def sync_from_local_sqlite(conn) -> None:
    """Synchronize users, email verifications, and audit logs from local SQLite DB."""
    if not SQLITE_DB_PATH.exists():
        logger.info("Local SQLite database not found. Skipping sync.")
        return

    logger.info("Checking local SQLite database for data sync: %s", SQLITE_DB_PATH)
    try:
        sqlite_conn = sqlite3.connect(str(SQLITE_DB_PATH))
        sqlite_conn.row_factory = sqlite3.Row
    except Exception as exc:
        logger.warning("Could not connect to local SQLite: %s", exc)
        return

    with sqlite_conn:
        # 1. Sync Users
        cursor = sqlite_conn.execute("SELECT * FROM users")
        sqlite_users = [dict(r) for r in cursor.fetchall()]
        logger.info("Found %d users in local SQLite.", len(sqlite_users))

        with conn.cursor() as cur:
            # Check existing user IDs and emails
            cur.execute("SELECT id, LOWER(email) FROM users;")
            existing_rows = cur.fetchall()
            existing_ids = {r[0] for r in existing_rows}
            existing_emails = {r[1] for r in existing_rows}

            for u in sqlite_users:
                u_email_lower = u["email"].lower()
                if u["id"] in existing_ids or u_email_lower in existing_emails:
                    continue

                cur.execute(
                    """
                    INSERT INTO users (id, email, password_hash, role, is_active, email_verified, failed_login_attempts, locked_until, created_at, last_login_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s);
                    """,
                    (
                        u["id"], u["email"], u["password_hash"], u.get("role", "user"),
                        u.get("is_active", 1), u.get("email_verified", 0),
                        u.get("failed_login_attempts", 0), u.get("locked_until"),
                        u["created_at"], u.get("last_login_at"),
                    ),
                )
                existing_ids.add(u["id"])
                existing_emails.add(u_email_lower)

            # 2. Sync Email Verifications
            cursor = sqlite_conn.execute("SELECT * FROM email_verifications")
            sqlite_verifs = [dict(r) for r in cursor.fetchall()]
            for ev in sqlite_verifs:
                # Only insert if user_id exists in users table
                if ev["user_id"] not in existing_ids:
                    continue
                cur.execute("SELECT 1 FROM email_verifications WHERE id = %s OR token_hash = %s;", (ev["id"], ev["token_hash"]))
                if cur.fetchone():
                    continue

                cur.execute(
                    """
                    INSERT INTO email_verifications (id, user_id, token_hash, otp_code, attempts_count, expires_at, verified_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s);
                    """,
                    (
                        ev["id"], ev["user_id"], ev["token_hash"],
                        ev.get("otp_code"), ev.get("attempts_count", 0),
                        ev["expires_at"], ev.get("verified_at"),
                    ),
                )

            # 3. Sync User Config Overrides
            try:
                cursor = sqlite_conn.execute("SELECT * FROM user_config")
                sqlite_cfgs = [dict(r) for r in cursor.fetchall()]
                for cfg in sqlite_cfgs:
                    if cfg["user_id"] not in existing_ids:
                        continue
                    cur.execute(
                        """
                        INSERT INTO user_config (id, user_id, category, key, value, updated_at)
                        VALUES (%s, %s, %s, %s, %s, %s)
                        ON CONFLICT (user_id, category, key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at;
                        """,
                        (cfg["id"], cfg["user_id"], cfg["category"], cfg["key"], cfg["value"], cfg["updated_at"]),
                    )
            except Exception:
                pass

        conn.commit()
    sqlite_conn.close()
    logger.info("✓ Successfully synchronized local SQLite data to Supabase.")


def print_table_summary(conn) -> None:
    """Print current table summary on Supabase public schema."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
            ORDER BY table_name;
            """
        )
        tables = [r[0] for r in cur.fetchall()]

        print("\n" + "=" * 65)
        print("🎯 SUPABASE POSTGRESQL (schema: public) TABLE SUMMARY")
        print("=" * 65)
        for tbl in tables:
            cur.execute(f"SELECT COUNT(*) FROM {tbl};")
            cnt = cur.fetchone()[0]
            print(f"  • {tbl.ljust(26)} : {cnt} rows")
        print("=" * 65 + "\n")


def main():
    logger.info("Starting Supabase PostgreSQL Migration...")
    try:
        conn = get_connection()
        logger.info("Connected to Supabase PostgreSQL successfully.")
    except Exception as exc:
        logger.critical("Failed to connect to Supabase: %s", exc)
        sys.exit(1)

    try:
        # Step 1: DDL Schema
        run_ddl_migrations(conn)

        # Step 2: Seed Admin & Configurations
        admin_id = seed_admin_and_configs(conn)

        # Step 3: Seed Trades
        seed_closed_trades(conn, admin_id)

        # Step 4: Sync SQLite data
        sync_from_local_sqlite(conn)

        # Step 5: Summary
        print_table_summary(conn)

        logger.info("🚀 Supabase Migration & Seeding finished successfully!")
    except Exception as exc:
        logger.exception("Migration failed: %s", exc)
        conn.rollback()
        sys.exit(1)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
