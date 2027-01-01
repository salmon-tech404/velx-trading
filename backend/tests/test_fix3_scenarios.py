"""P1-T04: verdict scoring and scenarios are computed by code from fact-sheet keys."""

from datetime import datetime, timedelta, timezone

from src.services.market_analysis.scenarios import build_scenarios, scenario_prices
from src.services.market_analysis.scoring import score_verdict


def _sheet(bull=True, with_deriv=True, event_hours=None):
    facts = []

    def add(key, value, **extra):
        facts.append({"id": f"F{len(facts) + 1:02d}", "key": key, "label": key, "value": value, "unit": None,
                      "source": "test", "as_of": "2026-10-10T00:00:00Z", **extra})

    for tf in ("15m", "1h", "4h", "1d"):
        add(f"tf.{tf}.close", 100.0)
        add(f"tf.{tf}.rsi", 62.0 if bull else 35.0)
        add(f"tf.{tf}.macd_hist", 0.8 if bull else -0.8)
        add(f"tf.{tf}.ema20", 98.0 if bull else 102.0)
        add(f"tf.{tf}.ema50", 95.0 if bull else 105.0)
        add(f"tf.{tf}.atr", 2.0)
        add(f"tf.{tf}.regime", "trending_up" if bull else "trending_down")
    add("confluence.bull_count", 4 if bull else 0)
    add("confluence.bear_count", 0 if bull else 4)
    for key, value in (("level.support.1", 96.0), ("level.support.2", 92.0), ("level.resistance.1", 104.0), ("level.resistance.2", 110.0)):
        add(key, value)
    if with_deriv:
        add("deriv.funding_now_pct", 0.005 if bull else 0.03)
        add("deriv.funding_avg7d_pct", 0.01)
        add("deriv.oi_change_24h_pct", 4.0 if bull else -4.0)
        add("deriv.top_trader_long_ratio", 58.0 if bull else 42.0)
    add("liq.above.1", 107.0)
    add("liq.below.1", 93.0)
    if event_hours is not None:
        when = (datetime(2026, 10, 10, tzinfo=timezone.utc) + timedelta(hours=event_hours)).isoformat()
        add("event.macro.1", "Inflation Rate YoY", scheduled_at=when, impact_level="high")
    return {"generated_at": "2026-10-10T00:00:00Z", "facts": facts, "missing": [] if with_deriv else ["deriv.funding_now_pct"]}


def test_strong_uptrend_is_bullish_with_reasons():
    v = score_verdict(_sheet(True))
    assert v["verdict"] == "BULLISH"
    trend = next(c for c in v["components"] if c["name"] == "trend")
    assert trend["value"] > 0 and trend["reason_fact_ids"]


def test_strong_downtrend_is_bearish():
    assert score_verdict(_sheet(False))["verdict"] == "BEARISH"


def test_missing_derivatives_lowers_confidence():
    assert score_verdict(_sheet(True, with_deriv=False))["confidence"] < score_verdict(_sheet(True))["confidence"]


def test_event_within_48h_lowers_confidence_but_keeps_direction():
    base = score_verdict(_sheet(True))
    soon = score_verdict(_sheet(True, event_hours=12))
    later = score_verdict(_sheet(True, event_hours=96))
    assert soon["verdict"] == base["verdict"]
    assert soon["confidence"] < base["confidence"]
    assert soon["event_risk"] is not None
    assert later["confidence"] == base["confidence"]


def test_empty_sheet_is_neutral_low_confidence():
    v = score_verdict({"facts": [], "missing": []})
    assert v["verdict"] == "NEUTRAL" and v["confidence"] <= 10


def test_bull_and_bear_levels_are_ordered():
    s = build_scenarios(_sheet(True))
    bull, bear = s["bull"], s["bear"]
    assert bull["stop_loss"] < bull["entry_zone"][0] <= bull["entry_zone"][1] < bull["tp1"] < bull["tp2"] < bull["tp3"]
    assert bear["stop_loss"] > bear["entry_zone"][1] >= bear["entry_zone"][0] > bear["tp1"] > bear["tp2"] > bear["tp3"]
    assert bull["tp1"] == 107.0 and bull["tp2"] == 110.0
    assert all(v > 0 for v in bull["risk_reward"].values())


def test_scenario_needs_atr_and_trigger_level():
    sheet = _sheet(True)
    sheet["facts"] = [f for f in sheet["facts"] if f["key"] != "level.resistance.1"]
    s = build_scenarios(sheet)
    assert s["bull"] is None and s["bear"] is not None


def test_scenario_prices_lists_every_level():
    prices = scenario_prices(build_scenarios(_sheet(True)))
    assert 104.0 in prices and 107.0 in prices


def test_targets_always_three_and_not_hugging_entry():
    from src.services.market_analysis.scenarios import _targets

    assert _targets(100.0, 2.0, [150.0], 1) == [103.0, 105.0, 108.0]
    assert _targets(100.0, 2.0, [], -1) == [97.0, 95.0, 92.0]
    near = _targets(100.0, 2.0, [100.5, 104.0], 1)
    assert near[0] >= 101.0 and len(near) == 3 and near == sorted(near)
