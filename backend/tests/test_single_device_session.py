"""Test Single-Device (Zalo-style) login policy and active session termination."""

from __future__ import annotations

import os
import sys
import uuid
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ["DB_ENGINE"] = "sqlite"
os.environ["SQLITE_DB_PATH"] = str(BACKEND_DIR / "data" / "test_single_device.db")

import api_server
from src.auth.service import auth_service
from src.db.migrations import run_migrations

client = TestClient(api_server.app)


@pytest.fixture(autouse=True)
def setup_test_db():
    run_migrations()


def test_single_device_login_terminates_previous_device_session():
    unique_email = f"trader_{uuid.uuid4().hex[:8]}@example.com"
    password = "SecurePassword@123"

    client_device_1 = TestClient(api_server.app)
    client_device_2 = TestClient(api_server.app)

    # Register and activate
    reg = auth_service.register(unique_email, password)
    otp = reg["dev_otp"]
    user, access_token_1, refresh_token_1 = auth_service.verify_otp(unique_email, otp, user_agent="Device-1-Chrome")

    # Device 1 stores its cookie and makes a protected call
    client_device_1.cookies.set("veltrix_refresh_token", refresh_token_1)
    res1 = client_device_1.get("/api/strategy/config", headers={"X-User-Token": access_token_1})
    assert res1.status_code == 200

    # Device 2 logs in with same credentials
    login_res = client_device_2.post(
        "/api/auth/login",
        json={"email": unique_email, "password": password},
        headers={"User-Agent": "Device-2-Firefox"},
    )
    assert login_res.status_code == 200
    data2 = login_res.json()
    access_token_2 = data2["access_token"]
    refresh_token_2 = data2["refresh_token"]

    # Device 2 should work cleanly
    res2 = client_device_2.get("/api/strategy/config", headers={"X-User-Token": access_token_2})
    assert res2.status_code == 200

    # Device 1 tries to use access_token_1: MUST be rejected with SESSION_TERMINATED_BY_ANOTHER_DEVICE
    res1_blocked = client_device_1.get("/api/strategy/config", headers={"X-User-Token": access_token_1})
    assert res1_blocked.status_code == 401
    assert "SESSION_TERMINATED_BY_ANOTHER_DEVICE" in res1_blocked.json()["detail"]

    # Device 1 tries to refresh with refresh_token_1: MUST be rejected with SESSION_TERMINATED_BY_ANOTHER_DEVICE
    refresh_blocked = client_device_1.post("/api/auth/refresh")
    assert refresh_blocked.status_code == 401
    assert "SESSION_TERMINATED_BY_ANOTHER_DEVICE" in refresh_blocked.json()["detail"]

    # Device 2 can refresh normally
    refresh_ok = client_device_2.post("/api/auth/refresh")
    assert refresh_ok.status_code == 200
    assert refresh_ok.json()["access_token"] is not None
