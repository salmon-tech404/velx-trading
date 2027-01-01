"""User configuration and custom preference endpoints."""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from src.auth.dependencies import get_current_user, get_current_user_optional
from src.services.user_config_service import user_config_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/user", tags=["User Preferences & Exchange Keys"])


class UpdateParamRequest(BaseModel):
    key: str
    value: Any


class MigrateGuestRequest(BaseModel):
    guest_data: Dict[str, Any]


class SaveExchangeKeysRequest(BaseModel):
    mode: str = "testnet"  # 'testnet' | 'mainnet'
    apiKey: str
    apiSecret: str


@router.get("/config/{category}", summary="Get configuration for a category (User override or System default)")
async def get_category_config(
    category: str,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional),
):
    user_id = current_user["id"] if current_user else None
    resolved = user_config_service.get_resolved_config(user_id, category)
    return {
        "success": True,
        "category": category,
        "is_guest": user_id is None,
        "config": resolved,
    }


@router.put("/config/{category}", summary="Update a user custom parameter")
async def update_user_param(
    category: str,
    req: UpdateParamRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    try:
        user_config_service.set_user_config(current_user["id"], category, req.key, req.value)
        return {"success": True, "message": f"Đã lưu thông số {req.key} thành công."}
    except Exception as exc:
        logger.error("Failed to update user config: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể lưu thông số cấu hình.")


@router.post("/config/{category}/reset", summary="Reset user custom settings back to System Defaults")
async def reset_user_config_to_defaults(
    category: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    try:
        user_config_service.reset_user_config(current_user["id"], category)
        defaults = user_config_service.get_system_defaults(category)
        return {
            "success": True,
            "message": "Đã khôi phục về thông số mặc định của hệ thống do Quản trị viên thiết lập.",
            "config": defaults,
        }
    except Exception as exc:
        logger.error("Failed to reset user config: %s", exc)
        raise HTTPException(status_code=500, detail="Lỗi khi khôi phục thông số mặc định.")


@router.post("/migrate-guest", summary="Migrate localStorage configurations to user database account")
async def migrate_guest_config(
    req: MigrateGuestRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    try:
        count = user_config_service.migrate_guest_data(current_user["id"], req.guest_data)
        return {
            "success": True,
            "migrated_count": count,
            "message": f"Đã đồng bộ {count} thông số cấu hình từ trình duyệt lên tài khoản thành công.",
        }
    except Exception as exc:
        logger.error("Failed to migrate guest config: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể đồng bộ cấu hình.")


@router.get("/api-keys", summary="Get status and masked Binance API keys of user")
async def get_user_api_keys(current_user: Dict[str, Any] = Depends(get_current_user)):
    try:
        is_admin = current_user.get("role") == "admin"
        keys = user_config_service.get_user_exchange_keys(current_user["id"], is_admin=is_admin)
        return {"success": True, "keys": keys}
    except Exception as exc:
        logger.error("Failed to fetch user API keys: %s", exc)
        raise HTTPException(status_code=500, detail="Không thể tải trạng thái API Keys.")


@router.put("/api-keys", summary="Save encrypted Binance API key and secret for user")
async def save_user_api_keys(
    req: SaveExchangeKeysRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if req.mode not in ("testnet", "mainnet"):
        raise HTTPException(status_code=400, detail="Chế độ không hợp lệ (chỉ nhận 'testnet' hoặc 'mainnet').")
    if not req.apiKey.strip() or not req.apiSecret.strip():
        raise HTTPException(status_code=400, detail="API Key và API Secret không được để trống.")

    try:
        user_config_service.save_user_exchange_keys(
            user_id=current_user["id"],
            mode=req.mode,
            api_key=req.apiKey,
            api_secret=req.apiSecret,
        )
        return {
            "success": True,
            "message": f"Đã mã hóa và lưu Binance API Key [{req.mode.upper()}] an toàn vào cơ sở dữ liệu.",
        }
    except Exception as exc:
        logger.error("Failed to save user exchange keys: %s", exc)
        raise HTTPException(status_code=500, detail="Lỗi khi lưu và mã hóa API Keys.")
