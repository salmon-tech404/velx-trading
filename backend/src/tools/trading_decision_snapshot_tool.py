"""Read-only tool: retrieve the immutable entry-decision snapshot for a trade.

This is the tool that lets the AI answer "why LONG {symbol}" from the actual
indicator/score breakdown recorded at the moment the entry was decided
(backend/src/agents/batch_loop_coordinator.py._persist_trade_decision), instead
of reconstructing a plausible-sounding reason after the fact.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from src.agent.tools import BaseTool
from src.db.connection import get_db

_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
DECISION_LEDGER_PATH = _BACKEND_DIR / "data" / "decision_ledger.jsonl"


class TradingGetDecisionSnapshotTool(BaseTool):
    """Look up a trade's decision_ref and return the matching ledger record."""

    name = "trading_get_decision_snapshot"
    description = (
        "Retrieve the frozen decision snapshot recorded at the moment a trade's entry was "
        "decided — the exact indicator values (RSI, trend, volume ratio, ADX), the composite "
        "score, the selection rule, and the risk plan. This is the ONLY legitimate source for "
        "answering 'why did we go LONG/SHORT on {symbol}'. Pass either trade_id (from "
        "trading_get_open_trades / trading_get_trade_history) or symbol (uses the most recent "
        "trade for that symbol). If decision_ref is null on the trade row, or no matching "
        "ledger record is found, this tool returns found=false — in that case you MUST tell "
        "the user no decision data was recorded for that trade instead of inventing a reason."
    )
    parameters = {
        "type": "object",
        "properties": {
            "trade_id": {"type": "string", "description": "Exact trade id from the trades table"},
            "symbol": {"type": "string", "description": "Symbol; uses the most recent trade if trade_id is not given"},
        },
        "required": [],
    }

    def execute(self, **kwargs: Any) -> str:
        trade_id = kwargs.get("trade_id")
        symbol = kwargs.get("symbol")
        if not trade_id and not symbol:
            return json.dumps(
                {"status": "error", "error": "provide either trade_id or symbol"},
                ensure_ascii=False,
            )

        try:
            with get_db() as conn:
                if trade_id:
                    cur = conn.execute(
                        "SELECT id, symbol, decision_ref FROM trades WHERE id = ?", [trade_id]
                    )
                else:
                    cur = conn.execute(
                        "SELECT id, symbol, decision_ref FROM trades WHERE symbol = ? "
                        "ORDER BY opened_at DESC LIMIT 1",
                        [symbol.upper()],
                    )
                row = cur.fetchone()
        except Exception as exc:
            return json.dumps({"status": "error", "error": str(exc)}, ensure_ascii=False)

        if row is None:
            return json.dumps({"status": "ok", "found": False, "reason": "no matching trade row"}, ensure_ascii=False)

        row = dict(row)
        decision_ref = row.get("decision_ref")
        if not decision_ref:
            return json.dumps(
                {"status": "ok", "found": False, "reason": "trade has no decision_ref recorded", "trade": row},
                ensure_ascii=False,
                default=str,
            )

        record = self._find_ledger_record(decision_ref)
        if record is None:
            return json.dumps(
                {"status": "ok", "found": False, "reason": "decision_ref set but no matching ledger record found", "trade": row},
                ensure_ascii=False,
                default=str,
            )

        return json.dumps({"status": "ok", "found": True, "trade": row, "decision_snapshot": record}, ensure_ascii=False, default=str)

    @staticmethod
    def _find_ledger_record(record_hash: str) -> dict[str, Any] | None:
        if not DECISION_LEDGER_PATH.exists():
            return None
        with DECISION_LEDGER_PATH.open("r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if record.get("record_hash") == record_hash:
                    return record
        return None
