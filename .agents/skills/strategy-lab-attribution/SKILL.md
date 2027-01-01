---
name: strategy-lab-attribution
description: >-
  Quantitative post-mortem trade attribution, strategy rule validation, and parameter
  optimization advisory for Strategy Lab. Use this skill whenever the user asks to analyze
  closed trades, check why a trade hit stop loss or take profit, inspect strategy rules
  (KAMA, Liquidity Sweep, Mean Reversion), or optimize quant trading parameters.
---

# Strategy Lab Quantitative Attribution Skill

This skill equips Antigravity with specialized workflows to audit closed trading positions, match execution telemetry against institutional quantitative strategy rules, and generate structured issue post-mortem reports.

## Available Capabilities & MCP Tools

The Strategy Lab MCP server exposes 4 tools configured in Antigravity:

1. `get_closed_trades`:
   - Filter closed positions by timeframe, token symbol, strategy mode, and outcome (`WIN` or `LOSS`).
   - Run command: `python backend/mcp_server.py` or invoke via MCP.

2. `get_trade_detail`:
   - Inspect full 4-tier telemetry for a trade ID: Kaufman Efficiency Ratio (ER), RSI, Z-Score, Market Regime, Breadth, Taker Buy Flow, Barrier Hit, hold minutes, SL/TP prices.

3. `get_strategy_knowledge`:
   - Retrieve full mathematical formulas, parameter thresholds, and post-mortem heuristics from `backend/data/knowledge_base/` (`STRAT-001` through `STRAT-006`).

4. `analyze_closed_trades`:
   - 1-click end-to-end execution: creates an immutable snapshot, runs quantitative attribution, validates schema, and writes a Markdown report to `backend/data/issues/issue_YYYYMMDD_HHMMSS_<run_id>.md`.

## Attribution Guidelines

- **Rulebook Matching:** Always compare observed trade telemetry against the expected rule threshold (e.g. Observed Kaufman ER 0.28 vs Minimum ER 0.55).
- **Separation of Noise vs Systemic Vulnerabilities:** Do not recommend strategy rule changes based on 1-2 random outlier losses. Only recommend adjustments when supported by statistically significant patterns across multiple trades.
- **Safety Principle (Advisory Only):** Parameter modifications are strictly advisory for human operator approval. Never modify production code or place live orders automatically.
