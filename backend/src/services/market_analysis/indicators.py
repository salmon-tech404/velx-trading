"""Technical indicators on pandas OHLCV frames (Wilder smoothing where the textbook defines it)."""

from __future__ import annotations

from typing import List, Tuple

import numpy as np
import pandas as pd


def klines_to_df(raw_klines: list) -> pd.DataFrame:
    """Binance kline arrays -> DataFrame with float open/high/low/close/volume and UTC open_time."""
    df = pd.DataFrame(
        [row[:6] for row in raw_klines],
        columns=["open_time", "open", "high", "low", "close", "volume"],
    )
    for col in ("open", "high", "low", "close", "volume"):
        df[col] = df[col].astype(float)
    df["open_time"] = pd.to_datetime(df["open_time"].astype("int64"), unit="ms", utc=True)
    return df.reset_index(drop=True)


def _wilder(series: pd.Series, period: int) -> pd.Series:
    return series.ewm(alpha=1.0 / period, adjust=False).mean()


def ema(close: pd.Series, span: int) -> pd.Series:
    return close.ewm(span=span, adjust=False).mean()


def rsi(close: pd.Series, period: int = 14) -> pd.Series:
    delta = close.diff()
    gain = _wilder(delta.clip(lower=0.0), period)
    loss = _wilder(-delta.clip(upper=0.0), period)
    rs = gain / loss.replace(0.0, np.nan)
    out = 100.0 - 100.0 / (1.0 + rs)
    # No losses with some gains is maximal strength; no movement at all is neutral, not "undefined".
    out = out.where(loss != 0.0, 100.0)
    return out.where((gain != 0.0) | (loss != 0.0), 50.0)


def true_range(df: pd.DataFrame) -> pd.Series:
    prev_close = df["close"].shift()
    return pd.concat(
        [df["high"] - df["low"], (df["high"] - prev_close).abs(), (df["low"] - prev_close).abs()],
        axis=1,
    ).max(axis=1)


def atr(df: pd.DataFrame, period: int = 14) -> pd.Series:
    return _wilder(true_range(df), period)


def adx(df: pd.DataFrame, period: int = 14) -> pd.Series:
    up = df["high"].diff()
    down = -df["low"].diff()
    plus_dm = pd.Series(np.where((up > down) & (up > 0), up, 0.0), index=df.index)
    minus_dm = pd.Series(np.where((down > up) & (down > 0), down, 0.0), index=df.index)
    atr_s = atr(df, period).replace(0.0, np.nan)
    plus_di = 100.0 * _wilder(plus_dm, period) / atr_s
    minus_di = 100.0 * _wilder(minus_dm, period) / atr_s
    dx = 100.0 * (plus_di - minus_di).abs() / (plus_di + minus_di).replace(0.0, np.nan)
    return _wilder(dx.fillna(0.0), period)


def efficiency_ratio(close: pd.Series, period: int = 10) -> pd.Series:
    """Kaufman efficiency ratio: net move / path length over `period` bars (0 = noise, 1 = straight line)."""
    change = (close - close.shift(period)).abs()
    path = close.diff().abs().rolling(period).sum()
    return (change / path.replace(0.0, np.nan)).fillna(0.0).clip(0.0, 1.0)


def macd_hist(close: pd.Series, fast: int = 12, slow: int = 26, signal: int = 9) -> pd.Series:
    line = ema(close, fast) - ema(close, slow)
    return line - ema(line, signal)


def bb_width_pct(close: pd.Series, period: int = 20, std: float = 2.0) -> pd.Series:
    mid = close.rolling(period).mean()
    dev = close.rolling(period).std(ddof=0)
    return (2.0 * std * dev / mid.replace(0.0, np.nan)) * 100.0


def regime_series(df: pd.DataFrame, adx_threshold: float) -> pd.Series:
    """'trending_up' / 'trending_down' when ADX confirms a trend in the EMA20/EMA50 direction, else 'ranging'."""
    adx_s = adx(df)
    e20 = ema(df["close"], 20)
    e50 = ema(df["close"], 50)
    labels = np.where(
        (adx_s >= adx_threshold) & (e20 > e50),
        "trending_up",
        np.where((adx_s >= adx_threshold) & (e20 < e50), "trending_down", "ranging"),
    )
    return pd.Series(labels, index=df.index)


def swing_pivots(df: pd.DataFrame, left: int = 2, right: int = 2) -> Tuple[List[float], List[float]]:
    """Fractal pivots: a low (high) lower (higher) than the `left` bars before and `right` bars after it."""
    lows = df["low"].to_numpy()
    highs = df["high"].to_numpy()
    pivot_lows: List[float] = []
    pivot_highs: List[float] = []
    for i in range(left, len(df) - right):
        window_low = lows[i - left: i + right + 1]
        window_high = highs[i - left: i + right + 1]
        if lows[i] == window_low.min() and (window_low == lows[i]).sum() == 1:
            pivot_lows.append(float(lows[i]))
        if highs[i] == window_high.max() and (window_high == highs[i]).sum() == 1:
            pivot_highs.append(float(highs[i]))
    return pivot_lows, pivot_highs
