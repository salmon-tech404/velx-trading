"""Centralized API Key Management Service for Vibe Trading.

Rules & Priority:
1. Priority 1: User input persisted in `backend/data/api_keys.json`.
2. Priority 2: Fallback to `.env` file(s) or system environment variables (os.environ).
3. Canonical standardized key names across the entire application.
"""

from __future__ import annotations

import json
import logging
import os
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent
DATA_DIR = BACKEND_DIR / "data"
KEYS_JSON_FILE = DATA_DIR / "api_keys.json"
BACKEND_ENV_FILE = BACKEND_DIR / ".env"
ROOT_ENV_FILE = ROOT_DIR / ".env"

# Standardized Canonical Keys & Metadata
CANONICAL_KEYS: Dict[str, Dict[str, Any]] = {
    "BINANCE_SQUARE_API_KEY": {
        "category": "square",
        "label": "Binance Square Creator API Key",
        "aliases": ["SQUARE_API_KEY", "BINANCE_SQUARE_KEY", "square_api_key", "squareApiKey"],
        "description": "API Key for Binance Square Creator OpenAPI publishing.",
    },
    "BINANCE_CREATOR_ID": {
        "category": "square",
        "label": "Binance Creator ID / Handle",
        "aliases": ["CREATOR_ID", "creator_id", "creatorId", "BINANCE_CREATOR"],
        "description": "Creator username handle (e.g. @your_creator_id) for Square publishing attribution.",
    },
    "GEMINI_API_KEY": {
        "category": "llm",
        "label": "Google Gemini API Key",
        "aliases": ["GOOGLE_API_KEY", "qa-llm-key-gemini"],
        "description": "API Key for Google Gemini models via Google AI Studio.",
    },
    "DEEPSEEK_API_KEY": {
        "category": "llm",
        "label": "DeepSeek API Key",
        "aliases": ["qa-llm-key-deepseek"],
        "description": "API Key for DeepSeek V3 / R1 reasoning models.",
    },
    "OPENAI_API_KEY": {
        "category": "llm",
        "label": "OpenAI API Key",
        "aliases": ["qa-llm-key-openai"],
        "description": "API Key for OpenAI GPT-4o / GPT-4o Mini models.",
    },
    "ANTHROPIC_API_KEY": {
        "category": "llm",
        "label": "Anthropic API Key",
        "aliases": ["CLAUDE_API_KEY", "qa-llm-key-anthropic"],
        "description": "API Key for Anthropic Claude 3.5 models.",
    },
    "BINANCE_API_KEY": {
        "category": "binance_mainnet",
        "label": "Binance Live API Key",
        "aliases": ["API_KEY", "BINANCE_LIVE_API_KEY"],
        "description": "API Key for Binance Live Futures / Spot Trading.",
    },
    "BINANCE_API_SECRET": {
        "category": "binance_mainnet",
        "label": "Binance Live API Secret",
        "aliases": ["BINANCE_SECRET_KEY", "SECRECT_KEY", "SECRET_KEY"],
        "description": "API Secret for Binance Live Futures / Spot Trading.",
    },
    "BINANCE_TESTNET_API_KEY": {
        "category": "binance_testnet",
        "label": "Binance Testnet API Key",
        "aliases": ["TESTNET_API_KEY"],
        "description": "API Key for Binance Futures Testnet simulation.",
    },
    "BINANCE_TESTNET_API_SECRET": {
        "category": "binance_testnet",
        "label": "Binance Testnet API Secret",
        "aliases": ["BINANCE_TESTNET_SECRET_KEY", "TESTNET_API_SECRET"],
        "description": "API Secret for Binance Futures Testnet simulation.",
    },
    "TELEGRAM_BOT_TOKEN": {
        "category": "notifications",
        "label": "Telegram Bot Token",
        "aliases": ["TG_BOT_TOKEN"],
        "description": "Bot token for instant trade alerts on Telegram.",
    },
}

# Mapping provider name to canonical LLM key
LLM_PROVIDER_KEY_MAP: Dict[str, str] = {
    "gemini": "GEMINI_API_KEY",
    "deepseek": "DEEPSEEK_API_KEY",
    "openai": "OPENAI_API_KEY",
    "anthropic": "ANTHROPIC_API_KEY",
}


def mask_secret(value: str) -> str:
    """Mask a secret value for safe UI presentation (e.g. sk-***1234)."""
    val = (value or "").strip()
    if not val:
        return ""
    if len(val) <= 8:
        return "******"
    return f"{val[:4]}...{val[-4:]}"


def normalize_key_name(raw_name: str) -> str:
    """Normalize any key alias to its standardized canonical name."""
    clean = raw_name.strip()
    if clean in CANONICAL_KEYS:
        return clean

    upper_clean = clean.upper().replace("-", "_")
    if upper_clean in CANONICAL_KEYS:
        return upper_clean

    # Search in aliases
    for canonical, meta in CANONICAL_KEYS.items():
        aliases = meta.get("aliases", [])
        if clean in aliases or upper_clean in [a.upper().replace("-", "_") for a in aliases]:
            return canonical

    return upper_clean


class KeyManager:
    """Singleton service for managing and resolving all application API keys."""

    def __init__(self, json_path: Optional[Path] = None, env_files: Optional[List[Path]] = None):
        self._json_path = json_path or KEYS_JSON_FILE
        self._env_files = env_files if env_files is not None else [ROOT_ENV_FILE, BACKEND_ENV_FILE]
        self._lock = threading.Lock()
        self._ensure_json_file()

    def _ensure_json_file(self) -> None:
        """Ensure data directory and api_keys.json exist."""
        try:
            self._json_path.parent.mkdir(parents=True, exist_ok=True)
            if not self._json_path.exists():
                self._json_path.write_text("{}", encoding="utf-8")
        except Exception as exc:
            logger.warning("Failed to initialize api_keys.json: %s", exc)

    def _read_json_keys(self) -> Dict[str, str]:
        """Read active user-entered keys from api_keys.json."""
        if not self._json_path.exists():
            return {}
        try:
            with open(self._json_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    # Canonicalize stored keys
                    return {normalize_key_name(k): str(v).strip() for k, v in data.items() if str(v).strip()}
        except Exception as exc:
            logger.error("Error reading %s: %s", self._json_path, exc)
        return {}

    def _read_env_keys(self) -> Dict[str, str]:
        """Read keys directly from .env files (live disk read).
        Falls back to os.environ only if no .env file exists (e.g. Docker environment).
        """
        res: Dict[str, str] = {}
        has_env_file = any(ef.exists() for ef in self._env_files)

        # 1. Read directly from .env files on disk for real-time reactivity
        if has_env_file:
            for env_file in self._env_files:
                if env_file.exists():
                    try:
                        for line in env_file.read_text(encoding="utf-8").splitlines():
                            line = line.strip()
                            if not line or line.startswith("#") or "=" not in line:
                                continue
                            k, v = line.split("=", 1)
                            k = k.strip()
                            if k.lower().startswith("export "):
                                k = k[7:].strip()
                            v = v.strip().strip("'\"")
                            if k and v:
                                canon = normalize_key_name(k)
                                res[canon] = v
                    except Exception as exc:
                        logger.warning("Error reading %s: %s", env_file, exc)
        else:
            # 2. Only fallback to os.environ when running in container without .env file
            for canon, meta in CANONICAL_KEYS.items():
                val = os.getenv(canon, "").strip()
                if val:
                    res[canon] = val
                else:
                    for alias in meta.get("aliases", []):
                        alias_val = os.getenv(alias, "").strip()
                        if alias_val:
                            res[canon] = alias_val
                            break

        return res

    def get_key(self, key_name: str) -> str:
        """Resolve an API key following the strict 2-tier priority:
        1. User Input JSON (`backend/data/api_keys.json`)
        2. Fallback to `.env` / `os.environ`
        """
        canonical = normalize_key_name(key_name)
        with self._lock:
            # Priority 1: User input in JSON
            json_keys = self._read_json_keys()
            if canonical in json_keys and json_keys[canonical]:
                return json_keys[canonical]

            # Priority 2: .env file / environment variables
            env_keys = self._read_env_keys()
            if canonical in env_keys and env_keys[canonical]:
                return env_keys[canonical]

        return ""

    def get_key_with_metadata(self, key_name: str) -> Tuple[str, str]:
        """Resolve a key and return (value, source).
        source is 'json' | 'env' | 'none'.
        """
        canonical = normalize_key_name(key_name)
        with self._lock:
            json_keys = self._read_json_keys()
            if canonical in json_keys and json_keys[canonical]:
                return json_keys[canonical], "json"

            env_keys = self._read_env_keys()
            if canonical in env_keys and env_keys[canonical]:
                return env_keys[canonical], "env"

        return "", "none"

    def get_llm_key(self, provider: str) -> str:
        """Get API key for an LLM provider (gemini, deepseek, openai, anthropic)."""
        clean_prov = provider.lower().strip()
        canonical_key = LLM_PROVIDER_KEY_MAP.get(clean_prov, f"{clean_prov.upper()}_API_KEY")
        return self.get_key(canonical_key)

    def get_all_keys_status(self, include_raw: bool = False) -> Dict[str, Any]:
        """Get status of all canonical keys with source and masked values."""
        with self._lock:
            json_keys = self._read_json_keys()
            env_keys = self._read_env_keys()

            result: Dict[str, Any] = {}
            for canon, meta in CANONICAL_KEYS.items():
                val = ""
                source = "none"

                if canon in json_keys and json_keys[canon]:
                    val = json_keys[canon]
                    source = "json"
                elif canon in env_keys and env_keys[canon]:
                    val = env_keys[canon]
                    source = "env"

                is_configured = bool(val)
                item: Dict[str, Any] = {
                    "key_name": canon,
                    "label": meta["label"],
                    "category": meta["category"],
                    "description": meta["description"],
                    "is_configured": is_configured,
                    "source": source,
                    "masked_value": mask_secret(val),
                }
                if include_raw:
                    item["value"] = val

                result[canon] = item

            return result

    def save_keys(self, new_keys: Dict[str, str]) -> Dict[str, Any]:
        """Save user-provided keys to api_keys.json (Priority 1) and sync runtime os.environ."""
        with self._lock:
            self._ensure_json_file()
            current = self._read_json_keys()

            for raw_k, raw_v in new_keys.items():
                canon = normalize_key_name(raw_k)
                clean_v = str(raw_v or "").strip()
                if clean_v:
                    current[canon] = clean_v
                    # Synchronize to os.environ for immediate visibility across background tasks
                    os.environ[canon] = clean_v
                elif canon in current:
                    # An explicit empty string removes the key from JSON (allowing fallback to .env)
                    del current[canon]

            # Write atomically
            try:
                tmp_path = self._json_path.with_suffix(".tmp")
                with open(tmp_path, "w", encoding="utf-8") as f:
                    json.dump(current, f, indent=2, ensure_ascii=False)
                tmp_path.replace(self._json_path)
            except Exception as exc:
                logger.error("Failed to write to %s: %s", self._json_path, exc)
                raise

        return self.get_all_keys_status()

    def delete_key(self, key_name: str) -> bool:
        """Remove a key from api_keys.json so it falls back to .env."""
        canon = normalize_key_name(key_name)
        with self._lock:
            current = self._read_json_keys()
            if canon in current:
                del current[canon]
                os.environ.pop(canon, None)
                for alias in CANONICAL_KEYS.get(canon, {}).get("aliases", []):
                    os.environ.pop(alias, None)
                try:
                    with open(self._json_path, "w", encoding="utf-8") as f:
                        json.dump(current, f, indent=2, ensure_ascii=False)
                    return True
                except Exception as exc:
                    logger.error("Failed to delete key %s from %s: %s", canon, self._json_path, exc)
        return False

    def get_square_studio_keys_readiness(self) -> Dict[str, Any]:
        """Evaluate key readiness for Binance Square Studio.
        Required keys:
        1. BINANCE_SQUARE_API_KEY (non-empty)
        2. BINANCE_CREATOR_ID (non-empty)
        3. LLM Key: At least one of GEMINI_API_KEY or DEEPSEEK_API_KEY (non-empty)
        """
        sq_key_val, sq_key_src = self.get_key_with_metadata("BINANCE_SQUARE_API_KEY")
        creator_val, creator_src = self.get_key_with_metadata("BINANCE_CREATOR_ID")
        gemini_val, gemini_src = self.get_key_with_metadata("GEMINI_API_KEY")
        deepseek_val, deepseek_src = self.get_key_with_metadata("DEEPSEEK_API_KEY")

        has_square_key = bool(sq_key_val and sq_key_val.strip())
        has_creator_id = bool(creator_val and creator_val.strip())
        has_gemini = bool(gemini_val and gemini_val.strip())
        has_deepseek = bool(deepseek_val and deepseek_val.strip())
        has_llm = has_gemini or has_deepseek

        is_ready = has_square_key and has_creator_id and has_llm

        missing_keys: List[str] = []
        if not has_square_key:
            missing_keys.append("BINANCE_SQUARE_API_KEY")
        if not has_creator_id:
            missing_keys.append("BINANCE_CREATOR_ID")
        if not has_llm:
            missing_keys.append("LLM_KEY (GEMINI hoặc DEEPSEEK)")

        available_llms = []
        if has_gemini:
            available_llms.append(f"Gemini ({gemini_src})")
        if has_deepseek:
            available_llms.append(f"DeepSeek ({deepseek_src})")

        return {
            "is_ready": is_ready,
            "status_text": "Ready" if is_ready else "Not Ready",
            "has_square_key": has_square_key,
            "has_creator_id": has_creator_id,
            "has_gemini": has_gemini,
            "has_deepseek": has_deepseek,
            "has_llm": has_llm,
            "available_llms": available_llms,
            "keys": {
                "BINANCE_SQUARE_API_KEY": {
                    "is_configured": has_square_key,
                    "source": sq_key_src,
                    "masked": mask_secret(sq_key_val),
                },
                "BINANCE_CREATOR_ID": {
                    "is_configured": has_creator_id,
                    "source": creator_src,
                    "value": creator_val if has_creator_id else "",
                },
                "GEMINI_API_KEY": {
                    "is_configured": has_gemini,
                    "source": gemini_src,
                    "masked": mask_secret(gemini_val),
                },
                "DEEPSEEK_API_KEY": {
                    "is_configured": has_deepseek,
                    "source": deepseek_src,
                    "masked": mask_secret(deepseek_val),
                },
            },
            "missing_keys": missing_keys,
            "message": (
                f"Tất cả key cần thiết đã sẵn sàng ({', '.join(available_llms)})."
                if is_ready
                else f"Chưa sẵn sàng. Còn thiếu: {', '.join(missing_keys)}"
            ),
        }


# Global singleton instance
key_manager = KeyManager()
