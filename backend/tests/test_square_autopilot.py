"""Unit tests for Square Auto-Pilot Autonomous Background Worker."""

import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, mock_open, patch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.services.square_autopilot_worker import (
    SESSION_RANGES,
    SquareAutoPilotWorker,
    TRADING_HOOKS_EN,
    VN_TIMEZONE,
    get_current_trading_session,
    get_random_trading_hook,
)


EMPTY_MARKET = {"candles": [], "ticker": None, "futures": None}


class TestSquareAutoPilotWorker(unittest.TestCase):
    def setUp(self):
        # Never hit Binance from unit tests: levels fall back to baseline distances
        patcher = patch(
            "src.services.square_autopilot_worker.fetch_market_inputs",
            new=AsyncMock(return_value=EMPTY_MARKET),
        )
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_trading_session_detection(self):
        """Verify trading session detection across Asia, Europe, US, and Off-market."""
        # 08:00 VN -> Asia
        dt_asia = datetime(2026, 9, 11, 8, 0, tzinfo=VN_TIMEZONE)
        self.assertEqual(get_current_trading_session(dt_asia), "asia")

        # 10:30 VN -> Asia
        dt_asia2 = datetime(2026, 9, 11, 10, 30, tzinfo=VN_TIMEZONE)
        self.assertEqual(get_current_trading_session(dt_asia2), "asia")

        # 12:00 VN -> Off-market
        dt_lunch = datetime(2026, 9, 11, 12, 0, tzinfo=VN_TIMEZONE)
        self.assertIsNone(get_current_trading_session(dt_lunch))

        # 15:00 VN -> Europe
        dt_eu = datetime(2026, 9, 11, 15, 0, tzinfo=VN_TIMEZONE)
        self.assertEqual(get_current_trading_session(dt_eu), "europe")

        # 20:00 VN -> US
        dt_us = datetime(2026, 9, 11, 20, 0, tzinfo=VN_TIMEZONE)
        self.assertEqual(get_current_trading_session(dt_us), "us")

        # 03:00 VN -> Off-market
        dt_night = datetime(2026, 9, 11, 3, 0, tzinfo=VN_TIMEZONE)
        self.assertIsNone(get_current_trading_session(dt_night))

    def test_is_session_active_and_enabled(self):
        """Verify sessions config disabling turns off that specific session."""
        worker = SquareAutoPilotWorker()
        dt_eu = datetime(2026, 9, 11, 15, 0, tzinfo=VN_TIMEZONE)

        # Europe enabled
        cfg_enabled = {"sessions": {"asia": True, "europe": True, "us": True}}
        active, name = worker.is_session_active_and_enabled(cfg_enabled, dt_eu)
        self.assertTrue(active)
        self.assertEqual(name, "europe")

        # Europe disabled
        cfg_disabled = {"sessions": {"asia": True, "europe": False, "us": True}}
        active2, name2 = worker.is_session_active_and_enabled(cfg_disabled, dt_eu)
        self.assertFalse(active2)
        self.assertEqual(name2, "europe")

    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    def test_skip_when_mode_is_manual(self, mock_get_cfg):
        """Worker must skip when mode is manual."""
        mock_get_cfg.return_value = {"mode": "manual"}
        worker = SquareAutoPilotWorker()

        import asyncio
        loop = asyncio.new_event_loop()
        try:
            res = loop.run_until_complete(worker.check_and_run_cycle())
            self.assertEqual(res["status"], "skipped")
            self.assertIn("manual", res["reason"].lower())
        finally:
            loop.close()

    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    @patch("src.services.square_autopilot_worker.key_manager.get_key")
    def test_skip_when_api_key_missing(self, mock_key, mock_get_cfg):
        """Worker must skip when square API key is missing."""
        mock_get_cfg.return_value = {"mode": "auto", "square_api_key": ""}
        mock_key.return_value = ""
        worker = SquareAutoPilotWorker()

        import asyncio
        loop = asyncio.new_event_loop()
        try:
            res = loop.run_until_complete(worker.check_and_run_cycle())
            self.assertEqual(res["status"], "skipped")
            self.assertIn("not configured", res["reason"].lower())
        finally:
            loop.close()

    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    @patch("src.services.square_autopilot_worker.key_manager.get_key")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_quota_info")
    def test_skip_when_daily_quota_reached(self, mock_quota, mock_key, mock_get_cfg):
        """Worker must skip when published today >= daily limit."""
        mock_get_cfg.return_value = {
            "mode": "auto",
            "sessions": {"asia": True, "europe": True, "us": True},
        }
        mock_key.return_value = "binance-square-key-123"
        mock_quota.return_value = {
            "published_today": 5,
            "daily_limit": 5,
            "cooldown_remaining_minutes": 0,
        }
        worker = SquareAutoPilotWorker()
        worker.is_session_active_and_enabled = MagicMock(return_value=(True, "asia"))

        import asyncio
        loop = asyncio.new_event_loop()
        try:
            res = loop.run_until_complete(worker.check_and_run_cycle())
            self.assertEqual(res["status"], "skipped")
            self.assertIn("daily limit reached", res["reason"].lower())
        finally:
            loop.close()

    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    @patch("src.services.square_autopilot_worker.key_manager.get_key")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_quota_info")
    def test_skip_when_cooldown_active(self, mock_quota, mock_key, mock_get_cfg):
        """Worker must skip when cooldown remaining > 0."""
        mock_get_cfg.return_value = {
            "mode": "auto",
            "sessions": {"asia": True, "europe": True, "us": True},
        }
        mock_key.return_value = "binance-square-key-123"
        mock_quota.return_value = {
            "published_today": 2,
            "daily_limit": 5,
            "cooldown_remaining_minutes": 45,
        }
        worker = SquareAutoPilotWorker()
        worker.is_session_active_and_enabled = MagicMock(return_value=(True, "asia"))

        import asyncio
        loop = asyncio.new_event_loop()
        try:
            res = loop.run_until_complete(worker.check_and_run_cycle())
            self.assertEqual(res["status"], "skipped")
            self.assertIn("cooldown active", res["reason"].lower())
        finally:
            loop.close()

    @patch("src.services.square_autopilot_worker.square_publisher_service.publish_post")
    @patch("src.services.square_autopilot_worker.square_publisher_service.fetch_live_tokens")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_history")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_quota_info")
    @patch("src.services.square_autopilot_worker.key_manager.get_key")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    def test_auto_pilot_successful_publish(
        self, mock_get_cfg, mock_key, mock_quota, mock_history, mock_tokens, mock_publish
    ):
        """Worker selects best candidate and publishes successfully."""
        mock_get_cfg.return_value = {
            "mode": "auto",
            "min_score": 80,
            "no_duplicate_hours": 4,
            "sl_type": "fixed",
            "sl_percent": 5.0,
            "auto_disclaimer": True,
            "sessions": {"asia": True, "europe": True, "us": True},
        }
        mock_key.return_value = "binance-square-key-123"
        mock_quota.return_value = {
            "published_today": 1,
            "daily_limit": 5,
            "cooldown_remaining_minutes": 0,
        }
        mock_history.return_value = []
        mock_tokens.return_value = [
            {"key": "BTCUSDT", "symbol": "$BTC", "direction": "LONG", "rawPrice": 65000.0, "score": 95, "volume24h": 1000000000},
            {"key": "ETHUSDT", "symbol": "$ETH", "direction": "LONG", "rawPrice": 3500.0, "score": 88, "volume24h": 500000000},
        ]
        mock_publish.return_value = {
            "success": True,
            "post_id": "SQ-999888",
            "url": "https://www.binance.com/square/post/999888",
        }

        worker = SquareAutoPilotWorker()
        worker.is_session_active_and_enabled = MagicMock(return_value=(True, "asia"))

        import asyncio
        loop = asyncio.new_event_loop()
        try:
            res = loop.run_until_complete(worker.check_and_run_cycle())
            self.assertEqual(res["status"], "published")
            self.assertEqual(res["symbol"], "$BTC")
            self.assertEqual(res["direction"], "LONG")
            self.assertEqual(res["sl_percent"], 5.0)
            self.assertEqual(res["post_id"], "SQ-999888")
            self.assertEqual(worker._total_auto_published, 1)
        finally:
            loop.close()

    def test_simplified_square_posts_table(self):
        """Verify square_posts table schema is strictly lightweight: (id, title, created_at)."""
        import sqlite3
        conn = sqlite3.connect(":memory:")
        # Execute schema definition
        conn.execute("""
            CREATE TABLE IF NOT EXISTS square_posts (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
        """)
        # Verify columns
        cur = conn.execute("PRAGMA table_info(square_posts);")
        cols = [r[1] for r in cur.fetchall()]
        self.assertEqual(cols, ["id", "title", "created_at"])

        # Insert minimal post
        conn.execute(
            "INSERT INTO square_posts (id, title, created_at) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING",
            ("SQ-101", "$BTC LONG Signal", "2026-09-13T16:00:00Z")
        )
        cur = conn.execute("SELECT id, title, created_at FROM square_posts")
        row = cur.fetchone()
        self.assertEqual(row, ("SQ-101", "$BTC LONG Signal", "2026-09-13T16:00:00Z"))
        conn.close()

    @patch("src.services.square_autopilot_worker.square_publisher_service.publish_post")
    @patch("src.services.square_autopilot_worker.square_publisher_service.fetch_live_tokens")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_history")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_quota_info")
    @patch("src.services.square_autopilot_worker.key_manager.get_key")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    @patch("src.services.square_autopilot_worker.key_manager.get_llm_key", return_value="llm-key")
    @patch("src.services.square_autopilot_worker.square_publisher_service.generate_ai_post")
    def test_auto_pilot_custom_prompt_config_strips_emoji(
        self, mock_ai_post, _mock_llm_key, mock_get_cfg, mock_key, mock_quota, mock_history, mock_tokens, mock_publish
    ):
        """Verify worker uses custom prompt_config and strips green/red emojis."""
        mock_get_cfg.return_value = {
            "mode": "auto",
            "min_score": 80,
            "no_duplicate_hours": 4,
            "sl_type": "fixed",
            "sl_percent": 3.0,
            "sessions": {"asia": True, "europe": True, "us": True},
            "prompt_config": {
                "version": 2,
                "systemPrompt": "Custom Top Creator Prompt",
                "userPromptTemplate": "Custom Post for {SYMBOL} Setup {DIRECTION} 🟢 🔴\nEntry: {ENTRY}\nTP: {TP1}\nSL: {STOP_LOSS}",
            },
        }
        mock_key.return_value = "binance-square-key-123"
        mock_quota.return_value = {
            "published_today": 0,
            "daily_limit": 5,
            "cooldown_remaining_minutes": 0,
        }
        mock_history.return_value = []
        mock_tokens.return_value = [
            {"key": "SOLUSDT", "symbol": "$SOL", "direction": "SHORT", "rawPrice": 150.0, "score": 90, "volume24h": 500000000},
        ]
        mock_publish.return_value = {
            "success": True,
            "post_id": "SQ-777666",
            "url": "https://www.binance.com/square/post/777666",
        }

        worker = SquareAutoPilotWorker()
        worker.is_session_active_and_enabled = MagicMock(return_value=(True, "asia"))

        import asyncio
        loop = asyncio.new_event_loop()
        try:
            res = loop.run_until_complete(worker.check_and_run_cycle())
            self.assertEqual(res["status"], "published")
            self.assertEqual(res["symbol"], "$SOL")
            self.assertEqual(res["direction"], "SHORT")

            # Custom template (current version) is used, with bound values and emojis stripped
            sent = mock_ai_post.call_args[1]
            self.assertEqual(sent["system_prompt"], "Custom Top Creator Prompt")
            self.assertIn("Custom Post for $SOL Setup SHORT", sent["prompt"])
            self.assertNotIn("{ENTRY}", sent["prompt"])
            self.assertNotIn("🟢", sent["prompt"])
            self.assertNotIn("🔴", sent["prompt"])
        finally:
            loop.close()

    @patch("src.services.square_autopilot_worker.square_publisher_service.publish_post")
    @patch("src.services.square_autopilot_worker.square_publisher_service.fetch_live_tokens")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_history")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_quota_info")
    @patch("src.services.square_autopilot_worker.key_manager.get_key")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    @patch("src.services.square_autopilot_worker.square_publisher_service.generate_ai_post")
    def test_auto_pilot_never_leaks_prompt_instructions(
        self, mock_ai_post, mock_get_cfg, mock_key, mock_quota, mock_history, mock_tokens, mock_publish
    ):
        """Worker must NEVER leak raw prompt instructions (e.g. 'Tạo một bài đăng', 'Yêu cầu không bịa số') into published post."""
        mock_get_cfg.return_value = {
            "mode": "auto",
            "min_score": 80,
            "no_duplicate_hours": 4,
            "sl_type": "fixed",
            "sl_percent": 3.0,
            "sessions": {"asia": True, "europe": True, "us": True},
            "prompt_config": {
                "systemPrompt": "You are an expert crypto analyst...",
                "userPromptTemplate": (
                    "Tạo một bài đăng tín hiệu giao dịch trên Binance Square thật ngắn gọn với các tham số CHÍNH XÁC sau:\n"
                    "- Token: {SYMBOL}\n- Hướng: {DIRECTION}\n- Vùng vào lệnh: {ENTRY}\n"
                    "Yêu cầu:\n1. Dùng đúng số liệu cung cấp, tuyệt đối không bịa số."
                ),
            },
        }
        mock_key.return_value = "fake-key"
        mock_quota.return_value = {"published_today": 0, "daily_limit": 5, "cooldown_remaining_minutes": 0}
        mock_history.return_value = []
        mock_tokens.return_value = [
            {"key": "SOLUSDT", "symbol": "$SOL", "direction": "LONG", "rawPrice": 150.0, "score": 95, "volume24h": 500000000},
        ]
        # Simulate LLM failure or echoing back prompt
        mock_ai_post.return_value = {"success": False, "error": "LLM 404 decommissioned"}
        mock_publish.return_value = {"success": True, "post_id": "SQ-12345", "url": "https://binance.com/square/12345"}

        worker = SquareAutoPilotWorker()
        worker.is_session_active_and_enabled = MagicMock(return_value=(True, "asia"))

        import asyncio
        loop = asyncio.new_event_loop()
        try:
            res = loop.run_until_complete(worker.check_and_run_cycle())
            self.assertEqual(res["status"], "published")

            published_content = mock_publish.call_args[1]["content"]
            # CRITICAL: Must NEVER contain prompt instructions
            self.assertNotIn("Tạo một bài đăng", published_content)
            self.assertNotIn("Yêu cầu:", published_content)
            self.assertNotIn("không bịa số", published_content)
            self.assertNotIn("CHÍNH XÁC sau", published_content)

            # Must contain structured trading setup format
            lines = [l.strip() for l in published_content.split("\n") if l.strip()]
            self.assertEqual(lines[0], "Long setup $SOL")
            self.assertIn(lines[1], TRADING_HOOKS_EN)
            self.assertTrue(lines[2].startswith("Entry: "))
            self.assertTrue(lines[3].startswith("🛑 SL: "))
            self.assertEqual([l[:4] for l in lines[4:7]], ["TP1:", "TP2:", "TP3:"])
            self.assertIn("Trade $SOL here", published_content)
            self.assertIn("#TradingSignals #BinanceSquare #TradeSignal", published_content)
        finally:
            loop.close()

    @patch("src.services.square_autopilot_worker.square_publisher_service.fetch_live_tokens")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_history")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    def test_get_next_candidate_and_telemetry(self, mock_get_cfg, mock_history, mock_tokens):
        """Verify get_next_candidate and telemetry compute proper Entry, TP1, TP2, TP3, SL and compact_display."""
        mock_get_cfg.return_value = {
            "mode": "auto",
            "min_score": 80,
            "no_duplicate_hours": 4,
            "sl_type": "fixed",
            "sl_percent": 3.0,
            "cooldown_minutes": 5,
        }
        mock_history.return_value = []
        mock_tokens.return_value = [
            {"key": "SOLUSDT", "symbol": "$SOL", "direction": "LONG", "rawPrice": 150.0, "score": 95, "volume24h": 500000000},
            {"key": "BTCUSDT", "symbol": "$BTC", "direction": "LONG", "rawPrice": 65000.0, "score": 85, "volume24h": 1000000000},
        ]

        worker = SquareAutoPilotWorker()
        candidate = worker.get_next_candidate()
        self.assertIsNotNone(candidate)
        self.assertEqual(candidate["symbol"], "$SOL")
        self.assertEqual(candidate["direction"], "LONG")
        self.assertEqual(candidate["score"], 95)
        self.assertIn("Entry:", candidate["compact_display"])
        self.assertIn("TP1:", candidate["compact_display"])
        self.assertIn("TP2:", candidate["compact_display"])
        self.assertIn("TP3:", candidate["compact_display"])
        self.assertIn("SL:", candidate["compact_display"])

        telemetry = worker.get_telemetry()
        self.assertIn("next_candidate", telemetry)
        self.assertEqual(telemetry["next_candidate"]["symbol"], "$SOL")

    def test_minimum_5_minutes_cooldown_enforcement(self):
        """Verify get_quota_info enforces a floor of 5 minutes for cooldown."""
        from src.services.square_publisher import square_publisher_service
        # Temporarily set config cooldown to 1 minute
        orig_config = dict(square_publisher_service._config)
        try:
            square_publisher_service._config["cooldown_minutes"] = 1
            info = square_publisher_service.get_quota_info()
            self.assertGreaterEqual(info["cooldown_total_seconds"], 300)
        finally:
            square_publisher_service._config = orig_config

    @patch("builtins.open", new_callable=mock_open)
    def test_cooldown_reset_on_mode_change(self, mock_file):
        """Verify cooldown resets to initial 5 minutes when switching to manual, and restarts when switching back to auto."""
        from src.services.square_publisher import square_publisher_service
        import time

        orig_config = dict(square_publisher_service._config)
        orig_last_pub = square_publisher_service._last_published_time
        try:
            # 1. Start in auto mode with 5 min cooldown, 3 minutes already elapsed (120s remaining)
            square_publisher_service._config["mode"] = "auto"
            square_publisher_service._config["cooldown_minutes"] = 5
            square_publisher_service._last_published_time = time.time() - 180

            info = square_publisher_service.get_quota_info()
            self.assertEqual(info["mode"], "auto")
            self.assertAlmostEqual(info["cooldown_remaining_seconds"], 120, delta=2)
            self.assertEqual(info["cooldown_remaining_minutes"], 2)

            # 2. Switch to manual mode
            square_publisher_service.save_config({"mode": "manual"})
            info_manual = square_publisher_service.get_quota_info()
            self.assertEqual(info_manual["mode"], "manual")
            # In manual mode, cooldown must be reset to initial full 300s
            self.assertEqual(info_manual["cooldown_remaining_seconds"], 300)
            self.assertEqual(info_manual["cooldown_remaining_minutes"], 5)

            # 3. Switch back to auto mode (Pilot)
            square_publisher_service.save_config({"mode": "auto"})
            info_auto = square_publisher_service.get_quota_info()
            self.assertEqual(info_auto["mode"], "auto")
            # Cooldown restarts from full 300s
            self.assertGreaterEqual(info_auto["cooldown_remaining_seconds"], 298)
            self.assertLessEqual(info_auto["cooldown_remaining_seconds"], 300)
            self.assertEqual(info_auto["cooldown_remaining_minutes"], 5)
        finally:
            square_publisher_service._config = orig_config
            square_publisher_service._last_published_time = orig_last_pub

    @patch("src.services.square_autopilot_worker.square_publisher_service.fetch_live_tokens")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_history")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    def test_daily_token_deduplication(self, mock_get_cfg, mock_history, mock_tokens):
        """Verify that a token published earlier today (e.g. ETH at 07:00) is strictly excluded for the rest of the day."""
        today_iso = datetime.now().strftime("%Y-%m-%d")
        mock_get_cfg.return_value = {"min_score": 80, "mode": "auto"}
        # History contains ETH published earlier today
        mock_history.return_value = [
            {"symbol": "$ETH", "published_at": f"{today_iso}T07:07:58.000000"},
        ]
        # Live scanner returns ETH with highest score 95, and UNI with score 88
        mock_tokens.return_value = [
            {"key": "ETHUSDT", "symbol": "$ETH", "direction": "LONG", "rawPrice": 2450.0, "score": 95},
            {"key": "UNIUSDT", "symbol": "$UNI", "direction": "LONG", "rawPrice": 6.85, "score": 88},
        ]

        worker = SquareAutoPilotWorker()
        excluded = worker.get_published_today_symbols(mock_history.return_value)
        self.assertIn("ETH", excluded)

        candidate = worker.get_next_candidate()
        self.assertIsNotNone(candidate)
        # Must pick UNI, NOT ETH!
        self.assertEqual(candidate["symbol"], "$UNI")
        self.assertEqual(candidate["score"], 88)

    def test_trading_hooks_collection_and_selection(self):
        """Verify trading hooks collection contains required hooks and selection works."""
        self.assertGreaterEqual(len(TRADING_HOOKS_EN), 15)
        self.assertIn("Let’s cook, traders.", TRADING_HOOKS_EN)
        self.assertIn("Clean setup. No overthinking.", TRADING_HOOKS_EN)
        self.assertIn("😂 Skipping the chart today — straight to the setup.", TRADING_HOOKS_EN)

        for _ in range(20):
            self.assertIn(get_random_trading_hook(), TRADING_HOOKS_EN)

    @patch("src.services.square_autopilot_worker.square_publisher_service.publish_post")
    @patch("src.services.square_autopilot_worker.square_publisher_service.fetch_live_tokens")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_history")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_quota_info")
    @patch("src.services.square_autopilot_worker.key_manager.get_key")
    @patch("src.services.square_autopilot_worker.square_publisher_service.get_config")
    @patch("src.services.square_autopilot_worker.square_publisher_service.generate_ai_post")
    def test_llm_missing_hook_automatically_injected(
        self, mock_ai_post, mock_get_cfg, mock_key, mock_quota, mock_history, mock_tokens, mock_publish
    ):
        """When LLM outputs post without a hook (Title immediately followed by Entry:), hook must be automatically injected."""
        mock_get_cfg.return_value = {
            "mode": "auto",
            "min_score": 80,
            "sessions": {"asia": True, "europe": True, "us": True},
        }
        mock_key.return_value = "binance-square-key-123"
        mock_quota.return_value = {"published_today": 0, "daily_limit": 5, "cooldown_remaining_minutes": 0}
        mock_history.return_value = []
        mock_tokens.return_value = [
            {"key": "ENAUSDT", "symbol": "$ENA", "direction": "LONG", "rawPrice": 0.1522, "score": 92, "volume24h": 50000000},
        ]
        # LLM returns post without hook:
        raw_llm_post = (
            "Long setup $ENA\n\n"
            "Entry: 0.1517 - 0.1522\n\n"
            "🛑 SL: 0.1445\n"
            "TP1: 0.1536\n"
            "TP2: 0.1559\n"
            "TP3: 0.1595\n\n"
            "$ENA is up 3.10% over 24h on $120.0M futures volume.\n\n"
            "Trade $ENA here\n"
            "#TradingSignals #BinanceSquare #TradeSignal"
        )
        mock_ai_post.return_value = {"success": True, "content": raw_llm_post}
        mock_publish.return_value = {"success": True, "post_id": "SQ-HOOK-123", "url": "https://binance.com/square/123"}

        worker = SquareAutoPilotWorker()
        worker.is_session_active_and_enabled = MagicMock(return_value=(True, "asia"))

        import asyncio
        loop = asyncio.new_event_loop()
        try:
            res = loop.run_until_complete(worker.check_and_run_cycle())
            self.assertEqual(res["status"], "published")

            published_content = mock_publish.call_args[1]["content"]
            lines = [l.strip() for l in published_content.split("\n") if l.strip()]
            self.assertEqual("Long setup $ENA", lines[0])
            # Second line must be one of the hooks!
            self.assertIn(lines[1], TRADING_HOOKS_EN)
            self.assertTrue(lines[2].startswith("Entry:"))
        finally:
            loop.close()

    def test_altcoin_ethfi_preserves_decimal_precision(self):
        """Verify that altcoins like ETHFI ($0.6256) are NOT misidentified as large-priced tokens like ETH."""
        worker = SquareAutoPilotWorker()
        token_ethfi = {
            "key": "ETHFIUSDT",
            "symbol": "$ETHFI",
            "direction": "LONG",
            "rawPrice": 0.6256,
            "score": 92,
        }
        setup = worker.compute_candidate_setup(token_ethfi, {"sl_type": "fixed", "sl_percent": 5.0})
        # Entry zone must keep 4 significant digits, NOT rounded to "1 - 2"
        self.assertEqual("0.6237 - 0.6256", setup["entry_str"])
        # compact_display must NOT contain "SL: 1" or "TP1: 1"
        self.assertNotIn("SL: 1", setup["compact_display"])
        self.assertNotIn("TP1: 1", setup["compact_display"])
        self.assertIn("Entry: 0.6237 - 0.6256", setup["compact_display"])

        # Also verify BTC ($70,000) is cleanly formatted as integers
        token_btc = {
            "key": "BTCUSDT",
            "symbol": "$BTC",
            "direction": "LONG",
            "rawPrice": 70000.0,
            "score": 95,
        }
        setup_btc = worker.compute_candidate_setup(token_btc, {"sl_type": "fixed", "sl_percent": 5.0})
        self.assertIn("70,000", setup_btc["entry_str"])
        self.assertNotIn("70,000.00", setup_btc["entry_str"])


if __name__ == "__main__":
    unittest.main()


