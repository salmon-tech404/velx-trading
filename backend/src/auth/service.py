"""Core authentication service handling user accounts, tokens, and audit logging."""

from __future__ import annotations

import json
import logging
import os
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from dotenv import load_dotenv

from src.auth.crypto import hash_password, verify_password
from src.auth.jwt_utils import (
    create_access_token,
    generate_random_token,
    hash_token,
    REFRESH_TOKEN_EXPIRE_DAYS,
)
from src.db.connection import get_db
from src.services.email_service import email_service

# Ensure .env is loaded
load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

logger = logging.getLogger(__name__)

# Security parameters
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15
VERIFICATION_TOKEN_HOURS = 24


def get_otp_expiry_minutes() -> int:
    """Read system-wide OTP expiry in minutes strictly from .env configuration."""
    val = os.getenv("OTP_EXPIRY_MINUTES")
    if val:
        try:
            parsed = int(val.strip())
            if parsed > 0:
                return parsed
        except ValueError:
            pass
    return 15


RESET_TOKEN_MINUTES = get_otp_expiry_minutes()



def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def log_audit_event(
    email: str,
    event_type: str,
    user_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
) -> None:
    """Record an audit trail log for authentication/security events."""
    try:
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO auth_audit_logs (id, user_id, email, event_type, ip_address, user_agent, details, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    user_id,
                    email,
                    event_type,
                    ip_address,
                    user_agent,
                    json.dumps(details or {}, ensure_ascii=False),
                    utc_now_iso(),
                ),
            )
    except Exception as exc:
        logger.error("Failed to write audit log: %s", exc)


class AuthService:
    @staticmethod
    def get_user_by_id(user_id: str) -> Optional[Dict[str, Any]]:
        with get_db() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return dict(row) if row else None

    @staticmethod
    def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
        with get_db() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ? COLLATE NOCASE", (email,)).fetchone()
            return dict(row) if row else None

    @classmethod
    @classmethod
    def register(
        cls,
        email: str,
        password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Register a new user account with OTP and verification token."""
        clean_email = email.strip().lower()
        existing = cls.get_user_by_email(clean_email)
        if existing:
            raise ValueError("Email này đã được đăng ký tài khoản trong hệ thống.")

        user_id = str(uuid.uuid4())
        pwd_hash = hash_password(password)
        now = utc_now_iso()

        # Generate 6-digit numeric OTP and fallback token
        otp_code = f"{secrets.randbelow(900000) + 100000}"
        raw_token = generate_random_token(32)
        token_h = hash_token(raw_token)
        # OTP validity from .env (default 15 minutes)
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=get_otp_expiry_minutes())).isoformat()


        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO users (id, email, password_hash, role, is_active, email_verified, created_at)
                VALUES (?, ?, ?, 'user', 1, 0, ?)
                """,
                (user_id, clean_email, pwd_hash, now),
            )
            conn.execute(
                """
                INSERT INTO email_verifications (id, user_id, token_hash, otp_code, attempts_count, expires_at)
                VALUES (?, ?, ?, ?, 0, ?)
                """,
                (str(uuid.uuid4()), user_id, token_h, otp_code, expires_at),
            )

        log_audit_event(clean_email, "REGISTER", user_id=user_id, ip_address=ip_address, user_agent=user_agent, details={"otp_generated": True})

        # Dispatch activation email/terminal notification
        mail_res = email_service.send_verification_email(clean_email, raw_token, otp_code=otp_code)

        return {
            "user_id": user_id,
            "email": clean_email,
            "message": "Đăng ký thành công! Vui lòng nhập mã OTP 6 số được cấp để kích hoạt tài khoản.",
            "dev_otp": otp_code,
            "dev_activation_link": mail_res.get("link"),
            "dev_token": raw_token,
        }

    @classmethod
    def verify_otp(
        cls,
        email: str,
        otp_code: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Tuple[Dict[str, Any], str, str]:
        """Verify an OTP code and activate the user account.
        
        Returns: (user_dict, access_token, raw_refresh_token)
        """
        clean_email = email.strip().lower()
        clean_otp = otp_code.strip()
        user = cls.get_user_by_email(clean_email)
        if not user:
            raise ValueError("Không tìm thấy thông tin tài khoản với email này.")

        now_dt = datetime.now(timezone.utc)

        with get_db() as conn:
            row = conn.execute(
                """
                SELECT * FROM email_verifications
                WHERE user_id = ? AND verified_at IS NULL
                ORDER BY expires_at DESC LIMIT 1
                """,
                (user["id"],),
            ).fetchone()

            if not row:
                raise ValueError("Không tìm thấy yêu cầu OTP nào đang chờ kích hoạt cho tài khoản này.")

            attempts = row["attempts_count"] or 0
            if attempts >= 5:
                raise ValueError("Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu cấp lại mã OTP mới từ Admin.")

            exp_dt = datetime.fromisoformat(row["expires_at"])
            if now_dt > exp_dt:
                raise ValueError(f"Mã OTP đã hết hạn ({get_otp_expiry_minutes()} phút). Vui lòng yêu cầu cấp lại mã mới.")

            if not row["otp_code"] or row["otp_code"].strip() != clean_otp:
                conn.execute(
                    "UPDATE email_verifications SET attempts_count = attempts_count + 1 WHERE id = ?",
                    (row["id"],),
                )
                remaining = 5 - (attempts + 1)
                raise ValueError(f"Mã OTP không chính xác. Bạn còn {remaining} lần thử.")

            now_str = utc_now_iso()
            new_session_ver = (user.get("session_version") or 1) + 1
            conn.execute(
                "UPDATE email_verifications SET verified_at = ? WHERE id = ?",
                (now_str, row["id"]),
            )
            conn.execute(
                "UPDATE users SET email_verified = 1, session_version = ? WHERE id = ?",
                (new_session_ver, user["id"]),
            )
            # Single-Device Policy (Zalo-style): revoke all existing active sessions
            conn.execute(
                "UPDATE refresh_tokens SET revoked_at = ?, revoke_reason = 'new_device_login' WHERE user_id = ? AND revoked_at IS NULL",
                (now_str, user["id"]),
            )

        log_audit_event(clean_email, "VERIFY_OTP_SUCCESS", user_id=user["id"], ip_address=ip_address, user_agent=user_agent)

        # Seamless immediate login
        access_token = create_access_token({
            "sub": user["id"],
            "email": user["email"],
            "role": user["role"],
            "session_version": new_session_ver,
        })
        raw_refresh_token = generate_random_token(48)
        refresh_hash = hash_token(raw_refresh_token)
        refresh_exp = (now_dt + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)).isoformat()

        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO refresh_tokens (id, user_id, token_hash, device_info, ip_address, expires_at, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (str(uuid.uuid4()), user["id"], refresh_hash, user_agent or "Web", ip_address or "127.0.0.1", refresh_exp, now_str),
            )

        updated_user = cls.get_user_by_id(user["id"])
        user_safe = {k: v for k, v in updated_user.items() if k != "password_hash"}
        return user_safe, access_token, raw_refresh_token

    @classmethod
    def resend_otp(cls, email: str, allow_verified: bool = False) -> Dict[str, Any]:
        """Regenerate and issue a new 6-digit OTP code."""
        clean_email = email.strip().lower()
        user = cls.get_user_by_email(clean_email)
        if not user:
            raise ValueError("Không tìm thấy tài khoản với email này.")

        if not allow_verified and user.get("email_verified") == 1:
            raise ValueError("Tài khoản này đã được kích hoạt trước đó.")

        otp_mins = get_otp_expiry_minutes()
        now_dt = datetime.now(timezone.utc)
        expires_at = (now_dt + timedelta(minutes=otp_mins)).isoformat()
        otp_code = f"{secrets.randbelow(900000) + 100000}"
        raw_token = generate_random_token(32)
        token_h = hash_token(raw_token)

        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO email_verifications (id, user_id, token_hash, otp_code, attempts_count, expires_at)
                VALUES (?, ?, ?, ?, 0, ?)
                """,
                (str(uuid.uuid4()), user["id"], token_h, otp_code, expires_at),
            )

        mail_res = email_service.send_verification_email(clean_email, raw_token, otp_code=otp_code)
        log_audit_event(clean_email, "RESEND_OTP", user_id=user["id"], details={"otp": otp_code})

        return {
            "success": True,
            "message": f"Đã tạo mã OTP mới thành công (hiệu lực {otp_mins} phút).",
            "dev_otp": otp_code,
            "dev_activation_link": mail_res.get("link"),
        }


    @classmethod
    def admin_get_otps(cls, limit: int = 50) -> List[Dict[str, Any]]:
        """List active, pending and recent OTPs for Admin review and issuance."""
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT ev.id, ev.user_id, u.email, ev.otp_code, ev.attempts_count,
                       ev.expires_at, ev.verified_at, u.is_active, u.role
                FROM email_verifications ev
                JOIN users u ON ev.user_id = u.id
                ORDER BY ev.expires_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

            now_iso = utc_now_iso()
            results = []
            for r in rows:
                item = dict(r)
                is_verified = bool(item.get("verified_at"))
                is_expired = now_iso > item["expires_at"] if item.get("expires_at") else False
                if is_verified:
                    status_label = "verified"
                elif is_expired:
                    status_label = "expired"
                else:
                    status_label = "pending"
                item["status"] = status_label
                results.append(item)
            return results

    @classmethod
    def admin_direct_verify(cls, user_id_or_email: str) -> Dict[str, Any]:
        """Admin 1-click direct account activation bypass."""
        clean = user_id_or_email.strip().lower()
        with get_db() as conn:
            user = conn.execute(
                "SELECT * FROM users WHERE id = ? OR email = ? COLLATE NOCASE",
                (clean, clean),
            ).fetchone()
            if not user:
                raise ValueError("Không tìm thấy người dùng.")

            now_str = utc_now_iso()
            conn.execute(
                "UPDATE users SET email_verified = 1 WHERE id = ?",
                (user["id"],),
            )
            conn.execute(
                "UPDATE email_verifications SET verified_at = ? WHERE user_id = ? AND verified_at IS NULL",
                (now_str, user["id"]),
            )

        log_audit_event(user["email"], "ADMIN_DIRECT_VERIFY", user_id=user["id"])
        return {
            "success": True,
            "message": f"Tài khoản {user['email']} đã được kích hoạt thành công bởi Admin!",
            "user_id": user["id"],
            "email": user["email"],
        }

    @classmethod
    def verify_email(cls, token: str) -> Dict[str, Any]:
        """Verify an email token and activate the account (backward compatibility)."""
        token_h = hash_token(token)
        now_dt = datetime.now(timezone.utc)

        with get_db() as conn:
            row = conn.execute(
                "SELECT * FROM email_verifications WHERE token_hash = ? AND verified_at IS NULL",
                (token_h,),
            ).fetchone()
            if not row:
                raise ValueError("Mã kích hoạt không hợp lệ hoặc đã được sử dụng.")

            exp_dt = datetime.fromisoformat(row["expires_at"])
            if now_dt > exp_dt:
                raise ValueError("Mã kích hoạt đã hết hạn (24 giờ). Vui lòng yêu cầu mã mới.")

            user_id = row["user_id"]
            user = cls.get_user_by_id(user_id)
            if not user:
                raise ValueError("Không tìm thấy người dùng.")

            now_str = utc_now_iso()
            conn.execute(
                "UPDATE email_verifications SET verified_at = ? WHERE id = ?",
                (now_str, row["id"]),
            )
            conn.execute(
                "UPDATE users SET email_verified = 1 WHERE id = ?",
                (user_id,),
            )

        log_audit_event(user["email"], "VERIFY_EMAIL", user_id=user_id)
        return {"success": True, "message": "Tài khoản của bạn đã được kích hoạt thành công!"}

    @classmethod
    def login(
        cls,
        email: str,
        password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Tuple[Dict[str, Any], str, str]:
        """Authenticate user, handle lockout logic, and generate JWT & refresh token.

        Returns: (user_dict, access_token, raw_refresh_token)
        """
        clean_email = email.strip().lower()
        user = cls.get_user_by_email(clean_email)

        if not user:
            log_audit_event(clean_email, "LOGIN_FAILED", ip_address=ip_address, user_agent=user_agent, details={"reason": "User not found"})
            raise ValueError("Email hoặc mật khẩu không chính xác.")

        # Check account activation status
        if not user["is_active"]:
            log_audit_event(clean_email, "LOGIN_FAILED", user_id=user["id"], ip_address=ip_address, user_agent=user_agent, details={"reason": "Account locked/disabled"})
            raise ValueError("Tài khoản của bạn đã bị vô hiệu hóa bởi Quản trị viên.")

        # Check lockout timer
        now_dt = datetime.now(timezone.utc)
        if user["locked_until"]:
            locked_dt = datetime.fromisoformat(user["locked_until"])
            if now_dt < locked_dt:
                remaining_sec = int((locked_dt - now_dt).total_seconds())
                remaining_min = max(1, (remaining_sec + 59) // 60)
                log_audit_event(clean_email, "LOGIN_FAILED", user_id=user["id"], ip_address=ip_address, user_agent=user_agent, details={"reason": "Account temporarily locked", "remaining_min": remaining_min})
                raise ValueError(f"Tài khoản đang bị tạm khóa do nhập sai nhiều lần. Vui lòng thử lại sau {remaining_min} phút.")

        # Verify password
        if not verify_password(password, user["password_hash"]):
            failed = user["failed_login_attempts"] + 1
            is_locked = False
            with get_db() as conn:
                if failed >= MAX_FAILED_ATTEMPTS:
                    lock_time = (now_dt + timedelta(minutes=LOCKOUT_MINUTES)).isoformat()
                    conn.execute(
                        "UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?",
                        (failed, lock_time, user["id"]),
                    )
                    is_locked = True
                else:
                    conn.execute(
                        "UPDATE users SET failed_login_attempts = ? WHERE id = ?",
                        (failed, user["id"]),
                    )

            if is_locked:
                log_audit_event(clean_email, "LOCKED_OUT", user_id=user["id"], ip_address=ip_address, user_agent=user_agent, details={"attempts": failed})
                raise ValueError(f"Đăng nhập sai quá {MAX_FAILED_ATTEMPTS} lần. Tài khoản bị tạm khóa 15 phút.")
            else:
                log_audit_event(clean_email, "LOGIN_FAILED", user_id=user["id"], ip_address=ip_address, user_agent=user_agent, details={"failed_count": failed})
                raise ValueError("Email hoặc mật khẩu không chính xác.")

        # Successful login: reset failed attempts & locked_until, bump session_version
        now_str = utc_now_iso()
        new_session_ver = (user.get("session_version") or 1) + 1
        with get_db() as conn:
            conn.execute(
                "UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = ?, session_version = ? WHERE id = ?",
                (now_str, new_session_ver, user["id"]),
            )
            # Single-Device Policy (Zalo-style): revoke all other active sessions for this user
            conn.execute(
                "UPDATE refresh_tokens SET revoked_at = ?, revoke_reason = 'new_device_login' WHERE user_id = ? AND revoked_at IS NULL",
                (now_str, user["id"]),
            )

        # Generate tokens
        access_token = create_access_token({
            "sub": user["id"],
            "email": user["email"],
            "role": user["role"],
            "session_version": new_session_ver,
        })

        raw_refresh_token = generate_random_token(48)
        refresh_hash = hash_token(raw_refresh_token)
        refresh_exp = (now_dt + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)).isoformat()

        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO refresh_tokens (id, user_id, token_hash, device_info, ip_address, expires_at, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    user["id"],
                    refresh_hash,
                    user_agent[:150] if user_agent else None,
                    ip_address,
                    refresh_exp,
                    now_str,
                ),
            )

        log_audit_event(clean_email, "LOGIN_SUCCESS", user_id=user["id"], ip_address=ip_address, user_agent=user_agent)

        user_safe = {
            "id": user["id"],
            "email": user["email"],
            "role": user["role"],
            "is_active": bool(user["is_active"]),
            "email_verified": bool(user["email_verified"]),
            "created_at": user["created_at"],
            "last_login_at": now_str,
        }
        return user_safe, access_token, raw_refresh_token

    @classmethod
    def refresh_session(
        cls,
        raw_refresh_token: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Tuple[Dict[str, Any], str, str]:
        """Exchange valid refresh token for a new access token and rotated refresh token."""
        token_h = hash_token(raw_refresh_token)
        now_dt = datetime.now(timezone.utc)

        with get_db() as conn:
            row = conn.execute(
                "SELECT * FROM refresh_tokens WHERE token_hash = ? ORDER BY created_at DESC LIMIT 1",
                (token_h,),
            ).fetchone()
            if not row:
                raise ValueError("Phiên đăng nhập không hợp lệ hoặc đã hết hạn.")

            # Safe parsing of expires_at across SQLite (TEXT) and PostgreSQL (TIMESTAMPTZ/TEXT)
            exp_raw = row["expires_at"]
            exp_dt = exp_raw if isinstance(exp_raw, datetime) else datetime.fromisoformat(str(exp_raw))
            if exp_dt.tzinfo is None:
                exp_dt = exp_dt.replace(tzinfo=timezone.utc)
            if now_dt > exp_dt:
                raise ValueError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.")

            # Grace period for token rotation (60s):
            # If the token was revoked specifically due to a new device login, kick out immediately!
            if row["revoked_at"] is not None:
                row_dict = dict(row)
                if row_dict.get("revoke_reason") == "new_device_login":
                    raise ValueError("SESSION_TERMINATED_BY_ANOTHER_DEVICE")

                rev_raw = row["revoked_at"]
                rev_dt = rev_raw if isinstance(rev_raw, datetime) else datetime.fromisoformat(str(rev_raw))
                if rev_dt.tzinfo is None:
                    rev_dt = rev_dt.replace(tzinfo=timezone.utc)
                if (now_dt - rev_dt).total_seconds() > 60:
                    raise ValueError("Phiên đăng nhập đã hết hạn hoặc bị thu hồi.")

            user = cls.get_user_by_id(row["user_id"])
            if not user or not user["is_active"]:
                raise ValueError("Tài khoản không tồn tại hoặc đã bị khóa.")

            # Revoke old refresh token if not already revoked
            now_str = utc_now_iso()
            if row["revoked_at"] is None:
                conn.execute(
                    "UPDATE refresh_tokens SET revoked_at = ?, revoke_reason = 'token_rotation' WHERE id = ?",
                    (now_str, row["id"]),
                )

            # Issue new tokens preserving current user session_version
            new_access_token = create_access_token({
                "sub": user["id"],
                "email": user["email"],
                "role": user["role"],
                "session_version": user.get("session_version", 1),
            })

            new_raw_refresh = generate_random_token(48)
            new_refresh_hash = hash_token(new_raw_refresh)
            new_exp = (now_dt + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)).isoformat()

            conn.execute(
                """
                INSERT INTO refresh_tokens (id, user_id, token_hash, device_info, ip_address, expires_at, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    user["id"],
                    new_refresh_hash,
                    user_agent[:150] if user_agent else None,
                    ip_address,
                    new_exp,
                    now_str,
                ),
            )

        user_safe = {
            "id": user["id"],
            "email": user["email"],
            "role": user["role"],
            "is_active": bool(user["is_active"]),
            "email_verified": bool(user["email_verified"]),
            "created_at": user["created_at"],
            "last_login_at": user.get("last_login_at"),
        }
        return user_safe, new_access_token, new_raw_refresh

    @classmethod
    def revoke_refresh_token(cls, raw_refresh_token: str) -> None:
        """Revoke a single refresh token on logout."""
        token_h = hash_token(raw_refresh_token)
        with get_db() as conn:
            conn.execute(
                "UPDATE refresh_tokens SET revoked_at = ?, revoke_reason = 'user_logout' WHERE token_hash = ?",
                (utc_now_iso(), token_h),
            )

    @classmethod
    def revoke_all_sessions(cls, user_id: str) -> None:
        """Revoke all active refresh tokens for a user (logout all devices)."""
        now_str = utc_now_iso()
        with get_db() as conn:
            conn.execute(
                "UPDATE users SET session_version = session_version + 1 WHERE id = ?",
                (user_id,),
            )
            conn.execute(
                "UPDATE refresh_tokens SET revoked_at = ?, revoke_reason = 'logout_all' WHERE user_id = ? AND revoked_at IS NULL",
                (now_str, user_id),
            )

    @classmethod
    def forgot_password(cls, email: str, ip_address: Optional[str] = None) -> Dict[str, Any]:
        """Initiate password reset process with OTP for Admin issuance and reset link."""
        clean_email = email.strip().lower()
        user = cls.get_user_by_email(clean_email)
        otp_mins = get_otp_expiry_minutes()
        now_dt = datetime.now(timezone.utc)
        expires_at = (now_dt + timedelta(minutes=otp_mins)).isoformat()

        if not user:
            # Return consistent structure to prevent email enumeration
            return {
                "success": True,
                "message": f"Nếu email tồn tại trong hệ thống, mã OTP đã được tạo (hiệu lực {otp_mins} phút). Vui lòng liên hệ Admin để nhận mã OTP.",
                "email": clean_email,
            }

        # Generate 6-digit numeric OTP and reset token
        otp_code = f"{secrets.randbelow(900000) + 100000}"
        raw_token = generate_random_token(32)
        token_h = hash_token(raw_token)

        with get_db() as conn:
            # Store in email_verifications so Admin can view and issue OTP in Admin Portal
            conn.execute(
                """
                INSERT INTO email_verifications (id, user_id, token_hash, otp_code, attempts_count, expires_at)
                VALUES (?, ?, ?, ?, 0, ?)
                """,
                (str(uuid.uuid4()), user["id"], token_h, otp_code, expires_at),
            )
            # Store in password_reset_tokens for backward compatibility with link reset
            conn.execute(
                """
                INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
                VALUES (?, ?, ?, ?)
                """,
                (str(uuid.uuid4()), user["id"], token_h, expires_at),
            )

        log_audit_event(clean_email, "PASSWORD_RESET_REQUEST", user_id=user["id"], ip_address=ip_address, details={"otp": otp_code})
        mail_res = email_service.send_password_reset_email(clean_email, raw_token)

        return {
            "success": True,
            "message": f"Mã OTP đặt lại mật khẩu đã được tạo (hiệu lực {otp_mins} phút). Vui lòng liên hệ Admin để nhận mã OTP.",
            "email": clean_email,
            "dev_otp": otp_code,
            "dev_reset_link": mail_res.get("link"),
            "dev_token": raw_token,
        }

    @classmethod
    def reset_password(cls, token: str, new_password: str, ip_address: Optional[str] = None) -> Dict[str, Any]:
        """Reset password using valid reset token."""
        token_h = hash_token(token)
        now_dt = datetime.now(timezone.utc)
        otp_mins = get_otp_expiry_minutes()

        with get_db() as conn:
            row = conn.execute(
                "SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL",
                (token_h,),
            ).fetchone()
            if not row:
                raise ValueError("Mã đặt lại mật khẩu không hợp lệ hoặc đã được sử dụng.")

            exp_dt = datetime.fromisoformat(row["expires_at"])
            if now_dt > exp_dt:
                raise ValueError(f"Mã đặt lại mật khẩu đã hết hạn ({otp_mins} phút).")

            user_id = row["user_id"]
            user = cls.get_user_by_id(user_id)
            if not user:
                raise ValueError("Người dùng không tồn tại.")

            new_hash = hash_password(new_password)
            now_str = utc_now_iso()

            conn.execute(
                "UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?",
                (new_hash, user_id),
            )
            conn.execute(
                "UPDATE password_reset_tokens SET used_at = ? WHERE id = ?",
                (now_str, row["id"]),
            )

        # Invalidate all active sessions for security
        cls.revoke_all_sessions(user_id)
        log_audit_event(user["email"], "PASSWORD_RESET_SUCCESS", user_id=user_id, ip_address=ip_address, details={"method": "link"})
        return {"success": True, "message": "Mật khẩu của bạn đã được đặt lại thành công! Vui lòng đăng nhập lại."}

    @classmethod
    def reset_password_with_otp(
        cls,
        email: str,
        otp: str,
        new_password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Reset password using 6-digit OTP issued by Admin."""
        clean_email = email.strip().lower()
        clean_otp = otp.strip()
        user = cls.get_user_by_email(clean_email)
        if not user:
            raise ValueError("Không tìm thấy thông tin tài khoản với email này.")

        now_dt = datetime.now(timezone.utc)
        otp_mins = get_otp_expiry_minutes()

        with get_db() as conn:
            row = conn.execute(
                """
                SELECT * FROM email_verifications
                WHERE user_id = ? AND verified_at IS NULL
                ORDER BY expires_at DESC LIMIT 1
                """,
                (user["id"],),
            ).fetchone()

            if not row:
                raise ValueError("Không tìm thấy mã OTP nào đang chờ xác nhận cho tài khoản này.")

            attempts = row["attempts_count"] or 0
            if attempts >= 5:
                raise ValueError("Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu Admin cấp lại mã OTP mới.")

            exp_dt = datetime.fromisoformat(row["expires_at"])
            if now_dt > exp_dt:
                raise ValueError(f"Mã OTP đã hết hạn ({otp_mins} phút). Vui lòng yêu cầu Admin cấp lại mã mới.")

            if not row["otp_code"] or row["otp_code"].strip() != clean_otp:
                conn.execute(
                    "UPDATE email_verifications SET attempts_count = attempts_count + 1 WHERE id = ?",
                    (row["id"],),
                )
                remaining = 5 - (attempts + 1)
                raise ValueError(f"Mã OTP không chính xác. Bạn còn {remaining} lần thử.")

            now_str = utc_now_iso()
            conn.execute(
                "UPDATE email_verifications SET verified_at = ? WHERE id = ?",
                (now_str, row["id"]),
            )

            new_hash = hash_password(new_password)
            conn.execute(
                "UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL, email_verified = 1 WHERE id = ?",
                (new_hash, user["id"]),
            )
            conn.execute(
                "UPDATE password_reset_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL",
                (now_str, user["id"]),
            )

        # Invalidate all active sessions for security
        cls.revoke_all_sessions(user["id"])
        log_audit_event(
            clean_email,
            "PASSWORD_RESET_SUCCESS",
            user_id=user["id"],
            ip_address=ip_address,
            user_agent=user_agent,
            details={"method": "otp"},
        )
        return {"success": True, "message": "Mật khẩu của bạn đã được đặt lại thành công! Vui lòng đăng nhập lại."}


    @classmethod
    def change_password(cls, user_id: str, old_password: str, new_password: str) -> Dict[str, Any]:
        """Change user password while authenticated."""
        user = cls.get_user_by_id(user_id)
        if not user:
            raise ValueError("Người dùng không tồn tại.")

        if not verify_password(old_password, user["password_hash"]):
            raise ValueError("Mật khẩu hiện tại không chính xác.")

        new_hash = hash_password(new_password)
        with get_db() as conn:
            conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, user_id))

        log_audit_event(user["email"], "PASSWORD_CHANGE", user_id=user_id)
        return {"success": True, "message": "Đổi mật khẩu thành công!"}


auth_service = AuthService()
