"""Unit tests for Square trading-signal Entry / TP / SL levels and post template."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.services.square_trade_setup import (
    DEFAULT_SIGNAL_USER_PROMPT,
    build_market_context,
    compute_trade_levels,
    ensure_hook_after_title,
    format_level,
    render_signal_post,
    render_signal_prompt,
)


def _pct(a: float, b: float) -> float:
    return abs(a - b) / b * 100


class TestTradeLevels(unittest.TestCase):
    def test_tp1_gap_from_entry_near_edge_and_no_overlap(self):
        for direction in ("LONG", "SHORT"):
            setup = compute_trade_levels("$ZEC", direction, 1250.0, 3.0)
            near_edge = setup["entry_high"] if direction == "LONG" else setup["entry_low"]
            self.assertGreaterEqual(_pct(setup["tp1"], near_edge), 0.8)
            self.assertLessEqual(_pct(setup["tp1"], near_edge), 1.0)
            if direction == "LONG":
                self.assertLess(setup["entry_high"], setup["tp1"])
                self.assertLess(setup["tp1"], setup["tp2"])
                self.assertLess(setup["tp2"], setup["tp3"])
            else:
                self.assertGreater(setup["entry_low"], setup["tp1"])
                self.assertGreater(setup["tp1"], setup["tp2"])
                self.assertGreater(setup["tp2"], setup["tp3"])

    def test_sl_is_configured_percent_beyond_entry(self):
        long_setup = compute_trade_levels("$SUI", "LONG", 1.10, 3.0)
        self.assertAlmostEqual(long_setup["sl"], long_setup["entry_low"] * 0.97)
        short_setup = compute_trade_levels("$SUI", "SHORT", 1.10, 7.5)
        self.assertAlmostEqual(short_setup["sl"], short_setup["entry_high"] * 1.075)

    def test_targets_snap_to_swing_levels(self):
        # SHORT at 100 with swing lows at 99.0 (TP1 window) and 97.5 (TP2 window)
        lows = [101, 100.5, 100, 99.0, 100, 100.5, 101, 100, 99, 97.5, 99, 100, 101]
        highs = [x + 0.5 for x in lows]
        setup = compute_trade_levels("$XYZ", "SHORT", 100.0, 3.0, candles=[(highs, lows)])
        self.assertAlmostEqual(setup["tp1"], 99.0 * 1.001)
        self.assertAlmostEqual(setup["tp2"], 97.5 * 1.001)
        self.assertEqual(setup["level_sources"]["tp1"], "support")
        self.assertEqual(setup["level_sources"]["tp2"], "support")
        self.assertEqual(setup["level_sources"]["tp3"], "baseline")

    def test_scalping_only_has_tp1(self):
        setup = compute_trade_levels("$BTC", "LONG", 70000.0, 3.0, strategy="scalping")
        self.assertIsNone(setup["tp2"])
        self.assertIsNone(setup["tp3"])
        post = render_signal_post({**setup, "market_summary": ""}, "Let’s cook, traders.")
        self.assertIn("TP1:", post)
        self.assertNotIn("TP2:", post)
        self.assertTrue(post.startswith("Long scalp setup $BTC\n"))

    def test_price_formatting(self):
        self.assertEqual(format_level(70210.4, large=True), "70,210")
        self.assertEqual(format_level(1.0967, large=False), "1.097")
        self.assertEqual(format_level(0.6256, large=False), "0.6256")
        self.assertEqual(format_level(84.33, large=False), "84.33")
        setup = compute_trade_levels("$ETHFI", "LONG", 0.6256, 5.0)
        self.assertEqual(setup["entry_text"], "0.6237 - 0.6256")


class TestSignalPost(unittest.TestCase):
    def _setup(self):
        setup = compute_trade_levels("$ZEC", "SHORT", 1250.0, 3.0)
        facts, summary = build_market_context(
            "$ZEC",
            1250.0,
            {"change_pct": -4.2, "quote_volume": 812_400_000, "high": 1301, "low": 1190},
            {"funding_rate_pct": 0.01, "open_interest": 250_000, "top_traders": {}},
        )
        setup["market_facts"] = facts
        setup["market_summary"] = summary
        return setup

    def test_template_post_layout(self):
        post = render_signal_post(self._setup(), "😂 Skipping the chart, saves us both some time.")
        lines = post.split("\n")
        self.assertEqual(lines[0], "Short setup $ZEC")
        self.assertEqual(lines[1], "😂 Skipping the chart, saves us both some time.")
        self.assertTrue(lines[3].startswith("Entry: 1,250 - 1,254"))
        self.assertTrue(lines[5].startswith("🛑 SL: "))
        self.assertEqual([l[:4] for l in lines[6:9]], ["TP1:", "TP2:", "TP3:"])
        self.assertIn("$ZEC is down 4.20% over 24h on $812.4M futures volume", post)
        self.assertTrue(post.endswith("Trade $ZEC here\n#TradingSignals #BinanceSquare #TradeSignal"))

    def test_prompt_contains_only_real_market_facts(self):
        prompt = render_signal_prompt(DEFAULT_SIGNAL_USER_PROMPT, self._setup(), "Let’s cook, traders.")
        self.assertIn("Title: Short setup $ZEC", prompt)
        self.assertIn("- 24h price change: -4.20%", prompt)
        self.assertIn("- Open interest: $312.5M", prompt)
        self.assertNotIn("{", prompt)

    def test_empty_market_data(self):
        facts, summary = build_market_context("$ZEC", 1250.0, None, None)
        self.assertEqual(facts, [])
        self.assertEqual(summary, "")

    def test_hook_injected_when_missing(self):
        content = "Long setup $ENA\n\nEntry: 0.1517 - 0.1522\n\n🛑 SL: 0.1445"
        fixed = ensure_hook_after_title(content, "Time to hunt.")
        self.assertEqual(fixed.split("\n")[:3], ["Long setup $ENA", "Time to hunt.", ""])
        self.assertEqual(ensure_hook_after_title(fixed, "Time to hunt."), fixed)


if __name__ == "__main__":
    unittest.main()
