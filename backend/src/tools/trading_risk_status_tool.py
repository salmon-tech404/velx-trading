"""Read-only tool: global trading halt / kill-switch state."""

from __future__ import annotations

import json
from typing import Any

from src.agent.tools import BaseTool


class TradingGetRiskStatusTool(BaseTool):
    """Wrap src.live.halt (halt_flag_set / read_halt) — the global kill-switch state.

    Deliberately narrow: this reports whether trading is halted, not a full mandate
    or exposure evaluation (that machinery lives under src/live/enforcement.py and
    applies to the live-broker mandate path, which the demo/batch trading loop this
    bot reports on does not use). Do not imply broader risk coverage than this.
    """

    name = "trading_get_risk_status"
    description = (
        "Return whether trading is currently halted (kill-switch) and why, if so. This "
        "reports only the halt flag — it does NOT evaluate position exposure, drawdown, or "
        "mandate limits. If asked about broader risk and this tool doesn't cover it, say so."
    )
    parameters = {
        "type": "object",
        "properties": {
            "broker": {"type": "string", "description": "Optional broker name; omit for the default/global halt flag"},
        },
        "required": [],
    }

    def execute(self, **kwargs: Any) -> str:
        broker = kwargs.get("broker")
        try:
            from src.live.halt import halt_flag_set, read_halt

            halted = halt_flag_set(broker=broker)
            detail = read_halt(broker=broker) if halted else None
            return json.dumps(
                {"status": "ok", "halted": halted, "detail": detail},
                ensure_ascii=False,
                default=str,
            )
        except Exception as exc:
            return json.dumps({"status": "error", "error": str(exc)}, ensure_ascii=False)
