"""FastMCP Server providing 4 mandatory tools for Strategy Lab AI trade attribution."""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
from typing import Any, Dict, List, Optional

from fastmcp import FastMCP

from src.strategy_lab.attribution_engine import run_attribution_pipeline
from src.strategy_lab.knowledge import get_strategy_knowledge as _get_kb
from src.strategy_lab.models import TradeFilterParams
from src.strategy_lab.persistence import load_closed_trades

logger = logging.getLogger("strategy_lab.mcp")

# Initialize FastMCP Server instance
mcp = FastMCP(
    "strategy-lab-analyzer",
    instructions=(
        "Strategy Lab MCP Server: Autonomous quantitative post-mortem trade attribution, "
        "strategy rule verification, and parameter optimization advisory."
    ),
)


@mcp.tool(
    name="get_closed_trades",
    description="Retrieve closed trades list with optional filters for timeframe, token symbol, strategy, and outcome (WIN/LOSS).",
)
def get_closed_trades(
    start_time: Optional[str] = None,
    end_time: Optional[str] = None,
    symbol: Optional[str] = None,
    strategy: Optional[str] = None,
    outcome: Optional[str] = "ALL",
    limit: int = 50,
) -> str:
    """Retrieve closed trades matching filter criteria."""
    try:
        norm_outcome = outcome.upper() if outcome else "ALL"
        if norm_outcome not in ("ALL", "WIN", "LOSS"):
            norm_outcome = "ALL"

        params = TradeFilterParams(
            start_time=start_time,
            end_time=end_time,
            symbol=symbol,
            strategy=strategy,
            outcome=norm_outcome,  # type: ignore
            limit=min(limit, 500),
        )
        trades = load_closed_trades(params)

        results = [
            {
                "id": t.id,
                "symbol": t.symbol,
                "direction": t.direction,
                "entryPrice": t.entry_price,
                "exitPrice": t.exit_price,
                "pnl": t.realized_pnl_usd if t.realized_pnl_usd is not None else t.pnl,
                "pnlPct": t.realized_pnl_pct if t.realized_pnl_pct is not None else t.pnl_pct,
                "status": t.status,
                "closeReason": t.close_reason,
                "entryTime": t.entry_time,
                "exitTime": t.exit_time,
                "marketRegime": t.market_regime,
                "kaufmanEr": t.kaufman_er,
                "rsi": t.rsi,
                "strategy": t.strategy,
            }
            for t in trades
        ]

        return json.dumps({
            "status": "success",
            "total_count": len(results),
            "trades": results,
        }, ensure_ascii=False)
    except Exception as exc:
        logger.error("get_closed_trades failed: %s", exc)
        return json.dumps({"status": "error", "message": str(exc)}, ensure_ascii=False)


@mcp.tool(
    name="get_trade_detail",
    description="Get complete 4-tier quantitative telemetry and rulebook execution parameters for a single trade by ID.",
)
def get_trade_detail(trade_id: str) -> str:
    """Retrieve complete telemetry for an individual trade."""
    try:
        params = TradeFilterParams(trade_ids=[trade_id], limit=1)
        matches = load_closed_trades(params)
        if not matches:
            return json.dumps({
                "status": "error",
                "message": f"Trade '{trade_id}' not found in closed trades ledger.",
            }, ensure_ascii=False)

        trade = matches[0]
        return json.dumps({
            "status": "success",
            "trade": trade.model_dump(by_alias=True),
        }, indent=2, ensure_ascii=False)
    except Exception as exc:
        logger.error("get_trade_detail failed: %s", exc)
        return json.dumps({"status": "error", "message": str(exc)}, ensure_ascii=False)


@mcp.tool(
    name="get_strategy_knowledge",
    description="Read strategy rules, indicator formulas, parameter thresholds, risk management, and post-mortem heuristics from the knowledge repository.",
)
def get_strategy_knowledge(strategy_id: Optional[str] = None) -> str:
    """Retrieve strategy rules and institutional definitions from the knowledge base."""
    try:
        data = _get_kb(strategy_id)
        return json.dumps({
            "status": "success",
            "knowledge": data,
        }, indent=2, ensure_ascii=False)
    except Exception as exc:
        logger.error("get_strategy_knowledge failed: %s", exc)
        return json.dumps({"status": "error", "message": str(exc)}, ensure_ascii=False)


@mcp.tool(
    name="analyze_closed_trades",
    description="Execute an end-to-end AI post-mortem quantitative attribution analysis on closed trades, generating a formal Markdown report.",
)
def analyze_closed_trades(
    outcome: Optional[str] = "ALL",
    symbol: Optional[str] = None,
    strategy_id: Optional[str] = None,
    limit: int = 50,
    model_name: Optional[str] = None,
    provider: Optional[str] = None,
) -> str:
    """Execute end-to-end AI post-mortem trade attribution with 1 command."""
    try:
        norm_outcome = outcome.upper() if outcome else "ALL"
        if norm_outcome not in ("ALL", "WIN", "LOSS"):
            norm_outcome = "ALL"

        params = TradeFilterParams(
            symbol=symbol,
            strategy=strategy_id,
            outcome=norm_outcome,  # type: ignore
            limit=min(limit, 200),
        )

        output, snapshot, run_record, report_path = run_attribution_pipeline(
            filter_params=params,
            strategy_id=strategy_id,
            model_name=model_name,
            provider=provider,
        )

        return json.dumps({
            "status": "success",
            "run_id": run_record.run_id,
            "report_file": run_record.report_file_name,
            "report_path": str(report_path),
            "trades_analyzed": snapshot.trades_count,
            "win_rate": f"{output.statistics.win_rate_pct}%",
            "profit_factor": output.statistics.profit_factor,
            "summary": output.summary,
            "parameter_recommendations_count": len(output.parameter_recommendations),
            "recommendations_preview": [
                {
                    "param": p.param_name,
                    "current": p.current_value,
                    "recommended": p.recommended_value,
                    "change": p.pct_change,
                    "priority": p.priority,
                }
                for p in output.parameter_recommendations[:3]
            ],
        }, indent=2, ensure_ascii=False)
    except Exception as exc:
        logger.error("analyze_closed_trades failed: %s", exc)
        return json.dumps({"status": "error", "message": str(exc)}, ensure_ascii=False)


def main() -> None:
    """CLI entry point for running the FastMCP server."""
    parser = argparse.ArgumentParser(description="Strategy Lab FastMCP Server")
    parser.add_argument(
        "--transport",
        choices=["stdio", "sse", "http"],
        default=os.getenv("STRATEGY_LAB_MCP_TRANSPORT", "stdio"),
        help="Transport protocol (default: stdio)",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.getenv("STRATEGY_LAB_MCP_PORT", "8765")),
        help="Port for SSE/HTTP transport (default: 8765)",
    )
    args = parser.parse_args()

    if args.transport == "stdio":
        mcp.run(transport="stdio")
    elif args.transport == "sse":
        mcp.run(transport="sse", port=args.port)
    elif args.transport == "http":
        mcp.run(transport="http", port=args.port)


if __name__ == "__main__":
    main()
