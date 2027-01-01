"""Tests for centralized KeyManager service (two-tier resolution: JSON priority 1, .env priority 2)."""

import json
import os
import tempfile
from pathlib import Path
import pytest

from src.services.key_manager import KeyManager, normalize_key_name, mask_secret


def test_normalize_key_name():
    """Verify alias normalization to canonical keys."""
    assert normalize_key_name("BINANCE_SQUARE_API_KEY") == "BINANCE_SQUARE_API_KEY"
    assert normalize_key_name("square_api_key") == "BINANCE_SQUARE_API_KEY"
    assert normalize_key_name("squareApiKey") == "BINANCE_SQUARE_API_KEY"
    assert normalize_key_name("GOOGLE_API_KEY") == "GEMINI_API_KEY"
    assert normalize_key_name("qa-llm-key-gemini") == "GEMINI_API_KEY"
    assert normalize_key_name("qa-llm-key-deepseek") == "DEEPSEEK_API_KEY"
    assert normalize_key_name("qa-llm-key-openai") == "OPENAI_API_KEY"
    assert normalize_key_name("qa-llm-key-anthropic") == "ANTHROPIC_API_KEY"
    assert normalize_key_name("BINANCE_SECRET_KEY") == "BINANCE_API_SECRET"


def test_mask_secret():
    assert mask_secret("") == ""
    assert mask_secret("1234") == "******"
    assert mask_secret("sk-1234567890abcdef") == "sk-1...cdef"


def test_key_manager_two_tier_priority(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Verify JSON file priority 1 overrides .env / os.environ (priority 2)."""
    json_file = tmp_path / "api_keys.json"
    env_file = tmp_path / ".env"
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    # 1. Initially both empty
    mgr = KeyManager(json_path=json_file, env_files=[env_file])
    assert mgr.get_key("GEMINI_API_KEY") == ""
    val, source = mgr.get_key_with_metadata("GEMINI_API_KEY")
    assert val == ""
    assert source == "none"

    # 2. Add to .env file (priority 2)
    env_file.write_text("GEMINI_API_KEY=env-gemini-secret-12345\n", encoding="utf-8")
    val, source = mgr.get_key_with_metadata("GEMINI_API_KEY")
    assert val == "env-gemini-secret-12345"
    assert source == "env"

    # 3. User saves to JSON (priority 1)
    mgr.save_keys({"GEMINI_API_KEY": "user-json-gemini-99999"})
    val, source = mgr.get_key_with_metadata("GEMINI_API_KEY")
    assert val == "user-json-gemini-99999"
    assert source == "json"

    # 4. Delete from JSON -> falls back to .env file (priority 2)
    assert mgr.delete_key("GEMINI_API_KEY") is True
    val, source = mgr.get_key_with_metadata("GEMINI_API_KEY")
    assert val == "env-gemini-secret-12345"
    assert source == "env"


def test_key_manager_get_llm_key(tmp_path: Path):
    json_file = tmp_path / "api_keys.json"
    mgr = KeyManager(json_path=json_file)

    mgr.save_keys({
        "DEEPSEEK_API_KEY": "sk-deepseek-test-999",
        "BINANCE_SQUARE_API_KEY": "sq-test-creator-key",
    })

    assert mgr.get_llm_key("deepseek") == "sk-deepseek-test-999"
    assert mgr.get_key("BINANCE_SQUARE_API_KEY") == "sq-test-creator-key"


def test_square_studio_keys_readiness(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("BINANCE_SQUARE_API_KEY", raising=False)
    monkeypatch.delenv("BINANCE_CREATOR_ID", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    json_file = tmp_path / "api_keys.json"
    env_file = tmp_path / ".env"
    env_file.write_text(
        "BINANCE_SQUARE_API_KEY=test-sq-key-123\n"
        "BINANCE_CREATOR_ID=@TestCreator\n",
        encoding="utf-8"
    )

    mgr = KeyManager(json_path=json_file, env_files=[env_file])
    
    # Missing LLM key initially
    res = mgr.get_square_studio_keys_readiness()
    assert res["is_ready"] is False
    assert res["has_square_key"] is True
    assert res["has_creator_id"] is True
    assert res["has_llm"] is False

    # Provide Gemini key in JSON
    mgr.save_keys({"GEMINI_API_KEY": "gemini-test-secret-key"})
    res2 = mgr.get_square_studio_keys_readiness()
    assert res2["is_ready"] is True
    assert res2["status_text"] == "Ready"
    assert res2["has_gemini"] is True
    assert res2["has_llm"] is True
    assert res2["keys"]["GEMINI_API_KEY"]["source"] == "json"
    assert res2["keys"]["BINANCE_SQUARE_API_KEY"]["source"] == "env"
