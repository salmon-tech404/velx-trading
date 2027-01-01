"""Two-tier quant configuration tests: user override on top of system default.

Guards the Phase 2 cutover where /api/strategy/config stopped reading a shared
JSON file and started resolving per account. The live trading engine polls this
endpoint, so the response contract and the isolation between accounts both
matter.
"""

from __future__ import annotations

import os
import sys
import uuid
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# STRICT TEST ISOLATION: never touch the production Supabase instance.
os.environ["DB_ENGINE"] = "sqlite"
os.environ["SQLITE_DB_PATH"] = str(BACKEND_DIR / "data" / "test_strategy_config.db")

from src.api.strategy_config_routes import DEFAULT_PARAMETERS, router as strategy_router
from src.auth.dependencies import get_current_user
from src.db.connection import get_db
from src.db.migrations import run_migrations
from src.db.seed_data import QUANT_STRATEGY_CATEGORY

USER_A = {"id": "", "email": "trader-a@test.local", "role": "user", "is_active": True}
USER_B = {"id": "", "email": "trader-b@test.local", "role": "user", "is_active": True}
ADMIN = {"id": "", "email": "cfg-admin@test.local", "role": "admin", "is_active": True}


def _ensure_user(account: dict) -> None:
    """Create the account if missing; user_config rows reference users(id)."""
    with get_db() as conn:
        row = conn.execute("SELECT id FROM users WHERE email = ?", (account["email"],)).fetchone()
        if row:
            account["id"] = row["id"]
            return
        account["id"] = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO users (id, email, password_hash, role, is_active, email_verified, created_at)
            VALUES (?, ?, 'x', ?, 1, 1, '2026-01-01T00:00:00+00:00')
            """,
            (account["id"], account["email"], account["role"]),
        )


@pytest.fixture(autouse=True)
def setup_db():
    run_migrations()
    for account in (USER_A, USER_B, ADMIN):
        _ensure_user(account)
    yield
    # Leave system defaults as the suite found them.
    with get_db() as conn:
        for account in (USER_A, USER_B, ADMIN):
            conn.execute(
                "DELETE FROM user_config WHERE user_id = ? AND category = ?",
                (account["id"], QUANT_STRATEGY_CATEGORY),
            )


def _client(account: dict | None) -> TestClient:
    app = FastAPI()
    app.include_router(strategy_router)
    if account is not None:
        app.dependency_overrides[get_current_user] = lambda: account
    return TestClient(app)


def test_anonymous_caller_is_rejected():
    resp = _client(None).get("/api/strategy/config")
    assert resp.status_code == 401


def test_response_contract_is_preserved():
    """The trading engine reads version/updatedAt/hash/parameters."""
    resp = _client(USER_A).get("/api/strategy/config")
    assert resp.status_code == 200
    body = resp.json()
    for field in ("version", "updatedAt", "hash", "parameters"):
        assert field in body, f"missing {field}"
    assert set(body["parameters"].keys()) == set(DEFAULT_PARAMETERS.keys())


def test_user_override_wins_over_system_default():
    client = _client(USER_A)
    baseline = client.get("/api/strategy/config").json()["parameters"]["maxSlots"]

    resp = client.put("/api/strategy/config", json={"parameters": {"maxSlots": baseline + 2}})
    assert resp.status_code == 200
    assert resp.json()["parameters"]["maxSlots"] == baseline + 2

    assert client.get("/api/strategy/config").json()["parameters"]["maxSlots"] == baseline + 2


def test_user_override_does_not_leak_to_other_accounts():
    """Core multi-tenant guarantee: one trader's tuning must not move another's."""
    client_a = _client(USER_A)
    baseline = client_a.get("/api/strategy/config").json()["parameters"]["marginPerTrade"]

    client_a.put("/api/strategy/config", json={"parameters": {"marginPerTrade": baseline + 25}})

    other = _client(USER_B).get("/api/strategy/config").json()["parameters"]["marginPerTrade"]
    assert other == baseline, "User B must still see the system default"


def test_admin_write_updates_system_default_for_everyone():
    admin_client = _client(ADMIN)
    baseline = admin_client.get("/api/strategy/config").json()["parameters"]["antiKnifeScore"]
    new_value = baseline + 3

    resp = admin_client.put("/api/strategy/config", json={"parameters": {"antiKnifeScore": new_value}})
    assert resp.status_code == 200

    try:
        seen_by_user = _client(USER_B).get("/api/strategy/config").json()["parameters"]["antiKnifeScore"]
        assert seen_by_user == new_value
    finally:
        admin_client.put("/api/strategy/config", json={"parameters": {"antiKnifeScore": baseline}})


def test_user_reset_falls_back_to_system_default():
    client = _client(USER_A)
    baseline = client.get("/api/strategy/config").json()["parameters"]["scalpTp"]

    client.put("/api/strategy/config", json={"parameters": {"scalpTp": baseline + 5}})
    assert client.get("/api/strategy/config").json()["parameters"]["scalpTp"] == baseline + 5

    resp = client.post("/api/strategy/config/reset")
    assert resp.status_code == 200
    assert resp.json()["parameters"]["scalpTp"] == baseline


def test_unknown_keys_are_ignored_and_types_coerced():
    client = _client(USER_A)
    resp = client.put(
        "/api/strategy/config",
        json={"parameters": {"maxSlots": "7", "notARealParameter": 123}},
    )
    assert resp.status_code == 200
    params = resp.json()["parameters"]
    assert params["maxSlots"] == 7 and isinstance(params["maxSlots"], int)
    assert "notARealParameter" not in params


def test_payload_without_known_keys_is_rejected():
    resp = _client(USER_A).put("/api/strategy/config", json={"parameters": {"bogus": 1}})
    assert resp.status_code == 400
