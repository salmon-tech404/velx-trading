"""Historical analog statistics: how price behaved after past bars in the same state as now.

These are descriptive statistics of the past, not a forecast. A bar is "similar" when its RSI is
within a tolerance of the current RSI, its EMA20/EMA50 order matches, and its regime matches.
"""

from __future__ import annotations

from typing import Any, Dict, List

import numpy as np
import pandas as pd

from src.services.market_analysis import config
from src.services.market_analysis.indicators import ema, regime_series, rsi


def compute_analogs(
    df: pd.DataFrame,
    horizons_bars: Dict[str, int],
    rsi_tolerance: float = config.ANALOG_RSI_TOLERANCE,
    min_samples: int = config.ANALOG_MIN_SAMPLES,
    exclude_last_bars: int = 0,
) -> Dict[str, Any]:
    """Forward-return statistics over past bars matching the current RSI / EMA order / regime.

    `df` needs open/high/low/close/volume in chronological order. Matched bars are spaced at least
    max(horizon) bars apart so one long move is not counted several times.
    """
    if not horizons_bars:
        raise ValueError("horizons_bars must not be empty")
    work = df.iloc[: len(df) - exclude_last_bars] if exclude_last_bars else df
    close = work["close"].reset_index(drop=True)
    rsi_s = rsi(close).to_numpy()
    ema_sign = np.sign((ema(close, 20) - ema(close, 50)).to_numpy())
    regimes = regime_series(work.reset_index(drop=True), config.ADX_TREND_THRESHOLD).to_numpy()

    now = len(close) - 1
    conditions = {
        "rsi_now": round(float(rsi_s[now]), 2),
        "rsi_tolerance": rsi_tolerance,
        "ema20_above_ema50": bool(ema_sign[now] > 0),
        "regime": str(regimes[now]),
    }
    max_h = max(horizons_bars.values())
    samples: List[int] = []
    last_taken = -max_h
    for i in range(config.ANALOG_WARMUP_BARS, now - max_h + 1):
        if i - last_taken < max_h:
            continue
        if abs(rsi_s[i] - rsi_s[now]) > rsi_tolerance:
            continue
        if ema_sign[i] != ema_sign[now] or regimes[i] != regimes[now]:
            continue
        samples.append(i)
        last_taken = i

    closes = close.to_numpy()
    horizons: Dict[str, Dict[str, float]] = {}
    for label, bars in horizons_bars.items():
        rets = np.array([(closes[i + bars] / closes[i] - 1.0) * 100.0 for i in samples])
        horizons[label] = _summarise(rets)

    return {
        "n": len(samples),
        "conditions": conditions,
        "horizons": horizons,
        "sufficient": len(samples) >= min_samples,
    }


def _summarise(rets: np.ndarray) -> Dict[str, Any]:
    if rets.size == 0:
        return {"median_pct": None, "mean_pct": None, "pct_positive": None, "worst_pct": None, "best_pct": None}
    return {
        "median_pct": round(float(np.median(rets)), 2),
        "mean_pct": round(float(np.mean(rets)), 2),
        "pct_positive": round(float((rets > 0).mean() * 100.0), 1),
        "worst_pct": round(float(rets.min()), 2),
        "best_pct": round(float(rets.max()), 2),
    }
