"""P1-T02: indicators and the token fact sheet (all network boundaries faked)."""

import asyncio
import json
from pathlib import Path
from unittest.mock import AsyncMock, patch

import numpy as np
import pandas as pd
import pytest

from src.services.market_analysis import fact_sheet as fs
from src.services.market_analysis import indicators as ind

FIXTURE_DIR = Path(__file__).resolve().parent / "fixtures" / "fix3"


@pytest.fixture(scope="module")
def near_4h_raw():
    return json.loads((FIXTURE_DIR / "binance_klines_NEARUSDT_4h_2026-10-10.json").read_text(encoding="utf-8"))


def test_indicators_ranges_on_real_klines(near_4h_raw):
    df = ind.klines_to_df(near_4h_raw)
    assert list(df.columns[:6]) == ["open_time", "open", "high", "low", "close", "volume"]
    assert 0 <= ind.rsi(df["close"]).iloc[-1] <= 100
    assert 0 <= ind.adx(df).iloc[-1] <= 100
    assert 0 <= ind.efficiency_ratio(df["close"]).iloc[-1] <= 1
    lows, highs = ind.swing_pivots(df.tail(200))
    assert lows and highs


def test_rsi_and_efficiency_ratio_hand_values():
    rising = pd.Series([float(i) for i in range(1, 40)])
    assert ind.rsi(rising).iloc[-1] == 100.0
    assert ind.efficiency_ratio(rising, 10).iloc[-1] == pytest.approx(1.0)
    zigzag = pd.Series([10.0, 11.0] * 20)
    assert ind.efficiency_ratio(zigzag, 10).iloc[-1] == pytest.approx(0.0)


def test_swing_pivots_hand_example():
    df = pd.DataFrame({"high": [5, 6, 9, 6, 5, 4, 5], "low": [4, 3, 5, 2, 4, 3, 4]}, dtype=float)
    lows, highs = ind.swing_pivots(df, 2, 2)
    assert highs == [9.0]
    assert lows == [2.0]


def _patched_sources(raw_klines, funding_fails=False):
    bis = "src.services.market_analysis.fact_sheet.BinanceIntelService"
    funding = AsyncMock(side_effect=ConnectionError("down")) if funding_fails else AsyncMock(return_value=[0.01] * 21)
    events = {"macro": [{"name": "Inflation Rate YoY", "name_vi": "Lạm phát CPI Mỹ", "scheduled_at": "2026-10-14T12:30:00Z",
                         "impact_level": "high", "consensus": 3.6, "previous_original": 3.4}], "crypto": []}
    return [
        patch(f"{bis}.get_klines", AsyncMock(return_value=raw_klines)),
        patch(f"{bis}.get_futures_intel", AsyncMock(return_value={"top_traders": {"long_ratio": 55.0}, "global_accounts": {"long_ratio": 60.0}})),
        patch(f"{bis}.get_funding_history", funding),
        patch(f"{bis}.get_premium_index", AsyncMock(return_value={"mark_price": 5.01, "index_price": 5.0, "funding_rate_pct": 0.012})),
        patch(f"{bis}.get_open_interest_series", AsyncMock(return_value=list(np.linspace(1e8, 1.2e8, 168)))),
        patch("src.services.market_analysis.fact_sheet.LiquidationHeatmapService.get_liquidation_heatmap",
              AsyncMock(return_value={"stats": {"upside_magnet": {"price": 6.0, "volume_usd": 1e6, "distance_pct": 8.0},
                                                "downside_magnet": {"price": 4.5, "volume_usd": 2e6, "distance_pct": -9.0}}})),
        patch("src.services.market_analysis.fact_sheet._upcoming_events", return_value=events),
    ]


def _run_sheet(patches):
    for p in patches:
        p.start()
    try:
        return asyncio.run(fs.build_token_fact_sheet("NEARUSDT"))
    finally:
        for p in patches:
            p.stop()


def test_token_fact_sheet_has_all_groups_and_no_none(near_4h_raw):
    sheet = _run_sheet(_patched_sources(near_4h_raw))
    keys = {f["key"] for f in sheet["facts"]}
    for k in ("tf.15m.rsi", "tf.4h.adx", "tf.1d.regime", "confluence.bull_count", "level.support.1", "level.resistance.1",
              "deriv.funding_now_pct", "deriv.funding_avg7d_pct", "deriv.oi_change_24h_pct", "deriv.basis_pct",
              "liq.above.1", "liq.below.1", "event.macro.1", "analog.1d.n"):
        assert k in keys, k
    ids = [f["id"] for f in sheet["facts"]]
    assert len(ids) == len(set(ids))
    assert all(f["value"] is not None for f in sheet["facts"])
    assert all(f["source"] and f["as_of"] for f in sheet["facts"])
    oi_change = next(f for f in sheet["facts"] if f["key"] == "deriv.oi_change_7d_pct")["value"]
    assert oi_change == pytest.approx(20.0, abs=0.01)


def test_failed_source_is_listed_as_missing(near_4h_raw):
    sheet = _run_sheet(_patched_sources(near_4h_raw, funding_fails=True))
    keys = {f["key"] for f in sheet["facts"]}
    assert "deriv.funding_avg7d_pct" not in keys
    assert "deriv.funding_avg7d_pct" in sheet["missing"]
    assert "deriv.funding_now_pct" in keys
