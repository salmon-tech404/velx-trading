"""Per-account symbol watchlist.

The watchlist used to live only in the browser's localStorage, so it never
followed an account across devices and two traders sharing a machine shared a
list. Every route here resolves the owner from the authenticated session — the
client never supplies a user id.
"""

from __future__ import annotations

import logging
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from src.auth.dependencies import get_current_user
from src.db.connection import get_db

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/watchlist",
    tags=["User Watchlist"],
    dependencies=[Depends(get_current_user)],
)

#: Binance perpetual symbols are uppercase alphanumerics, e.g. BTCUSDT, 1000PEPEUSDT.
_SYMBOL_RE = re.compile(r"^[A-Z0-9]{4,20}$")

DEFAULT_WATCHLIST: List[str] = []


class WatchlistSymbolRequest(BaseModel):
    symbol: str = Field(..., min_length=2, max_length=20)


def _normalize_symbol(raw: str) -> str:
    symbol = (raw or "").strip().upper()
    if not _SYMBOL_RE.match(symbol):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã giao dịch không hợp lệ.",
        )
    return symbol


def _load_symbols(user_id: str) -> List[str]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT symbol FROM user_watchlist WHERE user_id = ? ORDER BY created_at",
            (user_id,),
        ).fetchall()
    return [r["symbol"] for r in rows]


@router.get("")
async def get_watchlist(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Return this account's watchlist."""
    return {"symbols": _load_symbols(current_user["id"])}


@router.post("")
async def add_symbol(
    req: WatchlistSymbolRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Add a symbol; adding one already present is a no-op."""
    symbol = _normalize_symbol(req.symbol)
    user_id = current_user["id"]

    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO user_watchlist (id, user_id, symbol, created_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id, symbol) DO NOTHING
            """,
            (str(uuid.uuid4()), user_id, symbol, datetime.now(timezone.utc).isoformat()),
        )

    return {"symbols": _load_symbols(user_id)}


@router.delete("/{symbol}")
async def remove_symbol(
    symbol: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Remove a symbol from this account's watchlist."""
    clean = _normalize_symbol(symbol)
    user_id = current_user["id"]

    with get_db() as conn:
        conn.execute(
            "DELETE FROM user_watchlist WHERE user_id = ? AND symbol = ?",
            (user_id, clean),
        )

    return {"symbols": _load_symbols(user_id)}


@router.post("/bulk-import")
async def bulk_import(
    symbols: List[str],
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Seed the account list from symbols the browser held before sign-in."""
    user_id = current_user["id"]
    now_str = datetime.now(timezone.utc).isoformat()

    cleaned = []
    for raw in symbols[:100]:
        candidate = (raw or "").strip().upper()
        if _SYMBOL_RE.match(candidate):
            cleaned.append(candidate)

    if cleaned:
        with get_db() as conn:
            for symbol in cleaned:
                conn.execute(
                    """
                    INSERT INTO user_watchlist (id, user_id, symbol, created_at)
                    VALUES (?, ?, ?, ?)
                    ON CONFLICT(user_id, symbol) DO NOTHING
                    """,
                    (str(uuid.uuid4()), user_id, symbol, now_str),
                )

    return {"symbols": _load_symbols(user_id), "imported": len(cleaned)}


def register_watchlist_routes(app: Any) -> None:
    """Register routes onto FastAPI app."""
    app.include_router(router)
