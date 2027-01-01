"""API Key Management Routes for Vibe Trading.

Provides endpoints to inspect, save, and delete keys using the 2-tier architecture:
- Priority 1: User input saved in backend/data/api_keys.json
- Priority 2: Fallback to .env
"""

from __future__ import annotations

import logging
from typing import Dict, Optional
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from src.services.key_manager import key_manager, normalize_key_name

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/keys", tags=["API Key Management"])


class SaveKeysRequest(BaseModel):
    """Payload for updating one or more API keys."""
    keys: Dict[str, Optional[str]] = Field(..., description="Dictionary of canonical or aliased key names to values")


@router.get("", summary="Get all canonical keys status")
def get_keys_status():
    """Return status, sources (json/env/none), and masked values for all keys."""
    try:
        data = key_manager.get_all_keys_status(include_raw=False)
        return {"success": True, "keys": data}
    except Exception as exc:
        logger.error("Failed to retrieve keys status: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/raw", summary="Get unmasked values for settings edit mode")
def get_keys_raw():
    """Return all keys including raw unmasked values for local settings forms."""
    try:
        data = key_manager.get_all_keys_status(include_raw=True)
        return {"success": True, "keys": data}
    except Exception as exc:
        logger.error("Failed to retrieve raw keys: %s", exc)
        raise HTTPException(status_code=500, detail=str(exc))


@router.put("", summary="Save API keys to api_keys.json (Priority 1)")
def update_keys(req: SaveKeysRequest):
    """Save user-provided keys to backend/data/api_keys.json and update runtime environment."""
    try:
        updated = key_manager.save_keys(req.keys)
        return {
            "success": True,
            "message": "Đã lưu API Keys thành công vào file cấu hình JSON.",
            "keys": updated,
        }
    except Exception as exc:
        logger.error("Failed to save keys: %s", exc)
        raise HTTPException(status_code=500, detail=f"Không thể lưu API keys: {str(exc)}")


@router.delete("/{key_name}", summary="Delete a key from api_keys.json")
def delete_key(key_name: str):
    """Remove a key from api_keys.json so it falls back to .env."""
    canonical = normalize_key_name(key_name)
    success = key_manager.delete_key(canonical)
    status_data = key_manager.get_all_keys_status()
    return {
        "success": True,
        "deleted_from_json": success,
        "message": f"Đã xóa {canonical} khỏi file JSON. Hệ thống sẽ fallback về .env nếu có.",
        "key_status": status_data.get(canonical),
        "keys": status_data,
    }
