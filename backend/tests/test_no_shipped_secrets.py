"""The repository must not ship usable credentials (see src/auth/secret_store.py)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from src.auth import secret_store

BACKEND_DIR = Path(__file__).resolve().parent.parent


@pytest.fixture
def clean_env(monkeypatch, tmp_path):
    for name in ("DEMO_SECRET", "DB_ENGINE", "DB_REQUIRE_POSTGRES", "DATABASE_URL", "DIRECT_URL", "ADMIN_EMAIL", "ADMIN_PASSWORD"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(secret_store, "SECRETS_DIR", tmp_path / ".secrets")
    return monkeypatch


def test_environment_value_wins(clean_env):
    clean_env.setenv("DEMO_SECRET", "from-env")
    assert secret_store.resolve_secret("DEMO_SECRET", lambda: "generated") == "from-env"
    assert not secret_store.SECRETS_DIR.exists()


def test_local_secret_is_generated_once_and_reused(clean_env):
    assert secret_store.resolve_secret("DEMO_SECRET", lambda: "first") == "first"
    assert secret_store.resolve_secret("DEMO_SECRET", lambda: "second") == "first"


@pytest.mark.parametrize("name,value", [("DB_REQUIRE_POSTGRES", "true"), ("DATABASE_URL", "postgresql://db.example.com/app")])
def test_shared_database_requires_an_explicit_secret(clean_env, name, value):
    clean_env.setenv(name, value)
    with pytest.raises(RuntimeError, match="DEMO_SECRET is not set"):
        secret_store.resolve_secret("DEMO_SECRET", lambda: "generated")


def test_first_admin_password_is_random_and_shown(clean_env, capsys):
    email, first = secret_store.initial_admin_credentials()
    _, second = secret_store.initial_admin_credentials()
    assert email == "admin@example.com"
    assert first != second and len(first) >= 16
    assert first in capsys.readouterr().err


def test_tracked_square_config_has_no_credentials():
    config = json.loads((BACKEND_DIR / "data" / "square_studio_config.json").read_text(encoding="utf-8"))
    assert config["square_api_key"] == "" and config["creator_id"] == ""
