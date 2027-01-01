"""Quant Strategy Configuration REST API Routes.

Two-tier configuration: every parameter resolves as
``user override -> system default -> factory constant``.

Endpoints:
1. Fetch the caller's effective parameters (GET /api/strategy/config)
2. Persist parameters (PUT /api/strategy/config)
   - admin  -> updates the system defaults shared by every account
   - user   -> stores a personal override, leaving system defaults untouched
3. Drop overrides / restore factory defaults (POST /api/strategy/config/reset)

The response contract (``version``/``updatedAt``/``hash``/``parameters``) is kept
byte-compatible with the previous file-backed implementation because the live
trading engine polls this endpoint for its risk parameters.
"""

from __future__ import annotations

import hashlib
import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel

from src.admin.service import admin_service
from src.auth.dependencies import get_current_user
from src.db.connection import get_db
from src.db.seed_data import QUANT_STRATEGY_CATEGORY
from src.services.cache_service import config_cache
from src.services.user_config_service import user_config_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/strategy", tags=["Quant Strategy Configuration"])

DEFAULT_PARAMETERS: Dict[str, Any] = {
    "kaufmanErMin": 0.50,
    "choppyErMin": 0.60,
    "zScoreLongMax": 1.20,
    "zScoreShortMin": -1.20,
    "rsiLongMin": 38.0,
    "rsiLongMax": 65.0,
    "rsiShortMin": 35.0,
    "rsiShortMax": 62.0,
    "minSetupScore": 75,
    "minChoppyScore": 80,
    "macroShortLock": 65,
    "antiKnifeScore": 50,
    "extremeFearScore": 30,
    "scalpTp": 25.0,
    "timeDecayMin": 15,
    "timeDecayPnl": -10.0,
    "verticalTimeout": 30,
    "breakevenRoi": 10.0,
    "hardCircuit": -35.0,
    "dynamicSlFloor": 3.5,
    "maxSameDir": 3,
    "maxSlots": 5,
    "defaultLeverage": 10,
    "marginPerTrade": 50.0,
    "atrWhiplashCap": 3.5,
}


def _calculate_hash(params: Dict[str, Any]) -> str:
    raw = json.dumps(params, sort_keys=True)
    return hashlib.md5(raw.encode("utf-8")).hexdigest()[:8]


def _coerce_known_parameters(raw_params: Dict[str, Any]) -> Dict[str, Any]:
    """Keep only known keys and coerce them to the factory value's type."""
    cleaned: Dict[str, Any] = {}
    for key, value in raw_params.items():
        if key not in DEFAULT_PARAMETERS:
            continue
        try:
            cleaned[key] = type(DEFAULT_PARAMETERS[key])(value)
        except (TypeError, ValueError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Giá trị không hợp lệ cho tham số '{key}'.",
            )
    return cleaned


def _config_metadata(user_id: Optional[str]) -> tuple[str, str]:
    """Return ``(version, updatedAt)`` describing the caller's effective config.

    ``version`` counts system-level revisions so the UI badge still moves when an
    admin retunes the strategy; ``updatedAt`` is the most recent write affecting
    this caller, whether it landed on the system default or their own override.
    """
    fallback_ts = datetime.now(timezone.utc).isoformat()
    try:
        with get_db() as conn:
            revisions = conn.execute(
                "SELECT COUNT(*) AS c FROM system_config_history WHERE category = ?",
                (QUANT_STRATEGY_CATEGORY,),
            ).fetchone()
            revision_count = int(revisions["c"]) if revisions else 0

            system_ts = conn.execute(
                "SELECT MAX(updated_at) AS ts FROM system_default_config WHERE category = ?",
                (QUANT_STRATEGY_CATEGORY,),
            ).fetchone()
            timestamps = [system_ts["ts"]] if system_ts and system_ts["ts"] else []

            if user_id:
                user_ts = conn.execute(
                    "SELECT MAX(updated_at) AS ts FROM user_config WHERE user_id = ? AND category = ?",
                    (user_id, QUANT_STRATEGY_CATEGORY),
                ).fetchone()
                if user_ts and user_ts["ts"]:
                    timestamps.append(user_ts["ts"])

        return f"1.0.{revision_count}", max(timestamps) if timestamps else fallback_ts
    except Exception as exc:  # pragma: no cover - metadata must never break config reads
        logger.warning("Could not derive quant config metadata: %s", exc)
        return "1.0.0", fallback_ts


def _resolve_parameters(user_id: Optional[str]) -> Dict[str, Any]:
    """Merge factory constants, system defaults and the caller's overrides."""
    try:
        resolved = user_config_service.get_resolved_config(user_id, QUANT_STRATEGY_CATEGORY)
    except Exception as exc:
        logger.error("Failed to resolve quant config from database: %s", exc)
        resolved = {}

    merged = DEFAULT_PARAMETERS.copy()
    for key, value in resolved.items():
        if key in DEFAULT_PARAMETERS:
            merged[key] = value
    return merged


def _build_config_payload(user_id: Optional[str]) -> Dict[str, Any]:
    parameters = _resolve_parameters(user_id)
    version, updated_at = _config_metadata(user_id)
    return {
        "version": version,
        "updatedAt": updated_at,
        "hash": _calculate_hash(parameters),
        "parameters": parameters,
    }


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"


class UpdateConfigRequest(BaseModel):
    parameters: Dict[str, Any]


@router.get("/config")
async def get_strategy_config(
    response: Response,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Return the effective quant configuration for the signed-in account."""
    _no_store(response)
    user_id = current_user["id"]
    cache_key = f"quant_config_{user_id}"
    return config_cache.get_or_set(cache_key, lambda: _build_config_payload(user_id))


@router.put("/config")
async def update_strategy_config(
    payload: UpdateConfigRequest,
    response: Response,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Persist parameters as a system default (admin) or personal override (user)."""
    cleaned = _coerce_known_parameters(payload.parameters)
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Không có tham số hợp lệ nào được gửi lên.",
        )

    user_id = current_user["id"]
    is_admin = current_user.get("role") == "admin"

    if is_admin:
        try:
            admin_service.update_system_configs(
                admin_id=user_id,
                category=QUANT_STRATEGY_CATEGORY,
                configs=cleaned,
                reason="Quant Strategy Settings update",
            )
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        logger.info("[QUANT_CONFIG] Admin %s updated %d system defaults.", user_id, len(cleaned))
    else:
        for key, value in cleaned.items():
            user_config_service.set_user_config(user_id, QUANT_STRATEGY_CATEGORY, key, value)
        logger.info("[QUANT_CONFIG] User %s stored %d personal overrides.", user_id, len(cleaned))

    # Invalidate cache so subsequent reads pick up fresh values
    config_cache.clear()

    _no_store(response)
    return _build_config_payload(user_id)


@router.post("/config/reset")
async def reset_strategy_config(
    response: Response,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Reset to inherited values.

    A regular user drops their overrides and falls back to the system defaults.
    An admin additionally restores the system defaults to the factory constants,
    matching what this endpoint did before the two-tier split.
    """
    user_id = current_user["id"]
    user_config_service.reset_user_config(user_id, QUANT_STRATEGY_CATEGORY)

    if current_user.get("role") == "admin":
        try:
            admin_service.update_system_configs(
                admin_id=user_id,
                category=QUANT_STRATEGY_CATEGORY,
                configs=DEFAULT_PARAMETERS.copy(),
                reason="Quant Strategy factory reset",
            )
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        logger.info("[QUANT_CONFIG] Admin %s restored factory system defaults.", user_id)
    else:
        logger.info("[QUANT_CONFIG] User %s cleared personal overrides.", user_id)

    # Invalidate cache
    config_cache.clear()

    _no_store(response)
    return _build_config_payload(user_id)
