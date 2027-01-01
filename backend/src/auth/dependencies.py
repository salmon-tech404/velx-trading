"""FastAPI dependencies for user authentication and role verification."""

from __future__ import annotations

from typing import Any, Dict, Optional
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from src.auth.jwt_utils import decode_access_token
from src.auth.service import auth_service

security_bearer = HTTPBearer(auto_error=False)

#: Dedicated header for the end-user JWT. The Web UI also sends the shared
#: operator key in ``Authorization`` for the legacy ``src.api.security`` routes,
#: so the two credential systems must not compete for the same header.
USER_TOKEN_HEADER = "X-User-Token"


async def get_current_user_optional(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
) -> Optional[Dict[str, Any]]:
    """Resolve the current user from JWT Bearer token if provided.

    Returns None for Guest users without raising an error.
    """
    token = request.headers.get(USER_TOKEN_HEADER)
    if not token:
        if credentials:
            token = credentials.credentials
        elif "access_token" in request.cookies:
            token = request.cookies.get("access_token")

    if not token:
        return None

    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return None

    user = auth_service.get_user_by_id(payload["sub"])
    if not user or not user["is_active"]:
        return None

    # Single-Device Policy (Zalo-style): Check if token session has been superseded by a newer login
    token_session_ver = payload.get("session_version")
    user_session_ver = user.get("session_version", 1)
    if token_session_ver is not None and token_session_ver < user_session_ver:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="SESSION_TERMINATED_BY_ANOTHER_DEVICE",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


async def get_current_user(
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional),
) -> Dict[str, Any]:
    """Require an authenticated active user. Raises 401 if missing/invalid."""
    if not current_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return current_user


async def require_admin(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Require the authenticated user to have the 'admin' role. Raises 403 otherwise."""
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Quyền truy cập bị từ chối. Tính năng này chỉ dành cho Quản trị viên (Admin).",
        )
    return current_user
