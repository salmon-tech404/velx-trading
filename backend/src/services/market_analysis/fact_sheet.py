"""Deterministic fact sheets for Market Search.

Every number the LLM may cite comes from here, with its source and timestamp. Missing data is
recorded in `missing` and never replaced by a default value.
"""

from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Awaitable, Dict, List, Optional, Tuple

import httpx
import pandas as pd

from src.services.binance_intel_service import BinanceIntelService
from src.services.liquidation_heatmap_service import LiquidationHeatmapService
from src.services.market_analysis import config
from src.services.market_analysis.historical_analogs import compute_analogs
from src.services.market_analysis.indicators import (
    adx,
    atr,
    bb_width_pct,
    efficiency_ratio,
    ema,
    klines_to_df,
    macd_hist,
    regime_series,
    rsi,
    swing_pivots,
)

logger = logging.getLogger(__name__)

COINGECKO_GLOBAL_URL = "https://api.coingecko.com/api/v3/global"
SRC_SPOT = "Binance klines"
SRC_FUTURES = "Binance USD-M Futures"


def round_price(value: float) -> float:
    if value < 1:
        return round(value, 6)
    if value < 10:
        return round(value, 4)
    return round(value, 2)


class FactBook:
    """Collects facts with sequential ids; values that are None are recorded as missing instead."""

    def __init__(self, prefix: str = "") -> None:
        self.facts: List[Dict[str, Any]] = []
        self.missing: List[str] = []
        self._prefix = prefix

    def add(self, key: str, label: str, value: Any, source: str, as_of: str, unit: Optional[str] = None, **extra: Any) -> None:
        full_key = f"{self._prefix}{key}"
        if value is None or (isinstance(value, float) and pd.isna(value)):
            self.missing.append(full_key)
            return
        if isinstance(value, float):
            value = round(value, 6)
        self.facts.append({
            "id": "",
            "key": full_key,
            "label": label,
            "value": value,
            "unit": unit,
            "source": source,
            "as_of": as_of,
            **extra,
        })

    def miss(self, *keys: str) -> None:
        self.missing.extend(f"{self._prefix}{k}" for k in keys)

    def merge(self, other: "FactBook") -> None:
        self.facts.extend(other.facts)
        self.missing.extend(other.missing)

    def finalize(self) -> Tuple[List[Dict[str, Any]], List[str]]:
        for i, fact in enumerate(self.facts, 1):
            fact["id"] = f"F{i:02d}"
        return self.facts, sorted(set(self.missing))


async def _timed(timings: Dict[str, int], name: str, coro: Awaitable[Any]) -> Any:
    """Await `coro`, record its latency, and return the exception instead of raising it."""
    started = time.perf_counter()
    try:
        return await coro
    except Exception as exc:
        logger.warning("Fact sheet source %s failed: %s", name, exc)
        return exc
    finally:
        timings[name] = int((time.perf_counter() - started) * 1000)


def _ok(result: Any) -> bool:
    return result is not None and not isinstance(result, Exception)


def _now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


# --------------------------------------------------------------------------- group builders
def _add_timeframe(book: FactBook, tf: str, df: pd.DataFrame, as_of: str) -> None:
    recent = df.tail(config.INDICATOR_BARS).reset_index(drop=True)
    close = recent["close"]
    src = f"{SRC_SPOT} {tf}"
    book.add(f"tf.{tf}.close", f"Close {tf}", round_price(float(close.iloc[-1])), src, as_of)
    book.add(f"tf.{tf}.rsi", f"RSI(14) {tf}", round(float(rsi(close).iloc[-1]), 2), src, as_of)
    book.add(f"tf.{tf}.macd_hist", f"MACD histogram {tf}", float(macd_hist(close).iloc[-1]), src, as_of)
    book.add(f"tf.{tf}.ema20", f"EMA20 {tf}", round_price(float(ema(close, 20).iloc[-1])), src, as_of)
    book.add(f"tf.{tf}.ema50", f"EMA50 {tf}", round_price(float(ema(close, 50).iloc[-1])), src, as_of)
    book.add(f"tf.{tf}.bb_width_pct", f"Bollinger width {tf}", round(float(bb_width_pct(close).iloc[-1]), 2), src, as_of, "%")
    book.add(f"tf.{tf}.atr", f"ATR(14) {tf}", round_price(float(atr(recent).iloc[-1])), src, as_of)
    book.add(f"tf.{tf}.adx", f"ADX(14) {tf}", round(float(adx(recent).iloc[-1]), 2), src, as_of)
    book.add(f"tf.{tf}.er", f"Efficiency ratio(10) {tf}", round(float(efficiency_ratio(close).iloc[-1]), 3), src, as_of)
    book.add(f"tf.{tf}.regime", f"Regime {tf}", str(regime_series(recent, config.ADX_TREND_THRESHOLD).iloc[-1]), src, as_of)


def _add_confluence(book: FactBook, regimes: Dict[str, str], as_of: str) -> None:
    if not regimes:
        book.miss("confluence.bull_count", "confluence.bear_count")
        return
    src = "Derived from regimes " + ",".join(regimes)
    book.add("confluence.bull_count", "Timeframes trending up", sum(r == "trending_up" for r in regimes.values()), src, as_of)
    book.add("confluence.bear_count", "Timeframes trending down", sum(r == "trending_down" for r in regimes.values()), src, as_of)


def _distinct_levels(levels: List[float]) -> List[float]:
    out: List[float] = []
    for lvl in levels:
        if all(abs(lvl - kept) / kept * 100 >= config.LEVEL_MIN_GAP_PCT for kept in out):
            out.append(lvl)
    return out


def _add_levels(book: FactBook, frames: Dict[str, pd.DataFrame], price: float, as_of: str) -> None:
    # Pivots inside half an ATR(4h) of price are noise for planning entries and stops.
    min_gap = config.LEVEL_MIN_DISTANCE_ATR * float(atr(frames["4h"].tail(config.INDICATOR_BARS)).iloc[-1]) if "4h" in frames else 0.0
    lows: List[float] = []
    highs: List[float] = []
    for tf in ("4h", "1d"):
        if tf in frames:
            pl, ph = swing_pivots(frames[tf].tail(config.INDICATOR_BARS), config.PIVOT_LEFT, config.PIVOT_RIGHT)
            lows.extend(pl)
            highs.extend(ph)
    supports = _distinct_levels(sorted({lvl for lvl in lows + highs if lvl < price - min_gap}, reverse=True))
    resistances = _distinct_levels(sorted({lvl for lvl in highs + lows if lvl > price + min_gap}))
    src = "Swing pivots (fractal 2/2) on Binance 4h + 1d"
    for side, levels in (("support", supports), ("resistance", resistances)):
        for n in (1, 2):
            key = f"level.{side}.{n}"
            if len(levels) < n:
                book.miss(key, f"{key}.distance_pct")
                continue
            lvl = round_price(levels[n - 1])
            book.add(key, f"{side.title()} {n}", lvl, src, as_of)
            book.add(f"{key}.distance_pct", f"Distance to {side} {n}", round((lvl / price - 1) * 100, 2), src, as_of, "%")
    daily = frames.get("1d")
    if daily is None or len(daily) < 8:
        book.miss("level.prev_day_high", "level.prev_day_low", "level.week_high", "level.week_low")
        return
    src_d = f"{SRC_SPOT} 1d"
    book.add("level.prev_day_high", "Previous day high", round_price(float(daily["high"].iloc[-2])), src_d, as_of)
    book.add("level.prev_day_low", "Previous day low", round_price(float(daily["low"].iloc[-2])), src_d, as_of)
    book.add("level.week_high", "7-day high", round_price(float(daily["high"].tail(7).max())), src_d, as_of)
    book.add("level.week_low", "7-day low", round_price(float(daily["low"].tail(7).min())), src_d, as_of)


def _pct_change(series: List[float], back: int) -> Optional[float]:
    if len(series) <= back or series[-1 - back] <= 0:
        return None
    return round((series[-1] / series[-1 - back] - 1) * 100, 2)


def _add_derivatives(book: FactBook, raw: Dict[str, Any], as_of: str) -> None:
    funding = raw.get("funding_history")
    premium = raw.get("premium")
    oi = raw.get("oi_series")
    intel = raw.get("futures_intel")

    book.add("deriv.funding_now_pct", "Funding rate (current)", round(premium["funding_rate_pct"], 4) if _ok(premium) else None,
             SRC_FUTURES, as_of, "%")
    book.add("deriv.funding_avg7d_pct", "Funding rate 7-day mean",
             round(sum(funding) / len(funding), 4) if _ok(funding) and funding else None, SRC_FUTURES, as_of, "%")
    if _ok(premium) and premium["index_price"] > 0:
        basis = (premium["mark_price"] - premium["index_price"]) / premium["index_price"] * 100
        book.add("deriv.basis_pct", "Mark vs index basis", round(basis, 4), SRC_FUTURES, as_of, "%")
    else:
        book.miss("deriv.basis_pct")
    if _ok(oi) and oi:
        book.add("deriv.oi_now_usd", "Open interest (USD)", round(oi[-1], 0), SRC_FUTURES, as_of, "USD")
        book.add("deriv.oi_change_24h_pct", "Open interest change 24h", _pct_change(oi, 24), SRC_FUTURES, as_of, "%")
        book.add("deriv.oi_change_7d_pct", "Open interest change 7d", _pct_change(oi, len(oi) - 1), SRC_FUTURES, as_of, "%")
    else:
        book.miss("deriv.oi_now_usd", "deriv.oi_change_24h_pct", "deriv.oi_change_7d_pct")
    top = (intel or {}).get("top_traders") or {} if _ok(intel) else {}
    glob = (intel or {}).get("global_accounts") or {} if _ok(intel) else {}
    book.add("deriv.top_trader_long_ratio", "Top-trader long share", top.get("long_ratio"), SRC_FUTURES, as_of, "%")
    book.add("deriv.global_long_ratio", "All-account long share", glob.get("long_ratio"), SRC_FUTURES, as_of, "%")


def _add_liquidations(book: FactBook, heatmap: Any, as_of: str) -> None:
    stats = heatmap.get("stats") if _ok(heatmap) else None
    src = "Liquidation heatmap (Binance futures, 1w)"
    for side, magnet_key in (("above", "upside_magnet"), ("below", "downside_magnet")):
        magnet = (stats or {}).get(magnet_key)
        if not magnet:
            book.miss(f"liq.{side}.1", f"liq.{side}.1.distance_pct")
        else:
            book.add(f"liq.{side}.1", f"Strongest liquidation cluster {side}", round_price(float(magnet["price"])), src, as_of,
                     volume_usd=magnet.get("volume_usd"))
            book.add(f"liq.{side}.1.distance_pct", f"Distance to liquidation cluster {side}", magnet.get("distance_pct"), src, as_of, "%")
        # The heatmap exposes a single magnet per side, so liq.*.2 is never offered (not "missing").


def _add_events(book: FactBook, events: Any, as_of: str) -> None:
    if not _ok(events):
        book.miss("event.macro", "event.crypto")
        return
    for kind in ("macro", "crypto"):
        for n, ev in enumerate(events.get(kind, []), 1):
            book.add(f"event.{kind}.{n}", ev.get("name_vi") or ev.get("name") or "", ev.get("name"), "Macro calendar (synced)", as_of,
                     scheduled_at=ev.get("scheduled_at"), impact_level=ev.get("impact_level"),
                     consensus=ev.get("consensus"), previous=ev.get("previous_original"))


def _add_analogs(book: FactBook, frames: Dict[str, pd.DataFrame], as_of: str) -> None:
    for tf, horizons in (("1d", config.ANALOG_HORIZONS_1D), ("4h", config.ANALOG_HORIZONS_4H)):
        df = frames.get(tf)
        if df is None:
            book.miss(f"analog.{tf}.n")
            continue
        res = compute_analogs(df, horizons)
        src = f"Historical analogs on {len(df)} Binance {tf} bars (past statistics, not a forecast)"
        book.add(f"analog.{tf}.n", f"Similar past setups ({tf})", res["n"], src, as_of, conditions=res["conditions"])
        if not res["sufficient"]:
            continue
        for label, stats in res["horizons"].items():
            for stat, value in stats.items():
                unit = "%" if stat != "n" else None
                book.add(f"analog.{tf}.h{label}.{stat}", f"After {label}: {stat} ({tf} analogs)", value, src, as_of, unit)


def _upcoming_events(symbol_base: Optional[str]) -> Dict[str, List[Dict[str, Any]]]:
    from src.services.calendar_service import calendar_service

    now = datetime.now(timezone.utc)
    window = dict(start_date=(now - timedelta(days=7)).strftime("%Y-%m-%d"), end_date=(now + timedelta(days=7)).strftime("%Y-%m-%d"))
    events = calendar_service.get_events_with_status(**window)["events"]
    now_key = now.isoformat()[:16]
    macro = [e for e in events if e.get("category") == "macro" and e.get("impact_level") == "high" and e.get("scheduled_at", "") >= now_key]
    # Catalogued indicators (CPI, FOMC, NFP...) are the ones that move crypto; list them first.
    macro.sort(key=lambda e: (e.get("canonical_key") is None, e.get("scheduled_at", "")))
    crypto = [e for e in events if e.get("category") == "crypto" and symbol_base and symbol_base in (e.get("related_assets") or [])]
    return {"macro": macro[:3], "crypto": crypto[:3]}


async def _load_frames(symbol: str, timings: Dict[str, int], timeframes=config.TIMEFRAMES) -> Dict[str, pd.DataFrame]:
    results = await asyncio.gather(*[
        _timed(timings, f"klines_{tf}", BinanceIntelService.get_klines(symbol, tf, limit, config.HTTP_TIMEOUT_SECONDS))
        for tf, limit in timeframes
    ])
    return {tf: klines_to_df(res) for (tf, _), res in zip(timeframes, results) if _ok(res)}


def _technical_book(frames: Dict[str, pd.DataFrame], as_of: str, prefix: str = "", tfs: Tuple[str, ...] = ("15m", "1h", "4h", "1d")) -> FactBook:
    book = FactBook(prefix)
    regimes: Dict[str, str] = {}
    for tf in tfs:
        if tf not in frames:
            book.miss(*(f"tf.{tf}.{k}" for k in ("close", "rsi", "macd_hist", "ema20", "ema50", "bb_width_pct", "atr", "adx", "er", "regime")))
            continue
        _add_timeframe(book, tf, frames[tf], as_of)
        regimes[tf] = str(regime_series(frames[tf].tail(config.INDICATOR_BARS).reset_index(drop=True), config.ADX_TREND_THRESHOLD).iloc[-1])
    _add_confluence(book, regimes, as_of)
    return book


async def _derivative_inputs(symbol: str, timings: Dict[str, int]) -> Dict[str, Any]:
    t = config.HTTP_TIMEOUT_SECONDS
    names = ("futures_intel", "funding_history", "premium", "oi_series")
    coros = (
        BinanceIntelService.get_futures_intel(symbol),
        BinanceIntelService.get_funding_history(symbol, 21, t),
        BinanceIntelService.get_premium_index(symbol, t),
        BinanceIntelService.get_open_interest_series(symbol, "1h", 168, t),
    )
    results = await asyncio.gather(*[_timed(timings, n, c) for n, c in zip(names, coros)])
    return dict(zip(names, results))


# --------------------------------------------------------------------------- public API
async def build_token_fact_sheet(symbol: str) -> Dict[str, Any]:
    """Multi-timeframe technicals, levels, derivatives, liquidations, events and analogs for one symbol."""
    sym = BinanceIntelService.clean_symbol(symbol)
    base = sym[:-4] if sym.endswith("USDT") else sym
    timings: Dict[str, int] = {}
    started = time.perf_counter()
    as_of = _now_iso()

    frames, deriv_raw, heatmap, events = await asyncio.gather(
        _load_frames(sym, timings),
        _derivative_inputs(sym, timings),
        _timed(timings, "liquidations", LiquidationHeatmapService.get_liquidation_heatmap(sym, "1w")),
        _timed(timings, "events", asyncio.to_thread(_upcoming_events, base)),
    )

    book = _technical_book(frames, as_of)
    if "1h" in frames and len(frames["1h"]) > 24:
        closes = frames["1h"]["close"].tolist()
        book.add("price.change_24h_pct", "Price change 24h", _pct_change(closes, 24), f"{SRC_SPOT} 1h", as_of, "%")
    else:
        book.miss("price.change_24h_pct")
    price_frame = frames.get("1h") if "1h" in frames else frames.get("4h")
    if price_frame is not None:
        _add_levels(book, frames, float(price_frame["close"].iloc[-1]), as_of)
    else:
        book.miss("level.support.1", "level.resistance.1")
    _add_derivatives(book, deriv_raw, as_of)
    _add_liquidations(book, heatmap, as_of)
    _add_events(book, events, as_of)
    _add_analogs(book, frames, as_of)

    facts, missing = book.finalize()
    timings["total"] = int((time.perf_counter() - started) * 1000)
    return {"symbol": sym, "generated_at": as_of, "facts": facts, "missing": missing, "timings_ms": timings}


async def _coingecko_global() -> Dict[str, Any]:
    async with httpx.AsyncClient(timeout=config.HTTP_TIMEOUT_SECONDS) as client:
        resp = await client.get(COINGECKO_GLOBAL_URL)
    resp.raise_for_status()
    return resp.json()["data"]


def _add_market_breadth(book: FactBook, overview: Any, as_of: str) -> None:
    if not _ok(overview) or overview.get("data_integrity") == "DEGRADED":
        book.miss("market.breadth.gainers_pct", "market.fear_greed")
        return
    src = "Binance spot 24h tickers"
    book.add("market.breadth.gainers_pct", "Share of USDT pairs up 24h", overview.get("gainers_pct"), src, as_of, "%")
    book.add("market.breadth.surge_count", "Pairs up more than 5%", overview.get("surge_count"), src, as_of)
    book.add("market.breadth.dump_count", "Pairs down more than 5%", overview.get("dump_count"), src, as_of)
    book.add("market.volume_24h_usd", "Total USDT-pair volume 24h", overview.get("total_volume_24h_usd"), src, as_of, "USD")
    fg = overview.get("fear_and_greed") or {}
    book.add("market.fear_greed", "Fear & Greed index", fg.get("score"), "alternative.me", as_of, classification=fg.get("label"))
    for side, rows in (("gainer", overview.get("top_gainers") or []), ("loser", overview.get("top_losers") or [])):
        for n, row in enumerate(rows[:5], 1):
            book.add(f"market.top_{side}.{n}", f"Top {side} {n}", row.get("symbol"), src, as_of)
            book.add(f"market.top_{side}.{n}.change_pct", f"Top {side} {n} change 24h", row.get("change_24h"), src, as_of, "%")
    for row in overview.get("sector_performance") or []:
        slug = "".join(ch.lower() if ch.isalnum() else "_" for ch in row["sector"]).strip("_")
        book.add(f"market.sector.{slug}.change_pct", f"Sector {row['sector']} average change 24h", row.get("avg_change_24h"), src, as_of, "%")


async def build_market_fact_sheet() -> Dict[str, Any]:
    """Market breadth, sentiment, sectors, global caps, BTC/ETH context and upcoming macro events."""
    timings: Dict[str, int] = {}
    started = time.perf_counter()
    as_of = _now_iso()
    major_tfs = (("4h", 1000), ("1d", 1000))

    overview, cg, btc_frames, eth_frames, btc_deriv, eth_deriv, events = await asyncio.gather(
        _timed(timings, "market_overview", BinanceIntelService.get_market_overview()),
        _timed(timings, "coingecko_global", _coingecko_global()),
        _load_frames("BTCUSDT", timings, major_tfs),
        _load_frames("ETHUSDT", timings, major_tfs),
        _derivative_inputs("BTCUSDT", timings),
        _derivative_inputs("ETHUSDT", timings),
        _timed(timings, "events", asyncio.to_thread(_upcoming_events, None)),
    )

    book = FactBook()
    _add_market_breadth(book, overview, as_of)
    if _ok(cg):
        dom = (cg.get("market_cap_percentage") or {}).get("btc")
        book.add("market.btc_dominance_pct", "BTC dominance", round(dom, 2) if dom is not None else None, "CoinGecko global", as_of, "%")
        mcap_change = cg.get("market_cap_change_percentage_24h_usd")
        book.add("market.total_mcap_change_24h_pct", "Total crypto market cap change 24h",
                 round(mcap_change, 2) if mcap_change is not None else None, "CoinGecko global", as_of, "%")
    else:
        book.miss("market.btc_dominance_pct", "market.total_mcap_change_24h_pct")
    for prefix, frames, deriv in (("btc.", btc_frames, btc_deriv), ("eth.", eth_frames, eth_deriv)):
        sub = _technical_book(frames, as_of, prefix, ("4h", "1d"))
        _add_derivatives(sub, deriv, as_of)
        book.merge(sub)
    _add_events(book, events, as_of)

    facts, missing = book.finalize()
    timings["total"] = int((time.perf_counter() - started) * 1000)
    return {"symbol": None, "generated_at": as_of, "facts": facts, "missing": missing, "timings_ms": timings}
