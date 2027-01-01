"""Authentication REST API Routes."""

from __future__ import annotations

import logging
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from src.auth.dependencies import get_current_user
from src.auth.jwt_utils import REFRESH_TOKEN_EXPIRE_DAYS
from src.auth.models import (
    AuthResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    ResetPasswordOtpRequest,
    UserResponse,
    VerifyEmailRequest,
    VerifyOtpRequest,
    ResendOtpRequest,
)

from src.auth.service import auth_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["Authentication & Accounts"])

COOKIE_NAME = "veltrix_refresh_token"


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    """Set secure httpOnly refresh token cookie."""
    max_age = REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    response.set_cookie(
        key=COOKIE_NAME,
        value=refresh_token,
        max_age=max_age,
        httponly=True,
        secure=False,  # Set to True in HTTPS production environments
        samesite="lax",
        path="/",
    )


def _clear_refresh_cookie(response: Response) -> None:
    """Clear refresh token cookie."""
    response.delete_cookie(key=COOKIE_NAME, path="/")


def _get_client_meta(request: Request) -> tuple[str, str]:
    ip = request.client.host if request.client else "127.0.0.1"
    ua = request.headers.get("user-agent", "")
    return ip, ua


@router.post("/register", summary="Register a new account")
async def register(req: RegisterRequest, request: Request):
    ip, ua = _get_client_meta(request)
    try:
        res = auth_service.register(req.email, req.password, ip_address=ip, user_agent=ua)
        return {"success": True, **res}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("Registration error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi hệ thống khi đăng ký.")


@router.post("/verify-email", summary="Verify email address")
async def verify_email(req: VerifyEmailRequest):
    try:
        res = auth_service.verify_email(req.token)
        return res
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("Email verification error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi xác thực email.")


@router.post("/verify-otp", response_model=AuthResponse, summary="Verify 6-digit OTP and login immediately")
async def verify_otp(req: VerifyOtpRequest, request: Request, response: Response):
    ip, ua = _get_client_meta(request)
    try:
        user_safe, access_token, raw_refresh_token = auth_service.verify_otp(
            req.email, req.otp, ip_address=ip, user_agent=ua
        )
        _set_refresh_cookie(response, raw_refresh_token)
        return AuthResponse(
            success=True,
            user=UserResponse(**user_safe),
            access_token=access_token,
            refresh_token=raw_refresh_token,
            message="Xác thực OTP thành công! Tài khoản đã được kích hoạt.",
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("OTP verification error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi xác thực mã OTP.")


@router.post("/resend-otp", summary="Resend 6-digit OTP code")
async def resend_otp(req: ResendOtpRequest):
    try:
        res = auth_service.resend_otp(req.email)
        return res
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("Resend OTP error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi cấp lại mã OTP.")


@router.post("/login", response_model=AuthResponse, summary="Log in with email & password")
async def login(req: LoginRequest, request: Request, response: Response):
    ip, ua = _get_client_meta(request)
    try:
        user_safe, access_token, raw_refresh_token = auth_service.login(
            req.email, req.password, ip_address=ip, user_agent=ua
        )
        _set_refresh_cookie(response, raw_refresh_token)
        return AuthResponse(
            success=True,
            user=UserResponse(**user_safe),
            access_token=access_token,
            refresh_token=raw_refresh_token,
            message="Đăng nhập thành công!",
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("Login error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi hệ thống khi đăng nhập.")


@router.post("/refresh", response_model=AuthResponse, summary="Refresh access token")
async def refresh_token(request: Request, response: Response):
    raw_refresh = request.cookies.get(COOKIE_NAME)
    if not raw_refresh:
        # Fallback to authorization header or json body if cookie unavailable
        auth_header = request.headers.get("x-refresh-token")
        raw_refresh = auth_header

    if not raw_refresh:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Thiếu refresh token.")

    ip, ua = _get_client_meta(request)
    try:
        user_safe, new_access, new_refresh = auth_service.refresh_session(
            raw_refresh, ip_address=ip, user_agent=ua
        )
        _set_refresh_cookie(response, new_refresh)
        return AuthResponse(
            success=True,
            user=UserResponse(**user_safe),
            access_token=new_access,
            refresh_token=new_refresh,
        )
    except ValueError as exc:
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc))
    except Exception as exc:
        logger.error("Token refresh error: %s", exc)
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi làm mới token.")


@router.post("/logout", summary="Log out of current session")
async def logout(request: Request, response: Response):
    raw_refresh = request.cookies.get(COOKIE_NAME)
    if raw_refresh:
        auth_service.revoke_refresh_token(raw_refresh)
    _clear_refresh_cookie(response)
    return {"success": True, "message": "Đã đăng xuất thành công."}


@router.post("/logout-all", summary="Log out from all devices")
async def logout_all(
    request: Request,
    response: Response,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    auth_service.revoke_all_sessions(current_user["id"])
    _clear_refresh_cookie(response)
    return {"success": True, "message": "Đã đăng xuất khỏi tất cả các thiết bị."}


@router.post("/forgot-password", summary="Request password reset token")
async def forgot_password(req: ForgotPasswordRequest, request: Request):
    ip, _ = _get_client_meta(request)
    try:
        res = auth_service.forgot_password(req.email, ip_address=ip)
        return {"success": True, **res}
    except Exception as exc:
        logger.error("Forgot password error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi yêu cầu đặt lại mật khẩu.")


@router.post("/reset-password", summary="Reset password using token")
async def reset_password(req: ResetPasswordRequest, request: Request):
    ip, _ = _get_client_meta(request)
    try:
        res = auth_service.reset_password(req.token, req.new_password, ip_address=ip)
        return res
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("Reset password error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi đặt lại mật khẩu.")


@router.post("/reset-password-otp", summary="Reset password using 6-digit OTP")
async def reset_password_otp(req: ResetPasswordOtpRequest, request: Request):
    ip, ua = _get_client_meta(request)
    try:
        res = auth_service.reset_password_with_otp(
            req.email, req.otp, req.new_password, ip_address=ip, user_agent=ua
        )
        return res
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("Reset password with OTP error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi đặt lại mật khẩu bằng OTP.")



@router.post("/change-password", summary="Change password for authenticated user")
async def change_password(
    req: ChangePasswordRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    try:
        res = auth_service.change_password(current_user["id"], req.old_password, req.new_password)
        return res
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("Change password error: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Lỗi đổi mật khẩu.")


@router.get("/me", response_model=UserResponse, summary="Get current logged in user profile")
async def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        email=current_user["email"],
        role=current_user["role"],
        is_active=bool(current_user["is_active"]),
        email_verified=bool(current_user["email_verified"]),
        created_at=current_user["created_at"],
        last_login_at=current_user.get("last_login_at"),
    )
