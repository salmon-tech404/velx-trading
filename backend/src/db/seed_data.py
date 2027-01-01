"""Seed initial administrator account, system defaults, and closed trades history."""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path

from src.auth.crypto import hash_password
from src.auth.secret_store import initial_admin_credentials
from src.db.connection import get_db

logger = logging.getLogger(__name__)

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"
CLOSED_TRADES_FILE = DATA_DIR / "trades" / "closed_trades.json"
QUANT_CONFIG_FILE = DATA_DIR / "quant_strategy_config.json"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


#: Marker row proving the one-shot quant-config file import already ran.
_QUANT_IMPORT_MARKER_CATEGORY = "_meta"
_QUANT_IMPORT_MARKER_KEY = "quantConfigFileImportedAt"

#: Category holding the quant strategy parameters shared by the bot and the UI.
QUANT_STRATEGY_CATEGORY = "strategy"


def align_quant_config_from_file() -> None:
    """Import ``quant_strategy_config.json`` into ``system_default_config`` once.

    Until this runs, the live bot reads its parameters from the JSON file while
    ``system_default_config`` holds unrelated values seeded earlier, so cutting
    the API over to the database would silently change trading behaviour (lot
    size, circuit breaker, setup score...). Importing the file first makes the
    database reproduce exactly what is trading today.

    Idempotent: a marker row stops later runs from clobbering admin edits made
    through the admin panel after the cutover.
    """
    if not QUANT_CONFIG_FILE.exists():
        return

    try:
        with open(QUANT_CONFIG_FILE, "r", encoding="utf-8") as f:
            file_params = json.load(f).get("parameters", {})
    except Exception as exc:
        logger.warning("Quant config import skipped, unreadable file: %s", exc)
        return

    if not isinstance(file_params, dict) or not file_params:
        return

    now_str = utc_now()
    with get_db() as conn:
        marker = conn.execute(
            "SELECT id FROM system_default_config WHERE category = ? AND key = ?",
            (_QUANT_IMPORT_MARKER_CATEGORY, _QUANT_IMPORT_MARKER_KEY),
        ).fetchone()
        if marker:
            return

        admin_row = conn.execute(
            "SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1"
        ).fetchone()
        admin_id = admin_row["id"] if admin_row else None

        changed = 0
        for key, value in file_params.items():
            new_raw = json.dumps(value)
            row = conn.execute(
                "SELECT id, value FROM system_default_config WHERE category = ? AND key = ?",
                (QUANT_STRATEGY_CATEGORY, key),
            ).fetchone()

            if row is None:
                val_type = "number" if isinstance(value, (int, float)) and not isinstance(value, bool) else "string"
                conn.execute(
                    """
                    INSERT INTO system_default_config (id, category, key, value, value_type, description, updated_by_admin_id, updated_at)
                    VALUES (?, ?, ?, ?, ?, 'Tham số thuật toán định lượng quant', ?, ?)
                    """,
                    (str(uuid.uuid4()), QUANT_STRATEGY_CATEGORY, key, new_raw, val_type, admin_id, now_str),
                )
                changed += 1
                continue

            if row["value"] == new_raw:
                continue

            conn.execute(
                "UPDATE system_default_config SET value = ?, updated_by_admin_id = ?, updated_at = ? WHERE id = ?",
                (new_raw, admin_id, now_str, row["id"]),
            )
            conn.execute(
                """
                INSERT INTO system_config_history (id, category, key, old_value, new_value, changed_by_admin_id, reason, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    QUANT_STRATEGY_CATEGORY,
                    key,
                    row["value"],
                    new_raw,
                    admin_id,
                    "One-shot import from quant_strategy_config.json (live bot parity)",
                    now_str,
                ),
            )
            changed += 1

        conn.execute(
            """
            INSERT INTO system_default_config (id, category, key, value, value_type, description, updated_by_admin_id, updated_at)
            VALUES (?, ?, ?, ?, 'string', 'Dấu mốc đã import quant config từ file JSON sang DB', ?, ?)
            """,
            (
                str(uuid.uuid4()),
                _QUANT_IMPORT_MARKER_CATEGORY,
                _QUANT_IMPORT_MARKER_KEY,
                json.dumps(now_str),
                admin_id,
                now_str,
            ),
        )

    logger.info("Imported quant config file into system_default_config (%d keys aligned).", changed)


def seed_initial_data() -> None:
    """Idempotently seed default admin, system configurations, and trade history."""
    now_str = utc_now()
    admin_id = None

    with get_db() as conn:
        # 1. Seed Administrator (first run only)
        row = conn.execute("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1").fetchone()
        if not row:
            admin_id = str(uuid.uuid4())
            admin_email, admin_password = initial_admin_credentials()
            conn.execute(
                """
                INSERT INTO users (id, email, password_hash, role, is_active, email_verified, created_at)
                VALUES (?, ?, ?, 'admin', 1, 1, ?)
                """,
                (admin_id, admin_email, hash_password(admin_password), now_str),
            )
            logger.info("Seeded initial Administrator account: %s", admin_email)
        else:
            admin_id = row["id"]

        # 2. Seed System Default Configurations (Risk, Strategy, LLM)
        risk_defaults = [
            ("marginPerTradeUsd", 50.0, "number", 10.0, 1000.0, "Số tiền ký quỹ (Margin USD) cho mỗi vị thế"),
            ("defaultLeverage", 10, "number", 1.0, 125.0, "Mức đòn bẩy mặc định cho Binance Futures"),
            ("maxOpenPositions", 5, "number", 1.0, 20.0, "Số lượng vị thế tối đa được mở đồng thời"),
            ("minSetupScore", 75, "number", 10.0, 99.0, "Điểm setup tối thiểu để kích hoạt lệnh"),
            ("cooldownSeconds", 60, "number", 5.0, 3600.0, "Thời gian giãn cách (cooldown) giữa các lệnh"),
            ("maxConsecutiveLosses", 3, "number", 1.0, 10.0, "Ngưỡng số lệnh thua liên tiếp để kích hoạt ngắt mạch Circuit Breaker"),
        ]

        for key, val, vtype, min_v, max_v, desc in risk_defaults:
            existing = conn.execute(
                "SELECT id FROM system_default_config WHERE category = 'risk' AND key = ?",
                (key,),
            ).fetchone()
            if not existing:
                conn.execute(
                    """
                    INSERT INTO system_default_config (id, category, key, value, value_type, min_val, max_val, description, updated_by_admin_id, updated_at)
                    VALUES (?, 'risk', ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (str(uuid.uuid4()), key, json.dumps(val), vtype, min_v, max_v, desc, admin_id, now_str),
                )

        # Quant Strategy Defaults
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

        # Override from existing file if available
        if QUANT_CONFIG_FILE.exists():
            try:
                with open(QUANT_CONFIG_FILE, "r", encoding="utf-8") as f:
                    q_data = json.load(f)
                    if "parameters" in q_data:
                        strategy_params.update(q_data["parameters"])
            except Exception as exc:
                logger.warning("Could not load quant config file for seed: %s", exc)

        for s_key, s_val in strategy_params.items():
            existing = conn.execute(
                "SELECT id FROM system_default_config WHERE category = 'strategy' AND key = ?",
                (s_key,),
            ).fetchone()
            if not existing:
                conn.execute(
                    """
                    INSERT INTO system_default_config (id, category, key, value, value_type, description, updated_by_admin_id, updated_at)
                    VALUES (?, 'strategy', ?, ?, 'number', 'Tham số thuật toán định lượng quant', ?, ?)
                    """,
                    (str(uuid.uuid4()), s_key, json.dumps(s_val), admin_id, now_str),
                )

        # LLM Defaults
        llm_defaults = [
            ("activeProvider", "anthropic", "string", "Nhà cung cấp LLM mặc định (anthropic, gemini, openai, deepseek)"),
            ("modelName", "claude-3-7-sonnet-latest", "string", "Tên model LLM mặc định cho phân tích thị trường"),
            ("temperature", 0.2, "number", "Độ ngẫu nhiên nhiệt độ (0.0 - 1.0)"),
            ("maxTokens", 4096, "number", "Giới hạn token phản hồi tối đa"),
        ]
        for l_key, l_val, l_vtype, l_desc in llm_defaults:
            existing = conn.execute(
                "SELECT id FROM system_default_config WHERE category = 'llm' AND key = ?",
                (l_key,),
            ).fetchone()
            if not existing:
                conn.execute(
                    """
                    INSERT INTO system_default_config (id, category, key, value, value_type, description, updated_by_admin_id, updated_at)
                    VALUES (?, 'llm', ?, ?, ?, ?, ?, ?)
                    """,
                    (str(uuid.uuid4()), l_key, json.dumps(l_val), l_vtype, l_desc, admin_id, now_str),
                )

        # 3. Seed Existing Closed Trades into Database once if not already imported
        trades_marker = conn.execute(
            "SELECT id FROM system_default_config WHERE category = ? AND key = ?",
            (_QUANT_IMPORT_MARKER_CATEGORY, "closedTradesSeedImported"),
        ).fetchone()

        trades_count = conn.execute("SELECT COUNT(*) as count FROM trades").fetchone()["count"]
        if not trades_marker and trades_count == 0 and CLOSED_TRADES_FILE.exists():
            try:
                with open(CLOSED_TRADES_FILE, "r", encoding="utf-8") as f:
                    trades_list = json.load(f)
                    if isinstance(trades_list, list):
                        for t in trades_list[:100]:  # Seed up to 100 closed trades for rich analytics
                            trade_id = t.get("id") or str(uuid.uuid4())
                            symbol = t.get("symbol", "BTCUSDT")
                            side = t.get("direction", "LONG")
                            entry_p = float(t.get("entryPrice", 0.0))
                            exit_p = float(t.get("exitPrice", entry_p))
                            leverage = int(t.get("leverage", 10))
                            margin_usd = float(t.get("marginUsd", 50.0))
                            pnl = float(t.get("realizedPnlUsd", t.get("pnl", 0.0)))
                            roi_pct = float(t.get("realizedPnlPct", t.get("pnlPct", 0.0)))
                            status = t.get("status", "CLOSED_TP")
                            opened_at = int(t.get("openedAt", 1725440000000))
                            closed_at = int(t.get("closedAt", opened_at + 3600000))
                            close_reason = t.get("closeReason")
                            kaufman_er = float(t.get("kaufmanEr", 0.4))
                            rsi = float(t.get("rsi", 50.0))
                            market_regime = t.get("marketRegime", "TREND")
                            market_score = float(t.get("marketScore", 70.0))
                            strategy = t.get("strategy", "KAMA Scalping")

                            conn.execute(
                                """
                                INSERT OR IGNORE INTO trades (
                                    id, user_id, symbol, side, entry_price, exit_price, leverage, margin_usd,
                                    pnl, roi_pct, opened_at, closed_at, status, close_reason,
                                    kaufman_er, rsi, market_regime, market_score, strategy
                                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                                """,
                                (
                                    trade_id, admin_id, symbol, side, entry_p, exit_p, leverage, margin_usd,
                                    pnl, roi_pct, opened_at, closed_at, status, close_reason,
                                    kaufman_er, rsi, market_regime, market_score, strategy
                                ),
                            )
                        logger.info("Successfully imported %d closed trades into SQLite trades table.", min(len(trades_list), 100))
            except Exception as exc:
                logger.warning("Failed to seed closed trades into DB: %s", exc)

        # Mark that initial seed check has completed so clearing history is permanent
        if not trades_marker:
            conn.execute(
                """
                INSERT INTO system_default_config (id, category, key, value, value_type, description, updated_by_admin_id, updated_at)
                VALUES (?, ?, 'closedTradesSeedImported', 'true', 'string', 'One-time initial closed trades seed completed', ?, ?)
                """,
                (str(uuid.uuid4()), _QUANT_IMPORT_MARKER_CATEGORY, admin_id, now_str),
            )
