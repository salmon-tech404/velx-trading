"""Read-only tool: current Binance demo-futures account balance/equity snapshot."""

from __future__ import annotations

import json
from typing import Any

from src.agent.tools import BaseTool


class TradingGetAccountSnapshotTool(BaseTool):
    """Wrap BinanceDemoExecutor.get_account_snapshot() — no new balance logic."""

    name = "trading_get_account_snapshot"
    description = (
        "Return the current Binance Futures Demo account snapshot: available USDT balance "
        "and total equity. Use this for balance/equity questions. This reads the live demo "
        "account directly — if the call fails, report the failure rather than estimating a balance."
    )
    parameters = {"type": "object", "properties": {}, "required": []}

    def execute(self, **kwargs: Any) -> str:
        try:
            from src.agents.binance_demo_executor import BinanceDemoExecutor

            executor = BinanceDemoExecutor()
            snapshot = executor.get_account_snapshot()
            return json.dumps({"status": "ok", "account": snapshot}, ensure_ascii=False, default=str)
        except Exception as exc:
            return json.dumps({"status": "error", "error": str(exc)}, ensure_ascii=False)
