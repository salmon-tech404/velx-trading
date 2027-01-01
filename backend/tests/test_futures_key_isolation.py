"""Security tests for per-account Binance credential resolution.

Before Phase 3 the /api/futures/* endpoints had no authentication and fell back
to the operator's shared .env keys, so any caller could trade on the operator's
real exchange account. These tests pin the fixed behaviour.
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
os.environ["SQLITE_DB_PATH"] = str(BACKEND_DIR / "data" / "test_futures_keys.db")

from src.api import futures_routes
from src.auth.dependencies import get_current_user
from src.db.connection import get_db
from src.db.migrations import run_migrations
from src.services.user_config_service import user_config_service

USER = {"id": "", "email": "futures-user@test.local", "role": "user", "is_active": True}
ADMIN = {"id": "", "email": "futures-admin@test.local", "role": "admin", "is_active": True}

ORDER_PAYLOAD = {
    "isTestnet": True,
    "symbol": "BTCUSDT",
    "side": "BUY",
    "quantity": 0.01,
    "stopLoss": 100.0,
    "takeProfit": 200.0,
    "leverage": 5,
}


def _ensure_user(account: dict) -> None:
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
    for account in (USER, ADMIN):
        _ensure_user(account)
    yield
    with get_db() as conn:
        for account in (USER, ADMIN):
            conn.execute("DELETE FROM user_api_keys WHERE user_id = ?", (account["id"],))


@pytest.fixture
def captured_keys(monkeypatch):
    """Capture the credentials the route hands to the Binance client."""
    seen: dict = {}

    class FakeClient:
        def __init__(self, api_key, api_secret, is_testnet):
            seen["apiKey"] = api_key
            seen["apiSecret"] = api_secret
            seen["isTestnet"] = is_testnet

        def place_bracket_order(self, **kwargs):
            return {"status": "ok", "orderId": 1}

        def get_account_balance(self):
            return {"asset": "USDT", "balance": 0.0, "availableBalance": 0.0}

    monkeypatch.setattr(futures_routes, "BinanceFuturesClient", FakeClient)
    return seen


def _client(account: dict | None) -> TestClient:
    app = FastAPI()
    app.include_router(futures_routes.router)
    if account is not None:
        app.dependency_overrides[get_current_user] = lambda: account
    return TestClient(app)


def test_anonymous_cannot_place_orders():
    """The regression that mattered: unauthenticated order placement."""
    resp = _client(None).post("/api/futures/order", json=ORDER_PAYLOAD)
    assert resp.status_code == 401


def test_anonymous_cannot_read_balance_or_halt():
    client = _client(None)
    assert client.post("/api/futures/balance", json={"isTestnet": True}).status_code == 401
    assert client.post("/api/futures/emergency-halt", json={"isTestnet": True}).status_code == 401


def test_user_without_keys_is_refused_not_given_operator_keys(captured_keys):
    """A user with no keys must be blocked, never silently lent the .env account."""
    resp = _client(USER).post("/api/futures/order", json=ORDER_PAYLOAD)
    assert resp.status_code == 400
    assert "API key" in resp.json()["detail"]
    assert captured_keys == {}, "no Binance client may be constructed for a keyless user"


def test_user_trades_with_their_own_stored_keys(captured_keys):
    user_config_service.save_user_exchange_keys(
        USER["id"], mode="testnet", api_key="user-key-abc", api_secret="user-secret-abc"
    )

    resp = _client(USER).post("/api/futures/order", json=ORDER_PAYLOAD)
    assert resp.status_code == 200
    assert captured_keys["apiKey"] == "user-key-abc"
    assert captured_keys["apiSecret"] == "user-secret-abc"


def test_one_user_cannot_use_another_users_keys(captured_keys):
    """Keys are scoped per account, so the admin's stored keys stay invisible."""
    user_config_service.save_user_exchange_keys(
        ADMIN["id"], mode="testnet", api_key="admin-key-xyz", api_secret="admin-secret-xyz"
    )

    resp = _client(USER).post("/api/futures/order", json=ORDER_PAYLOAD)
    assert resp.status_code == 400
    assert captured_keys == {}


def test_explicit_request_keys_take_precedence(captured_keys):
    user_config_service.save_user_exchange_keys(
        USER["id"], mode="testnet", api_key="stored-key", api_secret="stored-secret"
    )

    payload = dict(ORDER_PAYLOAD, apiKey="inline-key", apiSecret="inline-secret")
    resp = _client(USER).post("/api/futures/order", json=payload)
    assert resp.status_code == 200
    assert captured_keys["apiKey"] == "inline-key"


def test_admin_may_still_use_operator_env_keys(captured_keys, monkeypatch):
    """The .env credentials belong to the operator, so admin keeps that fallback."""

    class FakeKeyManager:
        def get_key(self, name):
            return {"BINANCE_TESTNET_API_KEY": "env-key", "BINANCE_TESTNET_API_SECRET": "env-secret"}.get(name)

    import src.services.key_manager as km_module

    monkeypatch.setattr(km_module, "key_manager", FakeKeyManager())

    resp = _client(ADMIN).post("/api/futures/order", json=ORDER_PAYLOAD)
    assert resp.status_code == 200
    assert captured_keys["apiKey"] == "env-key"
