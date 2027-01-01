"""Persistence layer for Strategy Lab runs, trade snapshots, and issue reports."""

from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.strategy_lab.models import (
    ClosedTradeTelemetry,
    RunHistoryRecord,
    TradeFilterParams,
    TradeSnapshot,
)

logger = logging.getLogger(__name__)

_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
_DATA_DIR = _BACKEND_DIR / "data"
_DEFAULT_ISSUES_DIR = _DATA_DIR / "issues"
_DEFAULT_TRADES_FILE = _DATA_DIR / "trades" / "closed_trades.json"
_FALLBACK_LOSS_EVENTS_FILE = _DATA_DIR / "loss_events.json"


def get_reports_dir() -> Path:
    """Return configured issues/reports directory, creating it if necessary."""
    configured = os.getenv("STRATEGY_LAB_REPORTS_DIR", "").strip()
    target = Path(configured) if configured else _DEFAULT_ISSUES_DIR
    target.mkdir(parents=True, exist_ok=True)
    return target


def get_snapshots_dir() -> Path:
    """Return snapshots directory under the reports directory."""
    d = get_reports_dir() / "snapshots"
    d.mkdir(parents=True, exist_ok=True)
    return d


def get_ledger_file() -> Path:
    """Return path to runs ledger JSONL file."""
    return get_reports_dir() / "runs_ledger.jsonl"


def get_trades_file() -> Path:
    """Return path to backend synchronized closed trades file."""
    p = _DEFAULT_TRADES_FILE
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


# ---------------------------------------------------------------------------
# Snapshots
# ---------------------------------------------------------------------------


def save_trade_snapshot(snapshot: TradeSnapshot) -> Path:
    """Persist immutable snapshot of trades for reproducible auditability."""
    snap_dir = get_snapshots_dir()
    file_path = snap_dir / f"snapshot_{snapshot.run_id}.json"
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(snapshot.model_dump_json(indent=2))
    return file_path


def load_trade_snapshot(run_id: str) -> Optional[TradeSnapshot]:
    """Load a previously persisted immutable trade snapshot."""
    file_path = get_snapshots_dir() / f"snapshot_{run_id}.json"
    if not file_path.exists():
        return None
    try:
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return TradeSnapshot.model_validate(data)
    except Exception as exc:
        logger.error("Failed to load trade snapshot for %s: %s", run_id, exc)
        return None


# ---------------------------------------------------------------------------
# Runs Ledger
# ---------------------------------------------------------------------------


def save_run_record(record: RunHistoryRecord) -> None:
    """Append a run history record to the ledger."""
    ledger_path = get_ledger_file()
    with open(ledger_path, "a", encoding="utf-8") as f:
        f.write(record.model_dump_json() + "\n")


def update_run_record(
    run_id: str,
    status: str,
    completed_at: Optional[str] = None,
    report_file_name: Optional[str] = None,
    report_file_path: Optional[str] = None,
    token_usage: Optional[Dict[str, int]] = None,
    error: Optional[str] = None,
    executive_summary: Optional[str] = None,
) -> Optional[RunHistoryRecord]:
    """Update a run record in place by rewriting the ledger safely."""
    ledger_path = get_ledger_file()
    if not ledger_path.exists():
        return None

    records: List[Dict[str, Any]] = []
    target_record: Optional[RunHistoryRecord] = None

    with open(ledger_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec_dict = json.loads(line)
                if rec_dict.get("run_id") == run_id:
                    rec_dict["status"] = status
                    if completed_at:
                        rec_dict["completed_at"] = completed_at
                    if report_file_name:
                        rec_dict["report_file_name"] = report_file_name
                    if report_file_path:
                        rec_dict["report_file_path"] = report_file_path
                    if token_usage:
                        rec_dict["token_usage"] = token_usage
                    if error:
                        rec_dict["error"] = error
                    if executive_summary:
                        rec_dict["executive_summary"] = executive_summary
                    target_record = RunHistoryRecord.model_validate(rec_dict)
                records.append(rec_dict)
            except Exception as exc:
                logger.warning("Error reading ledger entry: %s", exc)

    with open(ledger_path, "w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    return target_record


def get_run_record(run_id: str) -> Optional[RunHistoryRecord]:
    """Find a run record by run_id."""
    ledger_path = get_ledger_file()
    if not ledger_path.exists():
        return None

    with open(ledger_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
                if rec.get("run_id") == run_id:
                    return RunHistoryRecord.model_validate(rec)
            except Exception:
                pass
    return None


def list_run_records(limit: int = 50) -> List[RunHistoryRecord]:
    """Retrieve the most recent run records sorted chronologically descending."""
    ledger_path = get_ledger_file()
    if not ledger_path.exists():
        return []

    records: List[RunHistoryRecord] = []
    with open(ledger_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
                records.append(RunHistoryRecord.model_validate(rec))
            except Exception:
                pass

    records.reverse()
    return records[:limit]


# ---------------------------------------------------------------------------
# Trade Storage & Synchronization
# ---------------------------------------------------------------------------


def _as_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _as_int_or_none(value: Any) -> Optional[int]:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def sync_closed_trades_for_user(
    trades_data: List[Dict[str, Any]],
    user_id: str,
    strategy_snapshot: Optional[Dict[str, Any]] = None,
) -> int:
    """Persist an account's closed trades into the shared ``trades`` table.

    Every row carries ``user_id`` so Strategy Lab can analyse one trader without
    ever mixing in another's history. ``telemetry_json`` keeps the original
    payload because the table's columns only cover the accounting fields.

    Returns:
        Total number of closed trades stored for this account.
    """
    from src.db.connection import get_db

    snapshot_raw = json.dumps(strategy_snapshot, ensure_ascii=False) if strategy_snapshot else None

    with get_db() as conn:
        for trade in trades_data:
            trade_id = trade.get("id") or (
                f"TR-{int(datetime.now(timezone.utc).timestamp() * 1000)}-{trade.get('symbol', 'UNKNOWN')}"
            )
            opened_at = _as_int_or_none(trade.get("openedAt") or trade.get("opened_at")) or 0
            closed_at = _as_int_or_none(trade.get("closedAt") or trade.get("closed_at"))

            conn.execute(
                """
                INSERT INTO trades (
                    id, user_id, symbol, side, entry_price, exit_price, leverage, margin_usd,
                    pnl, roi_pct, opened_at, closed_at, status, close_reason,
                    kaufman_er, rsi, market_regime, market_score, strategy,
                    strategy_snapshot, telemetry_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    exit_price = excluded.exit_price,
                    pnl = excluded.pnl,
                    roi_pct = excluded.roi_pct,
                    closed_at = excluded.closed_at,
                    status = excluded.status,
                    close_reason = excluded.close_reason,
                    telemetry_json = excluded.telemetry_json
                """,
                (
                    trade_id,
                    user_id,
                    trade.get("symbol", "UNKNOWN"),
                    trade.get("direction") or trade.get("side") or "LONG",
                    _as_float(trade.get("entryPrice") or trade.get("entry_price")),
                    _as_float(trade.get("exitPrice") or trade.get("exit_price")),
                    _as_float(trade.get("leverage"), 10.0),
                    _as_float(trade.get("marginUsd") or trade.get("margin_usd"), 50.0),
                    _as_float(trade.get("pnl")),
                    _as_float(trade.get("pnlPct") or trade.get("roi_pct")),
                    opened_at,
                    closed_at,
                    trade.get("status", "CLOSED"),
                    trade.get("closeReason") or trade.get("close_reason"),
                    trade.get("kaufmanEr") or trade.get("kaufman_er"),
                    trade.get("rsi"),
                    trade.get("marketRegime") or trade.get("market_regime"),
                    trade.get("marketScore") or trade.get("market_score"),
                    trade.get("strategy", "KAMA Scalping"),
                    snapshot_raw,
                    json.dumps(trade, ensure_ascii=False),
                ),
            )

        total = conn.execute(
            "SELECT COUNT(*) AS c FROM trades WHERE user_id = ?",
            (user_id,),
        ).fetchone()["c"]

    logger.info("Synced %d trades for user %s (total stored: %s).", len(trades_data), user_id, total)
    return int(total)


def delete_closed_trades_for_user(user_id: str, trade_id: Optional[str] = None) -> int:
    """Delete all closed trades (or a specific trade) for a user from the database.

    Returns:
        Number of trades deleted.
    """
    from src.db.connection import get_db

    with get_db() as conn:
        if trade_id:
            cursor = conn.execute("DELETE FROM trades WHERE user_id = ? AND id = ?", (user_id, trade_id))
        else:
            cursor = conn.execute("DELETE FROM trades WHERE user_id = ?", (user_id,))
        deleted = cursor.rowcount if hasattr(cursor, "rowcount") and cursor.rowcount is not None and cursor.rowcount != -1 else 0

    # Also synchronize the file storage so offline / fallback tools reflect deletion
    trades_file = get_trades_file()
    if trades_file.exists():
        try:
            if trade_id:
                with open(trades_file, "r", encoding="utf-8") as f:
                    file_trades = json.load(f)
                if isinstance(file_trades, list):
                    filtered = [t for t in file_trades if isinstance(t, dict) and t.get("id") != trade_id]
                    with open(trades_file, "w", encoding="utf-8") as f:
                        json.dump(filtered, f, indent=2, ensure_ascii=False)
            else:
                with open(trades_file, "w", encoding="utf-8") as f:
                    json.dump([], f, indent=2, ensure_ascii=False)
        except Exception as exc:
            logger.warning("Failed to synchronize closed_trades.json during delete: %s", exc)

    logger.info("Deleted %d trades for user %s (trade_id=%s).", deleted, user_id, trade_id)
    return deleted


def load_closed_trades_for_user(
    user_id: str,
    filter_params: Optional[TradeFilterParams] = None,
) -> List[ClosedTradeTelemetry]:
    """Load one account's closed trades from the database."""
    from src.db.connection import get_db

    raw_trades: List[Dict[str, Any]] = []
    try:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT id, symbol, side, entry_price, exit_price, leverage, margin_usd,
                       pnl, roi_pct, opened_at, closed_at, status, close_reason,
                       kaufman_er, rsi, market_regime, market_score, strategy, telemetry_json
                FROM trades
                WHERE user_id = ? AND status != 'OPEN'
                ORDER BY opened_at DESC
                """,
                (user_id,),
            ).fetchall()

        for row in rows:
            payload = None
            if row["telemetry_json"]:
                try:
                    payload = json.loads(row["telemetry_json"])
                except Exception:
                    payload = None

            if not isinstance(payload, dict):
                payload = {
                    "id": row["id"],
                    "symbol": row["symbol"],
                    "direction": row["side"] if row["side"] in ("LONG", "SHORT") else "LONG",
                    "entryPrice": row["entry_price"],
                    "exitPrice": row["exit_price"],
                    "leverage": row["leverage"],
                    "marginUsd": row["margin_usd"],
                    "pnl": row["pnl"],
                    "pnlPct": row["roi_pct"],
                    "openedAt": row["opened_at"],
                    "closedAt": row["closed_at"],
                    "status": row["status"],
                    "closeReason": row["close_reason"],
                    "kaufmanEr": row["kaufman_er"],
                    "rsi": row["rsi"],
                    "marketRegime": row["market_regime"],
                    "marketScore": row["market_score"],
                    "strategy": row["strategy"],
                }
            raw_trades.append(payload)
    except Exception as exc:
        logger.error("Failed loading trades for user %s: %s", user_id, exc)

    return _to_filtered_telemetry(raw_trades, filter_params)


def sync_closed_trades(trades_data: List[Dict[str, Any]]) -> int:
    """Legacy shared-file sync retained for single-tenant/offline tooling."""
    trades_file = get_trades_file()
    existing_map: Dict[str, Dict[str, Any]] = {}

    if trades_file.exists():
        try:
            with open(trades_file, "r", encoding="utf-8") as f:
                raw_list = json.load(f)
                if isinstance(raw_list, list):
                    for item in raw_list:
                        if isinstance(item, dict) and "id" in item:
                            existing_map[item["id"]] = item
        except Exception as exc:
            logger.warning("Could not read existing closed trades: %s", exc)

    # Merge incoming
    new_count = 0
    for t in trades_data:
        tid = t.get("id")
        if not tid:
            tid = f"TR-{int(datetime.now(timezone.utc).timestamp()*1000)}-{t.get('symbol', 'UNKNOWN')}"
            t["id"] = tid
        if tid not in existing_map:
            new_count += 1
        existing_map[tid] = t

    all_trades = list(existing_map.values())
    with open(trades_file, "w", encoding="utf-8") as f:
        json.dump(all_trades, f, indent=2, ensure_ascii=False)

    logger.info("Synced %d trades (%d new) to %s", len(trades_data), new_count, trades_file)
    return len(all_trades)


def load_closed_trades(filter_params: Optional[TradeFilterParams] = None) -> List[ClosedTradeTelemetry]:
    """Load and filter closed trades from storage or fallback to loss_events.json."""
    trades_file = get_trades_file()
    raw_trades: List[Dict[str, Any]] = []

    if trades_file.exists():
        try:
            with open(trades_file, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list):
                    raw_trades = data
        except Exception as exc:
            logger.warning("Failed loading closed_trades.json: %s", exc)

    # Fallback to loss_events.json if no trades found
    if not raw_trades and _FALLBACK_LOSS_EVENTS_FILE.exists():
        try:
            with open(_FALLBACK_LOSS_EVENTS_FILE, "r", encoding="utf-8") as f:
                loss_events = json.load(f)
                if isinstance(loss_events, list):
                    for idx, event in enumerate(loss_events):
                        raw_trades.append({
                            "id": f"LOSS-EVT-{idx+1}-{event.get('symbol', 'UNKNOWN')}",
                            "symbol": event.get("symbol", "BTCUSDT"),
                            "direction": "LONG" if event.get("action") == "BUY" else "SHORT",
                            "entryPrice": event.get("entry_price", 0.0),
                            "exitPrice": event.get("exit_price", 0.0),
                            "stopLoss": event.get("stop_loss"),
                            "takeProfit": event.get("take_profit"),
                            "pnl": event.get("pnl", 0.0),
                            "pnlPct": event.get("pnl_percent", 0.0),
                            "realizedPnlUsd": event.get("pnl", 0.0),
                            "realizedPnlPct": event.get("pnl_percent", 0.0),
                            "marginUsd": 50.0,
                            "leverage": 10.0,
                            "status": "CLOSED_SL" if (event.get("pnl", 0.0) < 0) else "CLOSED_TP",
                            "closeReason": event.get("notes", "Loss event"),
                            "marketRegime": event.get("trend_h4", "Uptrend"),
                            "rsi": event.get("rsi"),
                            "strategy": "KAMA Scalping",
                            "notes": event.get("notes"),
                        })
        except Exception as exc:
            logger.warning("Failed loading fallback loss_events.json: %s", exc)

    return _to_filtered_telemetry(raw_trades, filter_params)


def _to_filtered_telemetry(
    raw_trades: List[Dict[str, Any]],
    filter_params: Optional[TradeFilterParams],
) -> List[ClosedTradeTelemetry]:
    """Validate raw trade dicts and apply the Strategy Lab filters."""
    # Convert to ClosedTradeTelemetry objects
    trades: List[ClosedTradeTelemetry] = []
    for item in raw_trades:
        try:
            trade_obj = ClosedTradeTelemetry.model_validate(item)
            trades.append(trade_obj)
        except Exception as exc:
            logger.debug("Skipping invalid trade item: %s", exc)

    if not filter_params:
        return trades

    # Apply filters
    filtered: List[ClosedTradeTelemetry] = []
    for t in trades:
        # ID filter
        if filter_params.trade_ids and t.id not in filter_params.trade_ids:
            continue

        # Symbol filter
        if filter_params.symbol and filter_params.symbol.upper() not in t.symbol.upper():
            continue

        # Strategy filter
        if filter_params.strategy and filter_params.strategy.lower() not in (t.strategy or "").lower():
            continue

        # Outcome filter
        pnl_val = t.realized_pnl_usd if t.realized_pnl_usd is not None else t.pnl
        if filter_params.outcome == "WIN" and pnl_val <= 0:
            continue
        if filter_params.outcome == "LOSS" and pnl_val >= 0:
            continue

        # Date/Time filter
        if filter_params.start_time and t.entry_time and t.entry_time < filter_params.start_time:
            continue
        if filter_params.end_time and t.entry_time and t.entry_time > filter_params.end_time:
            continue

        filtered.append(t)

    # Sort most recent first
    filtered.sort(key=lambda x: x.opened_at or 0, reverse=True)
    return filtered[: filter_params.limit]
