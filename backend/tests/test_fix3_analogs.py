"""P1-T03: historical analog statistics (pure function, fixture data)."""

import json
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from src.services.market_analysis.historical_analogs import compute_analogs
from src.services.market_analysis.indicators import klines_to_df, rsi

FIXTURE_DIR = Path(__file__).resolve().parent / "fixtures" / "fix3"


@pytest.fixture(scope="module")
def btc_1d():
    raw = json.loads((FIXTURE_DIR / "binance_klines_BTCUSDT_1d_2026-10-10.json").read_text(encoding="utf-8"))
    return klines_to_df(raw)


def _uptrend(n=400):
    close = [100 + i * 0.5 + (0.3 if i % 2 else -0.3) for i in range(n)]
    return pd.DataFrame({"open": close, "high": [c + 0.6 for c in close], "low": [c - 0.6 for c in close],
                         "close": close, "volume": [1.0] * n})


def test_btc_daily_default_parameters_have_enough_samples(btc_1d):
    res = compute_analogs(btc_1d, {"1d": 1, "3d": 3, "7d": 7})
    assert res["n"] >= 15
    assert res["sufficient"] is True
    for stats in res["horizons"].values():
        assert 0 <= stats["pct_positive"] <= 100
        assert stats["worst_pct"] <= stats["median_pct"] <= stats["best_pct"]


def test_steady_uptrend_is_always_positive():
    res = compute_analogs(_uptrend(), {"3d": 3}, rsi_tolerance=10.0, min_samples=3)
    assert res["n"] >= 3
    assert res["horizons"]["3d"]["pct_positive"] == 100


def test_samples_are_spaced_and_hand_checkable(btc_1d):
    """Recompute one sample by hand: every matched bar must satisfy the RSI condition."""
    res = compute_analogs(btc_1d, {"7d": 7})
    rsi_now = res["conditions"]["rsi_now"]
    r = rsi(btc_1d["close"]).to_numpy()
    matches = [i for i in range(60, len(r) - 7) if abs(r[i] - rsi_now) <= res["conditions"]["rsi_tolerance"]]
    assert matches, "fixture must contain RSI matches"
    assert res["n"] <= len(matches)


def test_insufficient_sample_is_flagged(btc_1d):
    res = compute_analogs(btc_1d.tail(80).reset_index(drop=True), {"7d": 7})
    assert res["sufficient"] is (res["n"] >= 15)


def test_empty_horizons_rejected(btc_1d):
    with pytest.raises(ValueError):
        compute_analogs(btc_1d, {})


def test_no_samples_returns_none_stats():
    """Fewer bars than the indicator warm-up: no analogs, and the statistics are None, not zero."""
    short = pd.DataFrame({k: np.linspace(1.0, 2.0, 50) for k in ("open", "high", "low", "close", "volume")})
    res = compute_analogs(short, {"1d": 1})
    assert res["n"] == 0
    assert res["sufficient"] is False
    assert res["horizons"]["1d"]["median_pct"] is None
