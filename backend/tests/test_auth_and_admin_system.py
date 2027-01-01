"""Comprehensive unit and integration tests for Authentication and Admin system."""

from __future__ import annotations

import os
import sys
import uuid
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

# Ensure backend root is in path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# STRICT TEST ISOLATION: Force isolated local SQLite database to prevent polluting production Supabase
os.environ["DB_ENGINE"] = "sqlite"
os.environ["SQLITE_DB_PATH"] = str(BACKEND_DIR / "data" / "test_auth.db")

import api_server
from src.auth.crypto import decrypt_secret, encrypt_secret, hash_password, verify_password
from src.auth.jwt_utils import create_access_token, decode_access_token
from src.auth.service import auth_service
from src.db.connection import get_db
from src.db.migrations import run_migrations

client = TestClient(api_server.app)


@pytest.fixture(autouse=True)
def setup_test_db():
    """Ensure database schema is up-to-date for every test."""
    run_migrations()


def test_crypto_password_and_fernet():
    # 1. Password hashing
    plain = "TestPassword@123"
    pwd_hash = hash_password(plain)
    assert pwd_hash != plain
    assert verify_password(plain, pwd_hash) is True
    assert verify_password("WrongPassword", pwd_hash) is False

    # 2. Fernet AES encryption at rest
    secret_key = "binance_live_super_secret_key_123"
    encrypted = encrypt_secret(secret_key)
    assert encrypted != secret_key
    assert decrypt_secret(encrypted) == secret_key


def test_jwt_access_token():
    payload = {"sub": "user-123", "email": "trader@test.com", "role": "user"}
    token = create_access_token(payload)
    decoded = decode_access_token(token)
    assert decoded is not None
    assert decoded["sub"] == "user-123"
    assert decoded["email"] == "trader@test.com"
    assert decoded["role"] == "user"


def test_auth_registration_and_verification():
    test_email = f"trader_{uuid.uuid4().hex[:6]}@example.com"
    test_pwd = "StrongPass@2026"

    # Register
    res = client.post("/api/auth/register", json={"email": test_email, "password": test_pwd})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    dev_token = data.get("dev_token")
    assert dev_token is not None

    # Verify email
    v_res = client.post("/api/auth/verify-email", json={"token": dev_token})
    assert v_res.status_code == 200
    assert v_res.json()["success"] is True

    # User in DB should have email_verified = 1
    user = auth_service.get_user_by_email(test_email)
    assert user is not None
    assert user["email_verified"] == 1


def test_auth_login_and_lockout():
    test_email = f"lockout_{uuid.uuid4().hex[:6]}@example.com"
    test_pwd = "CorrectPass@2026"

    # Register & verify
    reg = client.post("/api/auth/register", json={"email": test_email, "password": test_pwd})
    dev_token = reg.json()["dev_token"]
    client.post("/api/auth/verify-email", json={"token": dev_token})

    # Failed login attempts 1 through 4
    for i in range(4):
        bad_res = client.post("/api/auth/login", json={"email": test_email, "password": "WrongPassword"})
        assert bad_res.status_code == 400

    # 5th failed attempt -> Triggers lockout
    lock_res = client.post("/api/auth/login", json={"email": test_email, "password": "WrongPassword"})
    assert lock_res.status_code == 400
    assert "tạm khóa" in lock_res.json()["detail"].lower()

    # Even with correct password now, login is blocked due to lockout
    blocked = client.post("/api/auth/login", json={"email": test_email, "password": test_pwd})
    assert blocked.status_code == 400
    assert "tạm khóa" in blocked.json()["detail"].lower()


def test_auth_forgot_and_reset_password():
    test_email = f"reset_{uuid.uuid4().hex[:6]}@example.com"
    test_pwd = "InitialPass@2026"
    new_pwd = "NewStrongPass@2026"

    # Register
    reg = client.post("/api/auth/register", json={"email": test_email, "password": test_pwd})
    dev_token = reg.json()["dev_token"]
    client.post("/api/auth/verify-email", json={"token": dev_token})

    # Forgot password
    forgot_res = client.post("/api/auth/forgot-password", json={"email": test_email})
    assert forgot_res.status_code == 200
    reset_token = forgot_res.json().get("dev_token")
    assert reset_token is not None

    # Reset password
    reset_res = client.post("/api/auth/reset-password", json={"token": reset_token, "new_password": new_pwd})
    assert reset_res.status_code == 200

    # Login with new password
    login_res = client.post("/api/auth/login", json={"email": test_email, "password": new_pwd})
    assert login_res.status_code == 200
    assert "access_token" in login_res.json()


def test_user_config_and_guest_migration():
    test_email = f"config_{uuid.uuid4().hex[:6]}@example.com"
    test_pwd = "ConfigPass@2026"

    # Register & Login
    reg = client.post("/api/auth/register", json={"email": test_email, "password": test_pwd})
    dev_token = reg.json()["dev_token"]
    client.post("/api/auth/verify-email", json={"token": dev_token})

    login_res = client.post("/api/auth/login", json={"email": test_email, "password": test_pwd})
    token = login_res.json()["access_token"]
    auth_header = {"Authorization": f"Bearer {token}"}

    # Guest config reading (should return defaults)
    guest_cfg = client.get("/api/user/config/risk")
    assert guest_cfg.status_code == 200
    assert guest_cfg.json()["is_guest"] is True

    # Migrate guest data
    migrate_res = client.post(
        "/api/user/migrate-guest",
        headers=auth_header,
        json={"guest_data": {"qa-margin-trade": 120, "qa-max-positions": 8}},
    )
    assert migrate_res.status_code == 200
    assert migrate_res.json()["migrated_count"] >= 2

    # Resolved user config should have overridden values
    user_cfg = client.get("/api/user/config/risk", headers=auth_header)
    assert user_cfg.status_code == 200
    assert user_cfg.json()["config"]["marginPerTradeUsd"] == 120
    assert user_cfg.json()["config"]["maxOpenPositions"] == 8

    # Reset config back to system defaults
    reset_res = client.post("/api/user/config/risk/reset", headers=auth_header)
    assert reset_res.status_code == 200

    reloaded_cfg = client.get("/api/user/config/risk", headers=auth_header)
    # Should match the system default returned in reset response
    expected_margin = reset_res.json()["config"]["marginPerTradeUsd"]
    assert reloaded_cfg.json()["config"]["marginPerTradeUsd"] == expected_margin


def test_admin_rbac_and_management():
    # 1. Login as default seeded admin
    admin_login = client.post("/api/auth/login", json={"email": os.environ["ADMIN_EMAIL"], "password": os.environ["ADMIN_PASSWORD"]})
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 2. Register regular user
    user_email = f"regular_{uuid.uuid4().hex[:6]}@example.com"
    user_pwd = "RegularUser@123"
    reg = client.post("/api/auth/register", json={"email": user_email, "password": user_pwd})
    dev_token = reg.json()["dev_token"]
    client.post("/api/auth/verify-email", json={"token": dev_token})

    user_login = client.post("/api/auth/login", json={"email": user_email, "password": user_pwd})
    user_token = user_login.json()["access_token"]
    user_headers = {"Authorization": f"Bearer {user_token}"}

    # 3. Regular user calling Admin API -> 403 Forbidden!
    forbidden_res = client.get("/api/admin/users", headers=user_headers)
    assert forbidden_res.status_code == 403

    # 4. Admin calling Admin API -> 200 OK
    users_res = client.get("/api/admin/users", headers=admin_headers)
    assert users_res.status_code == 200
    assert users_res.json()["total"] >= 2

    # 5. Admin updates system config
    update_res = client.put(
        "/api/admin/configs",
        headers=admin_headers,
        json={"category": "risk", "configs": {"marginPerTradeUsd": 75.0}, "reason": "Test risk update"},
    )
    assert update_res.status_code == 200

    # 6. Verify audit history recorded
    hist_res = client.get("/api/admin/configs/history?category=risk", headers=admin_headers)
    assert hist_res.status_code == 200
    assert len(hist_res.json()["history"]) > 0

    # 7. Admin trading analytics
    analytics_res = client.get("/api/admin/analytics/overview", headers=admin_headers)
    assert analytics_res.status_code == 200
    assert "total_trades" in analytics_res.json()["analytics"]

    # 8. Admin leaderboard
    leaderboard_res = client.get("/api/admin/analytics/leaderboard", headers=admin_headers)
    assert leaderboard_res.status_code == 200
    assert len(leaderboard_res.json()["leaderboard"]) > 0


def test_otp_registration_and_verification():
    test_email = f"otp_user_{uuid.uuid4().hex[:6]}@example.com"
    test_pwd = "OtpUser@2026"

    # 1. Register user -> OTP is generated
    res = client.post("/api/auth/register", json={"email": test_email, "password": test_pwd})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    dev_otp = data.get("dev_otp")
    assert dev_otp is not None
    assert len(dev_otp) == 6
    assert dev_otp.isdigit()

    # 2. Try verifying with wrong OTP
    bad_otp_res = client.post("/api/auth/verify-otp", json={"email": test_email, "otp": "000000"})
    assert bad_otp_res.status_code == 400
    assert "không chính xác" in bad_otp_res.json()["detail"].lower()

    # 3. Resend OTP
    resend_res = client.post("/api/auth/resend-otp", json={"email": test_email})
    assert resend_res.status_code == 200
    new_otp = resend_res.json().get("dev_otp")
    assert new_otp is not None
    assert len(new_otp) == 6

    # 4. Verify with valid OTP -> immediate login with access_token and refresh cookie
    verify_res = client.post("/api/auth/verify-otp", json={"email": test_email, "otp": new_otp})
    assert verify_res.status_code == 200
    verify_data = verify_res.json()
    assert verify_data["success"] is True
    assert "access_token" in verify_data
    assert verify_data["user"]["email_verified"] is True
    assert "veltrix_refresh_token" in verify_res.cookies


def test_admin_otp_management():
    # Login as admin
    admin_login = client.post("/api/auth/login", json={"email": os.environ["ADMIN_EMAIL"], "password": os.environ["ADMIN_PASSWORD"]})
    admin_token = admin_login.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Register user with OTP
    test_email = f"admin_otp_{uuid.uuid4().hex[:6]}@example.com"
    test_pwd = "AdminOtp@2026"
    reg_res = client.post("/api/auth/register", json={"email": test_email, "password": test_pwd})
    user_id = reg_res.json()["user_id"]

    # Admin lists OTPs
    otps_res = client.get("/api/admin/otps", headers=admin_headers)
    assert otps_res.status_code == 200
    otps = otps_res.json()["otps"]
    assert any(o["email"] == test_email for o in otps)

    # Admin 1-click direct verify bypass
    direct_res = client.post(
        "/api/admin/otps/verify-direct",
        headers=admin_headers,
        json={"email_or_user_id": test_email},
    )
    assert direct_res.status_code == 200
    assert direct_res.json()["success"] is True

    # User is now verified
    user = auth_service.get_user_by_id(user_id)
    assert user["email_verified"] == 1


def test_auth_forgot_and_reset_password_with_otp():
    """Verify end-to-end Forgot Password -> OTP issued -> Admin view -> Reset Password with OTP."""
    test_email = f"forgot_otp_{uuid.uuid4().hex[:6]}@example.com"
    test_pwd = "InitialPass@2026"
    new_pwd = "NewSecurePass@2026"

    # 1. Register & verify user
    reg = client.post("/api/auth/register", json={"email": test_email, "password": test_pwd})
    assert reg.status_code == 200
    dev_token = reg.json()["dev_token"]
    client.post("/api/auth/verify-email", json={"token": dev_token})

    # 2. User forgot password -> sends request
    forgot_res = client.post("/api/auth/forgot-password", json={"email": test_email})
    assert forgot_res.status_code == 200
    forgot_data = forgot_res.json()
    assert forgot_data["success"] is True
    assert "15 phút" in forgot_data["message"]
    otp_code = forgot_data.get("dev_otp")
    assert otp_code is not None
    assert len(otp_code) == 6

    # 3. Verify Admin can see this OTP in Admin Portal
    admin_login = client.post("/api/auth/login", json={"email": os.environ["ADMIN_EMAIL"], "password": os.environ["ADMIN_PASSWORD"]})
    admin_token = admin_login.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    otps_res = client.get("/api/admin/otps", headers=admin_headers)
    assert otps_res.status_code == 200
    otps = otps_res.json()["otps"]
    user_otp_entry = next((o for o in otps if o["email"] == test_email), None)
    assert user_otp_entry is not None
    assert user_otp_entry["otp_code"] == otp_code
    assert user_otp_entry["status"] == "pending"

    # 4. Attempt reset with wrong OTP -> 400 Bad Request
    wrong_res = client.post(
        "/api/auth/reset-password-otp",
        json={"email": test_email, "otp": "000000", "new_password": new_pwd},
    )
    assert wrong_res.status_code == 400
    assert "không chính xác" in wrong_res.json()["detail"].lower()

    # 5. Attempt reset with correct OTP -> 200 OK
    reset_res = client.post(
        "/api/auth/reset-password-otp",
        json={"email": test_email, "otp": otp_code, "new_password": new_pwd},
    )
    assert reset_res.status_code == 200
    assert reset_res.json()["success"] is True

    # 6. Old password fails, new password succeeds
    fail_login = client.post("/api/auth/login", json={"email": test_email, "password": test_pwd})
    assert fail_login.status_code == 400

    success_login = client.post("/api/auth/login", json={"email": test_email, "password": new_pwd})
    assert success_login.status_code == 200
    assert "access_token" in success_login.json()


def test_otp_expiry_from_env_configuration():
    """Verify that OTP expiration strictly loads from OTP_EXPIRY_MINUTES env variable."""
    from src.auth.service import get_otp_expiry_minutes

    original = os.environ.get("OTP_EXPIRY_MINUTES")
    try:
        os.environ["OTP_EXPIRY_MINUTES"] = "25"
        assert get_otp_expiry_minutes() == 25

        os.environ["OTP_EXPIRY_MINUTES"] = "15"
        assert get_otp_expiry_minutes() == 15
    finally:
        if original is not None:
            os.environ["OTP_EXPIRY_MINUTES"] = original
        else:
            os.environ.pop("OTP_EXPIRY_MINUTES", None)

