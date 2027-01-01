"""Admin REST API Routes.

All endpoints in this module strictly require Administrator authorization.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from src.admin.models import (
    AdminDirectVerifyRequest,
    AdminOtpRegenerateRequest,
    UpdateSystemConfigsRequest,
    UserNoteCreateRequest,
    UserRoleUpdateRequest,
    UserStatusUpdateRequest,
)
from src.admin.service import admin_service
from src.auth.dependencies import require_admin
from src.auth.service import auth_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin Management & Analytics"],
    dependencies=[Depends(require_admin)],
)


# ---------------------------------------------------------------------------
# 1. User Management
# ---------------------------------------------------------------------------
@router.get("/users", summary="List all users with trading statistics")
async def list_users(
    search: Optional[str] = Query(None, description="Search by email"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    try:
        return admin_service.list_users(search=search, limit=limit, offset=offset)
    except Exception as exc:
        logger.error("Failed to list users: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải danh sách người dùng.")


@router.get("/users/{user_id}", summary="Get detailed profile, sessions, configs and audit logs of a user")
async def get_user_detail(user_id: str):
    user = admin_service.get_user_detail(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")
    return {"success": True, "user": user}


@router.put("/users/{user_id}/status", summary="Lock or unlock a user account")
async def update_user_status(user_id: str, req: UserStatusUpdateRequest, admin_user: Dict[str, Any] = Depends(require_admin)):
    if user_id == admin_user["id"] and not req.is_active:
        raise HTTPException(status_code=400, detail="Bạn không thể tự khóa tài khoản Admin của chính mình.")
    try:
        admin_service.set_user_status(user_id, req.is_active)
        return {"success": True, "message": f"Đã {'mở khóa' if req.is_active else 'khóa'} tài khoản thành công."}
    except Exception as exc:
        logger.error("Failed to update user status: %s", exc)
        raise HTTPException(status_code=500, detail="Lỗi khi cập nhật trạng thái người dùng.")


@router.put("/users/{user_id}/role", summary="Change user role (user / admin)")
async def update_user_role(user_id: str, req: UserRoleUpdateRequest, admin_user: Dict[str, Any] = Depends(require_admin)):
    if user_id == admin_user["id"] and req.role != "admin":
        raise HTTPException(status_code=400, detail="Bạn không thể tự hạ quyền Admin của chính mình.")
    try:
        admin_service.set_user_role(user_id, req.role)
        return {"success": True, "message": f"Đã cập nhật vai trò thành '{req.role}'."}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error("Failed to update user role: %s", exc)
        raise HTTPException(status_code=500, detail="Lỗi khi cập nhật vai trò.")


@router.post("/users/{user_id}/force-logout", summary="Force logout user from all active sessions")
async def force_logout_user(user_id: str):
    try:
        revoked = admin_service.force_logout(user_id)
        return {"success": True, "revoked_sessions": revoked, "message": f"Đã thu hồi {revoked} phiên đăng nhập của người dùng."}
    except Exception as exc:
        logger.error("Failed to force logout user: %s", exc)
        raise HTTPException(status_code=500, detail="Lỗi khi force logout.")


@router.post("/users/{user_id}/notes", summary="Add strategy advisory note for user")
async def add_user_note(user_id: str, req: UserNoteCreateRequest, admin_user: Dict[str, Any] = Depends(require_admin)):
    try:
        note = admin_service.add_user_note(user_id, admin_user["id"], req.note)
        return {"success": True, "note": note, "message": "Đã lưu nhận xét/tư vấn thành công."}
    except Exception as exc:
        logger.error("Failed to add user note: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể lưu nhận xét.")


@router.get("/users/{user_id}/notes", summary="Get advisory notes for user")
async def get_user_notes(user_id: str):
    try:
        notes = admin_service.get_user_notes(user_id)
        return {"success": True, "notes": notes}
    except Exception as exc:
        logger.error("Failed to get user notes: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải nhận xét.")


# ---------------------------------------------------------------------------
# 2. System Default Configs & History
# ---------------------------------------------------------------------------
@router.get("/configs", summary="Get all system default configs grouped by category")
async def get_system_configs():
    try:
        configs = admin_service.get_all_system_configs()
        return {"success": True, "configs": configs}
    except Exception as exc:
        logger.error("Failed to get system configs: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải cấu hình mặc định.")


@router.put("/configs", summary="Update system default parameters and record audit history")
async def update_system_configs(req: UpdateSystemConfigsRequest, admin_user: Dict[str, Any] = Depends(require_admin)):
    try:
        res = admin_service.update_system_configs(
            admin_id=admin_user["id"],
            category=req.category,
            configs=req.configs,
            reason=req.reason or "Admin update",
        )
        return {
            "success": True,
            **res,
            "message": f"Đã cập nhật {res['count']} thông số mặc định cho danh mục '{req.category}'.",
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error("Failed to update system configs: %s", exc)
        raise HTTPException(status_code=500, detail="Lỗi khi cập nhật cấu hình mặc định.")


@router.get("/configs/history", summary="Get configuration audit history (diffs)")
async def get_config_history(
    limit: int = Query(50, ge=1, le=200),
    category: Optional[str] = Query(None),
):
    try:
        history = admin_service.get_config_history(limit=limit, category=category)
        return {"success": True, "history": history}
    except Exception as exc:
        logger.error("Failed to get config history: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải lịch sử thay đổi cấu hình.")


# ---------------------------------------------------------------------------
# 3. Quantitative Trading Analytics & Performance
# ---------------------------------------------------------------------------
@router.get("/analytics/overview", summary="Overall trading statistics across all users")
async def get_overview_analytics():
    try:
        return {"success": True, "analytics": admin_service.get_overview_analytics()}
    except Exception as exc:
        logger.error("Failed to get overview analytics: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải phân tích tổng hợp.")


@router.get("/analytics/users/{user_id}", summary="User-specific trading performance, equity curve and win/loss bars")
async def get_user_trade_analytics(user_id: str):
    try:
        analytics = admin_service.get_user_trade_analytics(user_id)
        return {"success": True, "analytics": analytics}
    except Exception as exc:
        logger.error("Failed to get user trade analytics: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải phân tích giao dịch người dùng.")


@router.get("/analytics/leaderboard", summary="Top traders ranked by total PnL & Win Rate")
async def get_leaderboard(limit: int = Query(20, ge=1, le=100)):
    try:
        leaderboard = admin_service.get_leaderboard(limit=limit)
        return {"success": True, "leaderboard": leaderboard}
    except Exception as exc:
        logger.error("Failed to get leaderboard: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải bảng xếp hạng.")


# ---------------------------------------------------------------------------
# 4. Security Audit Logs
# ---------------------------------------------------------------------------
@router.get("/audit-logs", summary="Get security & authentication audit logs")
async def get_audit_logs(
    email: Optional[str] = Query(None),
    event_type: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    try:
        logs = admin_service.get_audit_logs(email=email, event_type=event_type, limit=limit, offset=offset)
        return {"success": True, **logs}
    except Exception as exc:
        logger.error("Failed to get audit logs: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải nhật ký bảo mật.")


# ---------------------------------------------------------------------------
# 5. OTP Management & Internal Account Issuance
# ---------------------------------------------------------------------------
@router.get("/otps", summary="Get list of recent OTPs for internal account management")
async def get_otps(limit: int = Query(50, ge=1, le=200)):
    try:
        otps = auth_service.admin_get_otps(limit=limit)
        return {"success": True, "otps": otps}
    except Exception as exc:
        logger.error("Failed to get OTPs: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải danh sách OTP.")


@router.post("/otps/verify-direct", summary="Directly verify and activate a user account (Admin bypass)")
async def admin_verify_direct(req: AdminDirectVerifyRequest):
    try:
        res = auth_service.admin_direct_verify(req.email_or_user_id)
        return res
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error("Failed to directly verify user: %s", exc)
        raise HTTPException(status_code=500, detail="Lỗi khi kích hoạt trực tiếp tài khoản.")


@router.post("/otps/regenerate", summary="Regenerate a new OTP for a user")
async def admin_regenerate_otp(req: AdminOtpRegenerateRequest):
    try:
        res = auth_service.resend_otp(req.email, allow_verified=True)
        return res

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error("Failed to regenerate OTP: %s", exc)
        raise HTTPException(status_code=500, detail="Lỗi khi tạo lại mã OTP.")


# ---------------------------------------------------------------------------
# 7. Telegram Bot Whitelist
# ---------------------------------------------------------------------------


class TelegramWhitelistRequest(BaseModel):
    telegramUserId: str = Field(..., description="Numeric Telegram user id")
    label: Optional[str] = Field(None, description="Who this id belongs to")


@router.get("/telegram/whitelist", summary="List Telegram ids allowed to use the bot")
async def list_telegram_whitelist():
    from src.telegram.auth import TELEGRAM_WHITELIST_CATEGORY, _env_allowed_user_ids

    entries = admin_service.get_all_system_configs()
    rows = [c for c in entries.get("configs", []) if c.get("category") == TELEGRAM_WHITELIST_CATEGORY]

    managed = [
        {
            "telegramUserId": row.get("key"),
            "label": row.get("value"),
            "updatedAt": row.get("updated_at"),
            "source": "admin",
        }
        for row in rows
    ]
    # Ids pinned in .env stay visible but are not removable from the UI.
    env_ids = [
        {"telegramUserId": str(uid), "label": "Từ .env", "source": "env"}
        for uid in sorted(_env_allowed_user_ids())
    ]
    return {"success": True, "entries": managed + env_ids}


@router.post("/telegram/whitelist", summary="Grant a Telegram id access to the bot")
async def add_telegram_whitelist(
    req: TelegramWhitelistRequest,
    current_admin: Dict[str, Any] = Depends(require_admin),
):
    from src.telegram.auth import TELEGRAM_WHITELIST_CATEGORY

    telegram_id = req.telegramUserId.strip()
    if not telegram_id.isdigit():
        raise HTTPException(status_code=400, detail="Telegram user id phải là dãy số.")

    admin_service.update_system_configs(
        admin_id=current_admin["id"],
        category=TELEGRAM_WHITELIST_CATEGORY,
        configs={telegram_id: (req.label or "").strip() or "Telegram user"},
        reason="Telegram whitelist grant",
    )
    return {"success": True, "telegramUserId": telegram_id}


@router.delete("/telegram/whitelist/{telegram_user_id}", summary="Revoke a Telegram id")
async def remove_telegram_whitelist(
    telegram_user_id: str,
    current_admin: Dict[str, Any] = Depends(require_admin),
):
    from src.db.connection import get_db
    from src.telegram.auth import TELEGRAM_WHITELIST_CATEGORY

    clean = telegram_user_id.strip()
    if not clean.isdigit():
        raise HTTPException(status_code=400, detail="Telegram user id phải là dãy số.")

    with get_db() as conn:
        conn.execute(
            "DELETE FROM system_default_config WHERE category = ? AND key = ?",
            (TELEGRAM_WHITELIST_CATEGORY, clean),
        )

    logger.info("Admin %s revoked Telegram access for %s", current_admin["id"], clean)
    return {"success": True, "telegramUserId": clean}
