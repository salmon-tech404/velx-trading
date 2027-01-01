"""Binance Square Auto-Pilot Autonomous Background Publisher.

Monitors market conditions, evaluates trading sessions (Asia, Europe, US),
enforces safety guardrails (daily quota, cooldown, minimum setup score, duplicate prevention),
generates AI analysis posts with Stop Loss calculations, and publishes directly
to Binance Square OpenAPI without requiring manual human clicks.
"""

from __future__ import annotations

import asyncio
import logging
import random
import re
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple

from src.services.key_manager import key_manager
from src.services.binance_guard import is_cooling_down
from src.services.square_publisher import EXCLUDED_STABLECOINS, square_publisher_service
from src.services.square_trade_setup import (
    DEFAULT_SIGNAL_SYSTEM_PROMPT,
    DEFAULT_SIGNAL_USER_PROMPT,
    SIGNAL_PROMPT_VERSION,
    build_market_context,
    compute_trade_levels,
    ensure_hook_after_title,
    fetch_market_inputs,
    render_signal_post,
    render_signal_prompt,
)

logger = logging.getLogger(__name__)

# UTC+7 Timezone for Vietnam / Bangkok trading session evaluation
VN_TIMEZONE = timezone(timedelta(hours=7))

# Session definitions in minutes from midnight (00:00 = 0)
SESSION_RANGES = {
    "asia": (7 * 60 + 30, 11 * 60 + 30),     # 07:30 – 11:30 VN
    "europe": (14 * 60 + 30, 16 * 60 + 30),  # 14:30 – 16:30 VN
    "us": (19 * 60 + 30, 22 * 60 + 30),      # 19:30 – 22:30 VN
}

TRADING_HOOKS_EN = [
    "Let’s cook, traders.",
    "Let’s get to work.",
    "Setup is ready. Let’s play it.",
    "This one looks interesting.",
    "Eyes on this one.",
    "Time to hunt.",
    "No fancy chart. Straight to the setup.",
    "😎 No chart today | let’s keep it simple.",
    "😂 Skipping the chart | saves us both some time.",
    "😂 Skipping the chart today — straight to the setup.",
    "Enough talking. Let’s trade.",
    "👊 Alright boys, let’s get to work.",
    "Here we go again.",
    "Found something interesting here.",
    "Clean setup. No overthinking.",
    "Straight to business.",
]

def get_random_trading_hook() -> str:
    return random.choice(TRADING_HOOKS_EN)


def get_current_trading_session(dt: Optional[datetime] = None) -> Optional[str]:
    """Determine current active session ('asia', 'europe', 'us') or None."""
    target_dt = dt or datetime.now(VN_TIMEZONE)
    minute_of_day = target_dt.hour * 60 + target_dt.minute

    for session_name, (start_min, end_min) in SESSION_RANGES.items():
        if start_min <= minute_of_day <= end_min:
            return session_name
    return None


class SquareAutoPilotWorker:
    """Autonomous background worker executing periodic Square signal publications."""

    def __init__(self, check_interval_seconds: float = 60.0) -> None:
        self.check_interval_seconds = check_interval_seconds
        self._running = False
        self._task: Optional[asyncio.Task] = None
        self._last_cycle_time: Optional[float] = None
        self._last_result: Dict[str, Any] = {"status": "idle", "message": "Worker initialized"}
        self._total_auto_published: int = 0

    def start(self) -> None:
        """Start the background monitoring task."""
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self._run_loop())
        logger.info("Square Auto-Pilot worker started (interval: %.1fs).", self.check_interval_seconds)

    async def stop(self) -> None:
        """Stop the background monitoring task cleanly."""
        self._running = False
        if self._task and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        self._task = None
        logger.info("Square Auto-Pilot worker stopped.")

    async def _run_loop(self) -> None:
        """Background continuous execution loop."""
        while self._running:
            try:
                await asyncio.sleep(self.check_interval_seconds)
                if not self._running:
                    break
                await self.check_and_run_cycle()
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.error("Error in Square Auto-Pilot loop: %s", exc, exc_info=True)
                self._last_result = {"status": "error", "error": str(exc), "timestamp": time.time()}

    def is_session_active_and_enabled(self, config: Dict[str, Any], dt: Optional[datetime] = None) -> Tuple[bool, Optional[str]]:
        """Verify if current time falls within an enabled trading session."""
        current_session = get_current_trading_session(dt)
        if not current_session:
            return False, None

        sessions_cfg = config.get("sessions", {})
        is_enabled = bool(sessions_cfg.get(current_session, True))
        return is_enabled, current_session

    async def check_and_run_cycle(self, force: bool = False) -> Dict[str, Any]:
        """Execute one evaluation cycle. If all conditions met, publish signal to Square."""
        self._last_cycle_time = time.time()

        # 0. Binance Circuit Breaker check
        cooling, remaining, reason = is_cooling_down()
        if cooling and not force:
            res = {
                "status": "skipped",
                "reason": f"Binance rate limit / 418 cooldown active ({reason}). Next check in {int(remaining)}s.",
            }
            self._last_result = res
            return res

        config = square_publisher_service.get_config()
        mode = config.get("mode", "manual")

        # 1. Mode check (must be 'auto' unless forced)
        if mode != "auto" and not force:
            res = {"status": "skipped", "reason": "Mode is currently 'manual' (Manual Review)."}
            self._last_result = res
            return res

        # 2. Key Readiness check
        square_key = key_manager.get_key("BINANCE_SQUARE_API_KEY") or (config.get("square_api_key") or "").strip()
        if not square_key:
            res = {"status": "skipped", "reason": "BINANCE_SQUARE_API_KEY is not configured in api_keys.json or .env."}
            self._last_result = res
            return res

        # 3. Trading Session check (unless forced)
        if not force:
            session_ok, active_session = self.is_session_active_and_enabled(config)
            if not session_ok:
                reason = (
                    f"Outside enabled trading sessions. Current session: {active_session or 'Off-market'}. "
                    f"Enabled: Asia={config.get('sessions', {}).get('asia')}, "
                    f"Europe={config.get('sessions', {}).get('europe')}, "
                    f"US={config.get('sessions', {}).get('us')}"
                )
                res = {"status": "skipped", "reason": reason, "session": active_session}
                self._last_result = res
                return res

        # 4. Quota & Cooldown check
        quota_info = square_publisher_service.get_quota_info()
        published_today = quota_info.get("published_today", 0)
        daily_limit = quota_info.get("daily_limit", 5)
        cooldown_remaining = quota_info.get("cooldown_remaining_minutes", 0)

        if not force:
            if published_today >= daily_limit:
                res = {
                    "status": "skipped",
                    "reason": f"Daily limit reached ({published_today}/{daily_limit} posts published today).",
                }
                self._last_result = res
                return res

            if cooldown_remaining > 0:
                res = {
                    "status": "skipped",
                    "reason": f"Cooldown active ({cooldown_remaining} minutes remaining before next post).",
                }
                self._last_result = res
                return res

        # 5. Token Scanner & Safety Filtering (Enforce max 1 post per token per day)
        tokens = square_publisher_service.fetch_live_tokens()
        min_score = config.get("min_score", 80)
        history = square_publisher_service.get_history()
        recent_symbols = self.get_published_today_symbols(history)

        # Filter candidates
        candidates = []
        for t in tokens:
            sym_clean = t.get("symbol", "").replace("$", "").upper()
            if sym_clean in recent_symbols:
                continue
            if t.get("key") in EXCLUDED_STABLECOINS:
                continue
            score = t.get("score", 0)
            if score >= min_score:
                candidates.append(t)

        if not candidates:
            res = {
                "status": "skipped",
                "reason": f"No token setups currently satisfy criteria (min_score >= {min_score}, mỗi token chỉ đăng 1 lần trong ngày).",
            }
            self._last_result = res
            return res

        # Sort by score descending and take best setup
        candidates.sort(key=lambda x: x.get("score", 0), reverse=True)
        best_token = candidates[0]

        market = await fetch_market_inputs(best_token.get("symbol", ""))
        setup = self.compute_candidate_setup(best_token, config, market)
        raw_price = setup["raw_price"]
        if raw_price <= 0:
            res = {"status": "error", "error": f"Invalid price for token {best_token.get('symbol')}"}
            self._last_result = res
            return res

        direction = setup["direction"]
        tp1 = setup["tp1"]
        tp2 = setup["tp2"]
        tp3 = setup["tp3"]
        sl = setup["sl"]
        sl_pct = setup["sl_percent"]
        symbol_display = setup["symbol"]
        disclaimer_text = "⚠️ Not financial advice. Manage your risk and DYOR." if config.get("auto_disclaimer", True) else ""
        random_hook = get_random_trading_hook()

        # 1. Template post: always a ready, real signal post (never raw prompt instructions)
        standard_post_content = render_signal_post(setup, random_hook, disclaimer_text)

        # 2. LLM prompt: the saved "Prompt AI Creator" config only applies when it matches the current prompt version
        custom_prompt_cfg = config.get("prompt_config") or {}
        is_current_prompt = custom_prompt_cfg.get("version") == SIGNAL_PROMPT_VERSION
        custom_user_tpl = (custom_prompt_cfg.get("userPromptTemplate") or "").strip() if is_current_prompt else ""
        custom_sys_prompt = (custom_prompt_cfg.get("systemPrompt") or "").strip() if is_current_prompt else ""

        llm_user_prompt = render_signal_prompt(custom_user_tpl or DEFAULT_SIGNAL_USER_PROMPT, setup, random_hook)
        llm_user_prompt = llm_user_prompt.replace("🟢", "").replace("🔴", "")
        system_instruction = custom_sys_prompt or DEFAULT_SIGNAL_SYSTEM_PROMPT

        # 3. Attempt LLM generation across configured providers (prioritizing active working keys)
        candidate_providers = [p for p in ["deepseek", "gemini", "openai", "anthropic"] if key_manager.get_llm_key(p)]
        final_content = ""
        prompt_leak_indicators = [
            "generate a concise",
            "tạo một bài đăng",
            "rules:\n1.",
            "yêu cầu:\n1.",
            "yêu cầu:\n-",
            "exact parameters:",
            "tham số chính xác",
            "không bịa nội dung",
            "không bịa số",
            "strictly zero fabricated",
            "dữ liệu tôi cung cấp:",
            "data provided by user:",
            "write the binance square post",
            "take profit lines:",
            "market data for",
        ]

        for prov in candidate_providers:
            try:
                ai_res = square_publisher_service.generate_ai_post(
                    provider=prov,
                    model="",
                    api_key="",
                    prompt=llm_user_prompt,
                    system_prompt=system_instruction,
                )
                if ai_res.get("success") and ai_res.get("content"):
                    raw_text = ai_res["content"].strip()
                    # Clean markdown code fences if model wrapped output in ```
                    cleaned = re.sub(r"^```[a-zA-Z]*\n", "", raw_text)
                    cleaned = re.sub(r"\n```$", "", cleaned).strip()
                    # Strip conversational introduction lines (e.g. "Here is the post:")
                    cleaned = re.sub(r"^(Here is the|Dưới đây là|Here's the).*?:\s*\n*", "", cleaned, flags=re.IGNORECASE).strip()

                    # Safety check: Guard against leaking raw prompt instructions
                    is_prompt_leak = any(ind in cleaned.lower() for ind in prompt_leak_indicators)
                    if is_prompt_leak:
                        logger.warning("LLM output from %s leaked prompt instructions, discarding: %s", prov, cleaned[:80])
                        continue

                    # Validate that the token symbol appears in the generated content
                    clean_sym = symbol_display.replace("$", "")
                    if symbol_display in cleaned or clean_sym in cleaned:
                        cleaned = ensure_hook_after_title(cleaned, random_hook)
                        if disclaimer_text and disclaimer_text not in cleaned:
                            cleaned = cleaned.replace("\nTrade ", f"\n{disclaimer_text}\n\nTrade ", 1)
                        final_content = cleaned
                        logger.info("Auto-Pilot generated post using LLM provider '%s'", prov)
                        break
            except Exception as ai_exc:
                logger.warning("Auto-Pilot LLM call failed for %s: %s", prov, ai_exc)

        # 4. Ultimate Fallback: If all LLMs fail, offline, or leaked prompt, NEVER post raw prompt!
        if not final_content:
            logger.info("Auto-Pilot using standard structured signal post (safe fallback)")
            final_content = standard_post_content

        # 8. Publish Post to Binance Square
        logger.info(
            "Auto-Pilot triggering publication for %s (%s, score=%s, sl=%s%%)",
            symbol_display,
            direction,
            best_token.get("score"),
            sl_pct,
        )

        publish_res = square_publisher_service.publish_post(
            symbol=symbol_display,
            direction=direction,
            content=final_content,
            entry=raw_price,
            tp1=tp1,
            tp2=tp2,
            tp3=tp3,
            sl=sl,
        )

        if publish_res.get("success"):
            self._total_auto_published += 1
            res = {
                "status": "published",
                "post_id": publish_res.get("post_id"),
                "symbol": symbol_display,
                "direction": direction,
                "entry": raw_price,
                "sl": sl,
                "sl_percent": sl_pct,
                "score": best_token.get("score"),
                "url": publish_res.get("url"),
                "timestamp": time.time(),
            }
            self._last_result = res
            return res
        else:
            res = {
                "status": "publish_failed",
                "error": publish_res.get("error"),
                "symbol": symbol_display,
                "timestamp": time.time(),
            }
            self._last_result = res
            return res

    def get_published_today_symbols(self, history: Optional[List[Dict[str, Any]]] = None) -> set:
        """Return uppercase symbol names (without $) already published today (calendar day) or within 24h.
        Ensures each token is strictly published at most ONCE per day.
        """
        if history is None:
            history = square_publisher_service.get_history()

        now_dt = datetime.now()
        today_iso = now_dt.strftime("%Y-%m-%d")
        today_slash = now_dt.strftime("%d/%m")
        now_ts = time.time()

        excluded_symbols = set()
        for item in history:
            pub_at = item.get("publishedAt") or item.get("published_at") or ""
            if not pub_at:
                continue

            sym = item.get("symbol", "").upper().replace("$", "").strip()
            if not sym:
                continue

            # 1. Calendar Day Match (Already published today)
            if (
                today_iso in pub_at
                or today_slash in pub_at
                or "Hôm nay" in pub_at
                or "Today" in pub_at
            ):
                excluded_symbols.add(sym)
                continue

            # 2. 24-hour rolling safety buffer
            try:
                dt_pub = datetime.fromisoformat(pub_at.replace("Z", "+00:00"))
                age_hours = (now_ts - dt_pub.timestamp()) / 3600.0
                if age_hours < 24.0:
                    excluded_symbols.add(sym)
            except Exception:
                pass

        return excluded_symbols

    def compute_candidate_setup(
        self,
        token: Dict[str, Any],
        config: Dict[str, Any],
        market: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Entry / TP / SL for a token. Without `market` (telemetry preview) levels use baseline distances."""
        market = market or {}
        raw_price = float(token.get("rawPrice", 0.0))
        symbol_display = token.get("symbol", "$BTC")

        sl_type = config.get("sl_type", "fixed")
        if sl_type == "random":
            min_pct = float(config.get("sl_min_percent", 3.0))
            max_pct = float(config.get("sl_max_percent", 7.0))
            if min_pct > max_pct:
                min_pct, max_pct = max_pct, min_pct
            sl_pct = round(random.uniform(min_pct, max_pct), 1)
        else:
            sl_pct = round(float(config.get("sl_percent", 5.0)), 1)

        setup = compute_trade_levels(
            symbol_display,
            token.get("direction", "LONG"),
            raw_price,
            sl_pct,
            "tp_target",
            market.get("candles") or (),
        )
        facts, summary = build_market_context(symbol_display, raw_price, market.get("ticker"), market.get("futures"))
        compact_display = (
            f"{setup['symbol']}  Entry: {setup['entry_text']}  TP1: {setup['tp1_text']}  "
            f"TP2: {setup['tp2_text']}  TP3: {setup['tp3_text']}  SL: {setup['sl_text']}"
        )
        setup.update(
            {
                "token": token,
                "key": token.get("key"),
                "score": token.get("score"),
                "raw_price": raw_price,
                "market_facts": facts,
                "market_summary": summary,
                "entry_str": setup["entry_text"],
                "tp1_str": setup["tp1_text"],
                "tp2_str": setup["tp2_text"],
                "tp3_str": setup["tp3_text"],
                "sl_str": setup["sl_text"],
                "compact_display": compact_display,
            }
        )
        return setup

    def get_next_candidate(self, config: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
        if config is None:
            config = square_publisher_service.get_config()
        tokens = square_publisher_service.fetch_live_tokens()
        min_score = config.get("min_score", 80)
        history = square_publisher_service.get_history()
        recent_symbols = self.get_published_today_symbols(history)

        candidates = []
        for t in tokens:
            sym_clean = t.get("symbol", "").replace("$", "").upper()
            if sym_clean in recent_symbols:
                continue
            if t.get("key") in EXCLUDED_STABLECOINS:
                continue
            score = t.get("score", 0)
            if score >= min_score and float(t.get("rawPrice", 0.0)) > 0:
                candidates.append(t)

        if not candidates:
            return None

        candidates.sort(key=lambda x: x.get("score", 0), reverse=True)
        setup = self.compute_candidate_setup(candidates[0], config)
        return {
            "symbol": setup["symbol"],
            "direction": setup["direction"],
            "key": setup["key"],
            "score": setup["score"],
            "raw_price": setup["raw_price"],
            "entry": setup["entry_str"],
            "tp1": setup["tp1_str"],
            "tp2": setup["tp2_str"],
            "tp3": setup["tp3_str"],
            "sl": setup["sl_str"],
            "sl_percent": setup["sl_percent"],
            "compact_display": setup["compact_display"],
        }

    def get_telemetry(self) -> Dict[str, Any]:
        """Return live health and status information for UI."""
        now_vn = datetime.now(VN_TIMEZONE)
        active_session = get_current_trading_session(now_vn)
        config = square_publisher_service.get_config()

        return {
            "running": self._running,
            "mode": config.get("mode", "manual"),
            "current_session": active_session,
            "current_time_vn": now_vn.strftime("%H:%M:%S"),
            "check_interval_seconds": self.check_interval_seconds,
            "last_cycle_time": self._last_cycle_time,
            "last_result": self._last_result,
            "total_auto_published": self._total_auto_published,
            "quota": square_publisher_service.get_quota_info(),
            "next_candidate": self.get_next_candidate(config),
        }


# Global singleton instance
square_autopilot_worker = SquareAutoPilotWorker(check_interval_seconds=60.0)
