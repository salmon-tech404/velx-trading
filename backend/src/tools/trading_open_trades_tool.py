"""Read-only tool: list currently open trades from the `trades` table."""

from __future__ import annotations

import json
from typing import Any

from src.agent.tools import BaseTool
from src.db.connection import get_db


class TradingGetOpenTradesTool(BaseTool):
    """Return every trade row with status='OPEN' — the fund's live/demo open positions."""

    name = "trading_get_open_trades"
    description = (
        "List all currently open trades/positions (status='OPEN') from the trading "
        "database, with symbol, side, entry_price, opened_at, and the strategy/indicator "
        "values recorded at entry. Use this to answer 'how many orders are open' or "
        "'what positions do we have right now'. Only report the rows this tool returns — "
        "if the list is empty, say there are no open trades rather than guessing."
    )
    parameters = {"type": "object", "properties": {}, "required": []}

    def execute(self, **kwargs: Any) -> str:
        try:
            with get_db() as conn:
                cur = conn.execute(
                    """
                    SELECT id, symbol, side, entry_price, leverage, margin_usd,
                           opened_at, rsi, market_regime, market_score, strategy, decision_ref
                    FROM trades
                    WHERE status = 'OPEN'
                    ORDER BY opened_at DESC
                    """
                )
                rows = [dict(r) for r in cur.fetchall()]
            return json.dumps({"status": "ok", "count": len(rows), "open_trades": rows}, ensure_ascii=False, default=str)
        except Exception as exc:
            return json.dumps({"status": "error", "error": str(exc)}, ensure_ascii=False)
