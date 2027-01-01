"""5-Token Batch Multi-Agent Coordinator: Autonomous Trading Loop towards 80% Win Rate Target."""

from __future__ import annotations

import os
import time
import uuid
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from src.agents.binance_demo_executor import BinanceDemoExecutor, TokenPosition
from src.agents.loss_collector import LossCollector, TradeContext
from src.agents.diagnostic_agent import DiagnosticAgent
from src.agents.strategy_optimizer import StrategyOptimizer
from src.agents.real_quant_engine import RealQuantEngine, fetch_binance_ohlcv, enrich_technical_indicators
from src.services.binance_guard import create_binance_client, is_cooling_down
from src.governance.ledger import append_record, verify_chain
from src.db.connection import get_db

logger = logging.getLogger(__name__)

TARGET_WIN_RATE = 0.80  # 80% Win Rate
_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
LEDGER_PATH = _BACKEND_DIR / "data" / "governance_ledger.jsonl"
DECISION_LEDGER_PATH = _BACKEND_DIR / "data" / "decision_ledger.jsonl"


class BatchLoopCoordinator:
    """Orchestrates autonomous 5-token batch trading, settlement, AI diagnosis, and self-tuning iterations."""

    def __init__(
        self,
        executor: Optional[BinanceDemoExecutor] = None,
        on_batch_complete: Optional[Callable[[Dict[str, Any]], None]] = None
    ):
        self.executor = executor or BinanceDemoExecutor()
        self.loss_collector = LossCollector()
        self.diagnostic_agent = DiagnosticAgent()
        self.optimizer = StrategyOptimizer()
        self.quant_engine = RealQuantEngine()
        self.on_batch_complete = on_batch_complete

        self.batch_id = 0
        self.total_trades = 0
        self.total_wins = 0
        self.total_losses = 0
        self.is_running = False
        self.goal_achieved = False

    def get_overall_win_rate(self) -> float:
        if self.total_trades == 0:
            return 0.0
        return (self.total_wins / self.total_trades) * 100.0

    def discover_top_market_candidates(self, min_volume_usdt: float = 3_000_000, top_pool: int = 15) -> List[str]:
        """Scan ALL 500+ Binance tickers and select the strongest breakout & trend candidates on Futures."""
        default_candidates = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "ADAUSDT", "XRPUSDT", "DOGEUSDT", "AVAXUSDT", "LINKUSDT", "DOTUSDT"]
        cooling, _, _ = is_cooling_down()
        if cooling:
            return default_candidates

        url = "https://api.binance.com/api/v3/ticker/24hr"
        valid_futures = set(self.executor._symbol_precisions.keys())
        try:
            with create_binance_client(timeout=10.0) as client:
                r = client.get(url)
                if r.status_code == 200:
                    data = r.json()
                    usdt_pairs = [
                        d for d in data
                        if d["symbol"].endswith("USDT")
                        and (not valid_futures or d["symbol"] in valid_futures)
                        and not any(d["symbol"].endswith(x) for x in ["UPUSDT", "DOWNUSDT", "BEARUSDT", "BULLUSDT"])
                        and float(d.get("quoteVolume", 0)) >= min_volume_usdt
                    ]
                    # Sort by strongest 24h momentum & volume
                    ranked = sorted(
                        usdt_pairs,
                        key=lambda x: float(x.get("priceChangePercent", 0)),
                        reverse=True
                    )
                    candidates = [d["symbol"] for d in ranked[:top_pool]]
                    if candidates:
                        return candidates
        except Exception as e:
            logger.warning(f"Full market 24hr scanner note: {e}")
        return default_candidates

    def run_single_batch_iteration(self) -> Dict[str, Any]:
        """Execute a full 5-Token Batch cycle across the entire 500+ token market."""
        self.batch_id += 1
        logger.info(f"🚀 Scanning entire 500+ Token market for Batch #{self.batch_id} (Target: 80% Win Rate)...")

        # 1. Discover top momentum candidates across all 500+ tokens on Binance
        candidate_pool = self.discover_top_market_candidates(min_volume_usdt=3_000_000, top_pool=15)
        selected_tokens: List[str] = []
        token_snapshots: Dict[str, Dict[str, Any]] = {}

        for sym in candidate_pool:
            try:
                df = fetch_binance_ohlcv(sym, interval="15m", limit=50)
                df = enrich_technical_indicators(df)
                latest = df.iloc[-1]
                rsi = float(latest["rsi"])
                trend = str(latest["trend_h4"])
                vol_ratio = float(latest["volume_ratio"])

                # Prioritize healthy pullbacks in Uptrend (avoid overbought peaks > 70)
                score = (100.0 - rsi) + (20.0 if trend == "Uptrend" else -10.0) + (vol_ratio * 10.0)
                if rsi < 68.0:  # Enforce non-overbought ceiling
                    score += 15.0

                token_snapshots[sym] = {
                    "price": float(latest["close"]),
                    "rsi": rsi,
                    "trend_h4": trend,
                    "vol_ratio": vol_ratio,
                    "adx": float(latest["adx"]),
                    "score": score
                }
            except Exception as e:
                logger.warning(f"OHLCV analysis note on {sym}: {e}")

        # Rank and pick the top 5 absolute best setups across the entire exchange
        sorted_syms = sorted(token_snapshots.keys(), key=lambda s: token_snapshots[s]["score"], reverse=True)
        selected_tokens = sorted_syms[:5] if len(sorted_syms) >= 5 else candidate_pool[:5]

        # 2. Place orders for the 5 tokens on Binance Demo
        positions: List[TokenPosition] = []
        for sym in selected_tokens:
            info = token_snapshots.get(sym, {"price": self.executor.get_current_price(sym)})
            fill = self.executor.place_demo_market_order(sym, side="BUY", quote_qty_usdt=200.0)
            if fill["status"] == "NOT_FILLED":
                # Entry order was cancelled by the exchange (IOC) before filling within the
                # slippage cap: no real position exists, so don't fabricate one here.
                logger.warning(f"Skipping {sym} in batch #{self.batch_id}: entry order did not fill.")
                continue
            entry_p = fill["avg_price"]
            if entry_p <= 0:
                entry_p = self.executor.get_current_price(sym)

            # TP +3.0%, SL -1.5% (1:2 RR)
            sl = entry_p * (1.0 - 0.015)
            tp = entry_p * (1.0 + 0.030)

            positions.append(TokenPosition(
                symbol=sym,
                entry_price=entry_p,
                stop_loss=sl,
                take_profit=tp,
                size_usdt=200.0,
                entry_time=datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
            ))

        # 3. Simulate/Track price action over live bars to settle batch
        batch_settled: List[Dict[str, Any]] = []
        batch_wins = 0
        batch_losses = 0
        batch_net_pnl = 0.0

        for pos in positions:
            sym = pos.symbol
            snap = token_snapshots.get(sym, {})
            # Fetch recent price progression (50 bars); skip the position if Binance is unavailable
            try:
                df = fetch_binance_ohlcv(sym, interval="15m", limit=50)
            except Exception as e:
                logger.warning(f"Skipping settlement for {sym}: {e}")
                continue
            high_max = df["high"].max()
            low_min = df["low"].min()
            curr_p = df["close"].iloc[-1]

            # Evaluate if TP or SL was touched first
            is_win = False
            if high_max >= pos.take_profit:
                is_win = True
                exit_p = pos.take_profit
                pos.status = "CLOSED_TP"
            elif low_min <= pos.stop_loss:
                is_win = False
                exit_p = pos.stop_loss
                pos.status = "CLOSED_SL"
            else:
                # Settle at current market price
                exit_p = curr_p
                is_win = (exit_p >= pos.entry_price)
                pos.status = "CLOSED_TP" if is_win else "CLOSED_SL"

            # Calculate PnL (including 0.05% fee)
            pnl_pct = ((exit_p - pos.entry_price) / pos.entry_price) - 0.0005
            trade_pnl = pos.size_usdt * pnl_pct
            batch_net_pnl += trade_pnl

            if is_win:
                batch_wins += 1
                self.total_wins += 1
            else:
                batch_losses += 1
                self.total_losses += 1
                # Log to LossCollector for AI Diagnosis
                self.loss_collector.record_loss(TradeContext(
                    symbol=sym,
                    timeframe="15m",
                    action="BUY",
                    entry_price=pos.entry_price,
                    exit_price=exit_p,
                    stop_loss=pos.stop_loss,
                    take_profit=pos.take_profit,
                    pnl=round(trade_pnl, 2),
                    pnl_percent=round(pnl_pct * 100, 2),
                    timestamp=datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S"),
                    rsi=snap.get("rsi", 50.0),
                    trend_h4=snap.get("trend_h4", "Uptrend"),
                    volume_ratio=snap.get("vol_ratio", 1.0),
                    adx=snap.get("adx", 20.0),
                    notes=f"Settled in Batch #{self.batch_id}."
                ))

            self.total_trades += 1
            batch_settled.append({
                "symbol": sym,
                "entry_price": round(pos.entry_price, 4),
                "exit_price": round(exit_p, 4),
                "pnl_usdt": round(trade_pnl, 2),
                "result": "WIN" if is_win else "LOSS",
                "status": pos.status
            })

            self._persist_trade_decision(
                sym=sym,
                pos=pos,
                snap=snap,
                exit_p=exit_p,
                is_win=is_win,
                trade_pnl=trade_pnl,
                pnl_pct=pnl_pct,
            )

        batch_win_rate = (batch_wins / len(positions)) * 100.0 if positions else 0.0
        cumulative_wr = self.get_overall_win_rate()

        # 4. Trigger AI Diagnosis on loss events
        loss_events = self.loss_collector.load_events()
        diagnosis_report = self.diagnostic_agent.diagnose_losses(loss_events)

        # 5. Extract dynamic quantitative parameters and create candidate draft in Sandbox
        tuned_params = self.optimizer.parse_diagnosis_parameters(diagnosis_report)
        draft_path = self.optimizer.create_initial_draft(
            rsi_upper=tuned_params["rsi_upper"],
            rsi_lower=tuned_params["rsi_lower"],
            use_trend_filter=tuned_params["use_trend_filter"],
            use_volume_filter=tuned_params["use_volume_filter"]
        )

        # 6. Verify DSR Performance Gate and only promote if verified
        promoted, promo_msg = self.optimizer.apply_draft_to_active(enforce_performance_gate=True)
        if promoted:
            logger.info(f"✅ Strategy Auto-Tuning SUCCESS: {promo_msg}")
        else:
            logger.warning(f"⚠️ Strategy Auto-Tuning REJECTED by Gate: {promo_msg}")

        # 7. Record Batch to Cryptographic Governance Ledger
        ledger_res = append_record(
            path=LEDGER_PATH,
            payload={
                "action": "BATCH_SETTLEMENT",
                "batch_id": self.batch_id,
                "batch_tokens": selected_tokens,
                "batch_win_rate": round(batch_win_rate, 2),
                "batch_pnl_usdt": round(batch_net_pnl, 2),
                "cumulative_win_rate": round(cumulative_wr, 2),
                "total_trades": self.total_trades,
                "timestamp": datetime.utcnow().isoformat()
            }
        )

        # Check goal condition
        if cumulative_wr >= (TARGET_WIN_RATE * 100.0) and self.total_trades >= 10:
            self.goal_achieved = True
            logger.info(f"🎉 GOAL ACHIEVED! Sustained Win Rate: {cumulative_wr:.2f}% >= 80%!")

        result = {
            "batch_id": self.batch_id,
            "tokens": selected_tokens,
            "positions": batch_settled,
            "batch_wins": batch_wins,
            "batch_losses": batch_losses,
            "batch_win_rate": round(batch_win_rate, 2),
            "batch_net_pnl": round(batch_net_pnl, 2),
            "cumulative_win_rate": round(cumulative_wr, 2),
            "total_trades": self.total_trades,
            "total_wins": self.total_wins,
            "ledger_seq": getattr(ledger_res, "seq", 1) if not isinstance(ledger_res, dict) else ledger_res.get("seq", 1),
            "ledger_hash": (getattr(ledger_res, "record_hash", "") if not isinstance(ledger_res, dict) else ledger_res.get("record_hash", ""))[:32],
            "goal_achieved": self.goal_achieved,
            "diagnosis_summary": diagnosis_report[:400] + "..."
        }

        if self.on_batch_complete:
            self.on_batch_complete(result)

        return result

    def _persist_trade_decision(
        self,
        *,
        sym: str,
        pos: TokenPosition,
        snap: Dict[str, Any],
        exit_p: float,
        is_win: bool,
        trade_pnl: float,
        pnl_pct: float,
    ) -> None:
        """Freeze the entry decision + settlement outcome so the Telegram AI agent
        can later answer "why LONG {symbol}" from real data instead of guessing.

        Writes to two places: an immutable, hash-chained decision snapshot in the
        governance ledger (the full indicator/score breakdown, never editable after
        the fact), and a matching row in `trades` (fast structured queries) that
        carries `decision_ref` pointing back at the ledger record. Failures here are
        logged and swallowed — bookkeeping must never take down the trading loop.
        """
        decision_snapshot = {
            "kind": "TRADE_DECISION",
            "batch_id": self.batch_id,
            "symbol": sym,
            "side": "LONG",
            "side_note": (
                "This engine is long-only: no SHORT side was scored or "
                "considered for this entry."
            ),
            "entry_indicators": {
                "price": snap.get("price"),
                "rsi": snap.get("rsi"),
                "trend_h4": snap.get("trend_h4"),
                "vol_ratio": snap.get("vol_ratio"),
                "adx": snap.get("adx"),
                "composite_score": snap.get("score"),
            },
            "selection_rule": (
                "Top 5 of scanned candidates ranked by composite_score = "
                "(100 - RSI) + (20 if trend_h4 == 'Uptrend' else -10) + (vol_ratio * 10), "
                "+15 bonus if RSI < 68."
            ),
            "risk_plan": {
                "stop_loss": pos.stop_loss,
                "take_profit": pos.take_profit,
                "size_usdt": pos.size_usdt,
            },
            "settlement": {
                "exit_price": exit_p,
                "status": pos.status,
                "pnl_usdt": round(trade_pnl, 2),
                "pnl_pct": round(pnl_pct * 100, 2),
                "result": "WIN" if is_win else "LOSS",
            },
            "timestamp": datetime.utcnow().isoformat(),
        }

        decision_ref: Optional[str] = None
        try:
            decision_res = append_record(path=DECISION_LEDGER_PATH, payload=decision_snapshot)
            decision_ref = decision_res.get("record_hash")
        except Exception as exc:
            logger.warning(f"Failed to append decision ledger record for {sym}: {exc}")

        try:
            trade_id = uuid.uuid4().hex
            opened_at_ms = int(
                datetime.strptime(pos.entry_time, "%Y-%m-%d %H:%M:%S")
                .replace(tzinfo=timezone.utc)
                .timestamp() * 1000
            )
            closed_at_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
            close_reason = "take_profit" if pos.status == "CLOSED_TP" else "stop_loss" if pos.status == "CLOSED_SL" else pos.status

            with get_db() as conn:
                conn.execute(
                    """
                    INSERT INTO trades (
                        id, symbol, side, entry_price, exit_price, leverage, margin_usd,
                        pnl, roi_pct, opened_at, closed_at, status, close_reason,
                        rsi, market_regime, market_score, strategy, decision_ref
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        trade_id, sym, "LONG", pos.entry_price, exit_p, 10, pos.size_usdt,
                        round(trade_pnl, 2), round(pnl_pct * 100, 2), opened_at_ms, closed_at_ms,
                        pos.status, close_reason, snap.get("rsi"), snap.get("trend_h4"),
                        snap.get("score"), "batch_coordinator_momentum_score", decision_ref,
                    ),
                )
        except Exception as exc:
            logger.warning(f"Failed to persist trade record for {sym} to DB: {exc}")
