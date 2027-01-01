"""Read-only tool: live price + technical indicators for a symbol.

Thin wrapper around BinanceIntelService.get_technical_metrics, the same call
already used by the Telegram bot's /p and /ai commands — no new market-data
logic, just exposed as an agent tool.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any

from src.agent.tools import BaseTool


class TradingGetTechnicalMetricsTool(BaseTool):
    """Wrap BinanceIntelService.get_technical_metrics(symbol)."""

    name = "trading_get_technical_metrics"
    description = (
        "Fetch live price and technical indicators (RSI, trend, volume ratio, ADX, etc.) for "
        "a crypto symbol from Binance, e.g. symbol='BTCUSDT'. Use this for current market "
        "condition questions. Only report the fields returned — if a field is missing, say so."
    )
    parameters = {
        "type": "object",
        "properties": {
            "symbol": {"type": "string", "description": "Symbol, e.g. BTCUSDT or BTC"},
        },
        "required": ["symbol"],
    }

    def execute(self, **kwargs: Any) -> str:
        symbol = kwargs.get("symbol")
        if not symbol:
            return json.dumps({"status": "error", "error": "missing required argument 'symbol'"}, ensure_ascii=False)

        try:
            from src.services.binance_intel_service import BinanceIntelService

            clean_sym = BinanceIntelService.clean_symbol(str(symbol))
            metrics = asyncio.run(BinanceIntelService.get_technical_metrics(clean_sym))
            return json.dumps({"status": "ok", "symbol": clean_sym, "metrics": metrics}, ensure_ascii=False, default=str)
        except Exception as exc:
            return json.dumps({"status": "error", "error": str(exc)}, ensure_ascii=False)
