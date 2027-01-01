"""Read-only tool: query closed/open trade history with optional filters."""

from __future__ import annotations

import json
from typing import Any

from src.agent.tools import BaseTool
from src.db.connection import get_db

_ALLOWED_STATUS = {"OPEN", "CLOSED_TP", "CLOSED_SL", "TIMEOUT_VERTICAL_BARRIER"}


class TradingGetTradeHistoryTool(BaseTool):
    """Query the `trades` table with optional symbol/status filters and a row limit."""

    name = "trading_get_trade_history"
    description = (
        "Look up past trades (entry/exit price, pnl, roi_pct, status, close_reason) from "
        "the trading database. Optional filters: symbol (e.g. 'BTCUSDT'), status "
        "('OPEN'|'CLOSED_TP'|'CLOSED_SL'|'TIMEOUT_VERTICAL_BARRIER'), limit (default 20, max 100). "
        "Use this for 'how did BTC do this week', PnL questions, or win/loss history. "
        "Only state numbers this tool actually returns; note that trade-close bookkeeping "
        "was only recently added, so history before that point may be incomplete — say so "
        "if a requested range looks sparse rather than asserting it is complete."
    )
    parameters = {
        "type": "object",
        "properties": {
            "symbol": {"type": "string", "description": "Filter by exact symbol, e.g. BTCUSDT"},
            "status": {"type": "string", "description": "Filter by trade status"},
            "limit": {"type": "integer", "description": "Max rows to return (default 20, max 100)"},
        },
        "required": [],
    }

    def execute(self, **kwargs: Any) -> str:
        symbol = kwargs.get("symbol")
        status = kwargs.get("status")
        if status is not None and status.upper() not in _ALLOWED_STATUS:
            return json.dumps(
                {"status": "error", "error": f"status must be one of {sorted(_ALLOWED_STATUS)}"},
                ensure_ascii=False,
            )
        try:
            limit = int(kwargs.get("limit") or 20)
        except (TypeError, ValueError):
            limit = 20
        limit = max(1, min(limit, 100))

        query = (
            "SELECT id, symbol, side, entry_price, exit_price, leverage, margin_usd, pnl, "
            "roi_pct, opened_at, closed_at, status, close_reason, rsi, market_regime, "
            "market_score, strategy, decision_ref FROM trades WHERE 1=1"
        )
        params: list[Any] = []
        if symbol:
            query += " AND symbol = ?"
            params.append(symbol.upper())
        if status:
            query += " AND status = ?"
            params.append(status.upper())
        query += " ORDER BY opened_at DESC LIMIT ?"
        params.append(limit)

        try:
            with get_db() as conn:
                cur = conn.execute(query, params)
                rows = [dict(r) for r in cur.fetchall()]
            return json.dumps({"status": "ok", "count": len(rows), "trades": rows}, ensure_ascii=False, default=str)
        except Exception as exc:
            return json.dumps({"status": "error", "error": str(exc)}, ensure_ascii=False)
