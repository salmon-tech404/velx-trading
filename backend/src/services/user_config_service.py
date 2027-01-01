"""Service for managing user custom configurations, system defaults, and encrypted exchange keys."""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from src.auth.crypto import decrypt_secret, encrypt_secret, mask_key
from src.db.connection import get_db

logger = logging.getLogger(__name__)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class UserConfigService:
    @staticmethod
    def get_system_defaults(category: Optional[str] = None) -> Dict[str, Any]:
        """Fetch system default configurations."""
        with get_db() as conn:
            query = "SELECT category, key, value, value_type, min_val, max_val, description FROM system_default_config"
            params: List[Any] = []
            if category:
                query += " WHERE category = ?"
                params.append(category)

            rows = conn.execute(query, tuple(params)).fetchall()
            result: Dict[str, Any] = {}
            for r in rows:
                cat = r["category"]
                if cat not in result:
                    result[cat] = {}
                try:
                    val = json.loads(r["value"])
                except Exception:
                    val = r["value"]
                result[cat][r["key"]] = val
            return result.get(category, {}) if category else result

    @classmethod
    def get_resolved_config(cls, user_id: Optional[str], category: str) -> Dict[str, Any]:
        """Get effective configuration by merging user overrides on top of system defaults."""
        defaults = cls.get_system_defaults(category)
        if not user_id:
            return defaults

        with get_db() as conn:
            rows = conn.execute(
                "SELECT key, value FROM user_config WHERE user_id = ? AND category = ?",
                (user_id, category),
            ).fetchall()
            overrides = {}
            for r in rows:
                try:
                    overrides[r["key"]] = json.loads(r["value"])
                except Exception:
                    overrides[r["key"]] = r["value"]

        resolved = defaults.copy()
        resolved.update(overrides)
        return resolved

    @classmethod
    def set_user_config(cls, user_id: str, category: str, key: str, value: Any) -> None:
        """Save a single user configuration override."""
        now_str = utc_now()
        val_json = json.dumps(value)
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO user_config (id, user_id, category, key, value, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, category, key) DO UPDATE SET
                    value = excluded.value,
                    updated_at = excluded.updated_at
                """,
                (str(uuid.uuid4()), user_id, category, key, val_json, now_str),
            )

    @classmethod
    def reset_user_config(cls, user_id: str, category: str) -> None:
        """Clear all user overrides for a category so it reverts to system defaults."""
        with get_db() as conn:
            conn.execute(
                "DELETE FROM user_config WHERE user_id = ? AND category = ?",
                (user_id, category),
            )

    @classmethod
    def migrate_guest_data(cls, user_id: str, guest_data: Dict[str, Any]) -> int:
        """Migrate localStorage values into user_config."""
        migrated_count = 0
        mapping = {
            "qa-margin-trade": ("risk", "marginPerTradeUsd"),
            "qa-max-positions": ("risk", "maxOpenPositions"),
            "qa-default-leverage": ("risk", "defaultLeverage"),
            "qa-min-score": ("risk", "minSetupScore"),
            "qa-cooldown-seconds": ("risk", "cooldownSeconds"),
            "qa-max-consec-losses": ("risk", "maxConsecutiveLosses"),
            "qa-watchlist": ("strategy", "watchlist"),
            "qa-bot-strategy-mode": ("strategy", "strategyMode"),
        }

        for local_key, (cat, target_key) in mapping.items():
            if local_key in guest_data and guest_data[local_key] is not None:
                cls.set_user_config(user_id, cat, target_key, guest_data[local_key])
                migrated_count += 1

        return migrated_count

    # User API Keys (Binance Encrypted at Rest)
    @staticmethod
    def get_user_exchange_keys(
        user_id: str,
        exchange: str = "binance",
        is_admin: bool = False,
    ) -> Dict[str, Any]:
        """Fetch masked keys for display in UI, with operator .env fallback for admins."""
        with get_db() as conn:
            rows = conn.execute(
                "SELECT mode, api_key_encrypted, created_at, updated_at FROM user_api_keys WHERE user_id = ? AND exchange = ?",
                (user_id, exchange),
            ).fetchall()
            res = {
                "testnet": {"configured": False, "maskedKey": ""},
                "mainnet": {"configured": False, "maskedKey": ""},
            }
            for r in rows:
                mode = r["mode"]
                plain_key = decrypt_secret(r["api_key_encrypted"])
                res[mode] = {
                    "configured": True,
                    "maskedKey": mask_key(plain_key),
                    "updatedAt": r["updated_at"],
                }

            if is_admin:
                from src.services.key_manager import key_manager
                # Testnet fallback check
                if not res["testnet"]["configured"]:
                    tk = (key_manager.get_key("BINANCE_TESTNET_API_KEY") or key_manager.get_key("BINANCE_API_KEY") or "").strip()
                    ts = (key_manager.get_key("BINANCE_TESTNET_API_SECRET") or key_manager.get_key("BINANCE_API_SECRET") or "").strip()
                    if tk and ts:
                        res["testnet"] = {
                            "configured": True,
                            "maskedKey": mask_key(tk) if len(tk) >= 8 else "env:operator",
                            "updatedAt": "env:operator",
                        }
                # Mainnet fallback check
                if not res["mainnet"]["configured"]:
                    mk = (key_manager.get_key("BINANCE_API_KEY") or "").strip()
                    ms = (key_manager.get_key("BINANCE_API_SECRET") or "").strip()
                    if mk and ms:
                        res["mainnet"] = {
                            "configured": True,
                            "maskedKey": mask_key(mk) if len(mk) >= 8 else "env:operator",
                            "updatedAt": "env:operator",
                        }

            return res

    @staticmethod
    def save_user_exchange_keys(
        user_id: str,
        mode: str,
        api_key: str,
        api_secret: str,
        exchange: str = "binance",
    ) -> None:
        """Encrypt and save API key and secret for a user."""
        enc_key = encrypt_secret(api_key.strip())
        enc_secret = encrypt_secret(api_secret.strip())
        now_str = utc_now()

        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO user_api_keys (id, user_id, exchange, mode, api_key_encrypted, api_secret_encrypted, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, exchange, mode) DO UPDATE SET
                    api_key_encrypted = excluded.api_key_encrypted,
                    api_secret_encrypted = excluded.api_secret_encrypted,
                    updated_at = excluded.updated_at
                """,
                (str(uuid.uuid4()), user_id, exchange, mode, enc_key, enc_secret, now_str, now_str),
            )

    @staticmethod
    def get_decrypted_exchange_keys(
        user_id: str,
        mode: str = "testnet",
        exchange: str = "binance",
    ) -> Tuple[Optional[str], Optional[str]]:
        """Retrieve decrypted keys for server-side trade execution (NEVER sent to client)."""
        with get_db() as conn:
            row = conn.execute(
                "SELECT api_key_encrypted, api_secret_encrypted FROM user_api_keys WHERE user_id = ? AND exchange = ? AND mode = ?",
                (user_id, exchange, mode),
            ).fetchone()
            if not row:
                return None, None
            return decrypt_secret(row["api_key_encrypted"]), decrypt_secret(row["api_secret_encrypted"])


user_config_service = UserConfigService()
