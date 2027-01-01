"""Trade setup levels and live market context for Binance Square trading-signal posts.

Single source of the Entry / TP / SL numbers used by both the manual Square Studio
"Create Post" flow (via ``GET /api/square/trade-setup/{symbol}``) and the Auto-Pilot worker.

Level rules:
- Entry is a narrow zone whose near edge (the edge closest to the targets) is the current price.
- TP1 sits 0.8–1.0% beyond the entry near edge, so the entry never overlaps the TP zone.
- TP2 / TP3 snap to real swing highs (LONG) or swing lows (SHORT) from 1h + 4h candles,
  taken just before the level, and fall back to baseline distances when no level fits.
- SL is the configured stop-loss percent beyond the entry far edge.
- Scalping posts only carry TP1.
"""

from __future__ import annotations

import asyncio
import logging
import math
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import httpx

from src.services.binance_guard import (
    create_async_binance_client,
    is_cooling_down,
)

logger = logging.getLogger(__name__)

FUTURES_API_BASE = "https://fapi.binance.com"

ENTRY_ZONE_WIDTH_PCT = 0.3
# (min %, max %, preferred %) distance from the entry near edge
TP1_WINDOW = (0.8, 1.0, 0.9)
TP2_WINDOW = (1.8, 3.2, 2.4)
TP3_WINDOW = (3.6, 6.5, 4.8)
MIN_TP_SPACING_PCT = 0.6
# Take profit slightly before the level instead of exactly on it
LEVEL_BUFFER_PCT = 0.1
PIVOT_LOOKBACK = 3
KLINE_SERIES = (("1h", 168), ("4h", 120))

QUOTE_SUFFIXES = ("USDT", "USDC", "BUSD", "FDUSD", "PERP")
LARGE_PRICE_MAJORS = ("BTC", "ETH", "BNB")

CandleSeries = Tuple[Sequence[float], Sequence[float]]


def base_symbol(symbol: str) -> str:
    clean = (symbol or "").strip().upper().replace("$", "")
    for quote in QUOTE_SUFFIXES:
        if clean.endswith(quote) and len(clean) > len(quote):
            return clean[: -len(quote)]
    return clean


def is_large_price_token(price: float, symbol: str) -> bool:
    return price >= 100 or (base_symbol(symbol) in LARGE_PRICE_MAJORS and price >= 50)


def format_level(value: float, large: bool) -> str:
    """Integers for large-priced tokens, otherwise 4 significant digits (min 2 decimals)."""
    if large:
        return f"{round(value):,}"
    if value <= 0:
        return "0"
    decimals = max(2, 3 - math.floor(math.log10(value)))
    return f"{value:,.{decimals}f}"


def extract_pivot_levels(
    highs: Sequence[float], lows: Sequence[float], lookback: int = PIVOT_LOOKBACK
) -> Tuple[List[float], List[float]]:
    """Swing highs / lows: a bar whose high (low) is the extreme of `lookback` bars on each side."""
    pivot_highs: List[float] = []
    pivot_lows: List[float] = []
    length = min(len(highs), len(lows))
    for i in range(lookback, length - lookback):
        window_highs = highs[i - lookback : i + lookback + 1]
        window_lows = lows[i - lookback : i + lookback + 1]
        if highs[i] >= max(window_highs):
            pivot_highs.append(float(highs[i]))
        if lows[i] <= min(window_lows):
            pivot_lows.append(float(lows[i]))
    return sorted(set(pivot_highs)), sorted(set(pivot_lows))


def _pick_target(
    levels: Iterable[float],
    near: float,
    sign: int,
    window: Tuple[float, float, float],
    floor_pct: float,
) -> Tuple[float, float, bool]:
    """Return (target price, distance %, snapped_to_level) for one TP window."""
    lo, hi, preferred = window
    lo = max(lo, floor_pct)
    best: Optional[Tuple[float, float]] = None
    for level in levels:
        target = level * (1 - sign * LEVEL_BUFFER_PCT / 100)
        dist = sign * (target - near) / near * 100
        if lo <= dist <= hi and (best is None or abs(dist - preferred) < abs(best[1] - preferred)):
            best = (target, dist)
    if best:
        return best[0], best[1], True
    dist = max(preferred, lo)
    return near * (1 + sign * dist / 100), dist, False


def compute_trade_levels(
    symbol: str,
    direction: str,
    price: float,
    sl_percent: float,
    strategy: str = "tp_target",
    candles: Iterable[CandleSeries] = (),
) -> Dict[str, Any]:
    is_long = (direction or "LONG").upper() == "LONG"
    sign = 1 if is_long else -1
    width = ENTRY_ZONE_WIDTH_PCT / 100
    entry_low, entry_high = (price * (1 - width), price) if is_long else (price, price * (1 + width))

    levels: List[float] = []
    for highs, lows in candles:
        pivot_highs, pivot_lows = extract_pivot_levels(highs, lows)
        levels.extend(pivot_highs if is_long else pivot_lows)
    level_kind = "resistance" if is_long else "support"

    tp1, tp1_dist, tp1_snapped = _pick_target(levels, price, sign, TP1_WINDOW, 0.0)
    tp2: Optional[float] = None
    tp3: Optional[float] = None
    sources = {"tp1": level_kind if tp1_snapped else "baseline"}
    if strategy != "scalping":
        tp2, tp2_dist, tp2_snapped = _pick_target(levels, price, sign, TP2_WINDOW, tp1_dist + MIN_TP_SPACING_PCT)
        tp3, _, tp3_snapped = _pick_target(levels, price, sign, TP3_WINDOW, tp2_dist + MIN_TP_SPACING_PCT)
        sources["tp2"] = level_kind if tp2_snapped else "baseline"
        sources["tp3"] = level_kind if tp3_snapped else "baseline"

    sl = entry_low * (1 - sl_percent / 100) if is_long else entry_high * (1 + sl_percent / 100)

    large = is_large_price_token(price, symbol)
    low_text = format_level(entry_low, large)
    high_text = format_level(entry_high, large)
    if low_text == high_text:
        bump = 1.0 if large else entry_high * 0.001
        high_text = format_level(entry_high + bump, large)

    return {
        "symbol": f"${base_symbol(symbol)}",
        "direction": "LONG" if is_long else "SHORT",
        "strategy": strategy,
        "price": price,
        "entry_low": entry_low,
        "entry_high": entry_high,
        "tp1": tp1,
        "tp2": tp2,
        "tp3": tp3,
        "sl": sl,
        "sl_percent": sl_percent,
        "entry_text": f"{low_text} - {high_text}",
        "tp1_text": format_level(tp1, large),
        "tp2_text": format_level(tp2, large) if tp2 is not None else None,
        "tp3_text": format_level(tp3, large) if tp3 is not None else None,
        "sl_text": format_level(sl, large),
        "level_sources": sources,
    }


def _fmt_usd(value: float) -> str:
    if value >= 1e9:
        return f"${value / 1e9:.2f}B"
    if value >= 1e6:
        return f"${value / 1e6:.1f}M"
    if value >= 1e3:
        return f"${value / 1e3:.1f}K"
    return f"${value:,.0f}"


def build_market_context(
    symbol: str, price: float, ticker: Optional[Dict[str, Any]], futures: Optional[Dict[str, Any]]
) -> Tuple[List[str], str]:
    """Return (fact lines for the LLM prompt, one plain sentence for template posts)."""
    ticker_sym = f"${base_symbol(symbol)}"
    large = is_large_price_token(price, symbol)
    facts: List[str] = []
    summary_parts: List[str] = []

    if ticker:
        change = ticker.get("change_pct")
        volume = ticker.get("quote_volume")
        high = ticker.get("high")
        low = ticker.get("low")
        if change is not None:
            facts.append(f"24h price change: {change:+.2f}%")
        if volume:
            facts.append(f"24h futures volume: {_fmt_usd(volume)}")
        if high and low:
            facts.append(f"24h range: {format_level(low, large)} - {format_level(high, large)}")
        if change is not None:
            move = f"{ticker_sym} is {'up' if change >= 0 else 'down'} {abs(change):.2f}% over 24h"
            summary_parts.append(f"{move} on {_fmt_usd(volume)} futures volume" if volume else move)

    if futures:
        funding_pct = futures.get("funding_rate_pct")
        open_interest = futures.get("open_interest")
        top = futures.get("top_traders") or {}
        if funding_pct is not None:
            facts.append(f"Funding rate: {funding_pct:.4f}%")
            summary_parts.append(f"funding sits at {funding_pct:.4f}%")
        if open_interest:
            oi_usd = open_interest * price
            facts.append(f"Open interest: {_fmt_usd(oi_usd)}")
            summary_parts.append(f"open interest is near {_fmt_usd(oi_usd)}")
        if top.get("long_ratio") is not None and top.get("short_ratio") is not None:
            facts.append(f"Top trader long/short accounts: {top['long_ratio']}% / {top['short_ratio']}%")

    if not summary_parts:
        return facts, ""
    summary = summary_parts[0]
    if len(summary_parts) > 1:
        summary += ", while " + " and ".join(summary_parts[1:])
    return facts, summary[0].upper() + summary[1:] + "."


async def _fetch_klines(client: httpx.AsyncClient, pair: str, interval: str, limit: int) -> Optional[CandleSeries]:
    try:
        resp = await client.get(
            f"{FUTURES_API_BASE}/fapi/v1/klines", params={"symbol": pair, "interval": interval, "limit": limit}
        )
        if resp.status_code in (418, 429):
            return None
        resp.raise_for_status()
        rows = resp.json()
        return [float(k[2]) for k in rows], [float(k[3]) for k in rows]
    except Exception as exc:
        logger.warning("Trade setup klines %s %s failed: %s", pair, interval, exc)
        return None


async def _fetch_ticker(client: httpx.AsyncClient, pair: str) -> Optional[Dict[str, Any]]:
    try:
        resp = await client.get(f"{FUTURES_API_BASE}/fapi/v1/ticker/24hr", params={"symbol": pair})
        if resp.status_code in (418, 429):
            return None
        resp.raise_for_status()
        data = resp.json()
        return {
            "last_price": float(data["lastPrice"]),
            "change_pct": float(data["priceChangePercent"]),
            "quote_volume": float(data["quoteVolume"]),
            "high": float(data["highPrice"]),
            "low": float(data["lowPrice"]),
        }
    except Exception as exc:
        logger.warning("Trade setup 24h ticker %s failed: %s", pair, exc)
        return None


async def fetch_market_inputs(symbol: str) -> Dict[str, Any]:
    """Fetch 1h/4h candles, 24h ticker and futures intel from Binance. Missing parts come back empty."""
    from src.services.binance_intel_service import BinanceIntelService

    pair = f"{base_symbol(symbol)}USDT"
    cooling, remaining, reason = is_cooling_down()
    if cooling:
        logger.warning("Binance circuit breaker active (%s); skipping live network fetch for trade setup %s", reason, pair)
        return {"candles": [], "ticker": None, "futures": None}

    async with create_async_binance_client(timeout=8.0) as client:
        results = await asyncio.gather(
            *[_fetch_klines(client, pair, interval, limit) for interval, limit in KLINE_SERIES],
            _fetch_ticker(client, pair),
        )
    try:
        futures = await BinanceIntelService.get_futures_intel(pair)
    except Exception as exc:
        logger.warning("Trade setup futures intel %s failed: %s", pair, exc)
        futures = None
    return {
        "candles": [series for series in results[:-1] if series],
        "ticker": results[-1],
        "futures": futures,
    }


async def build_trade_setup(
    symbol: str,
    direction: str,
    sl_percent: float,
    strategy: str = "tp_target",
    price: Optional[float] = None,
) -> Dict[str, Any]:
    market = await fetch_market_inputs(symbol)
    ticker = market["ticker"]
    live_price = price if price and price > 0 else (ticker or {}).get("last_price")
    if not live_price:
        raise ValueError(f"No live price available for {symbol}")

    setup = compute_trade_levels(symbol, direction, live_price, sl_percent, strategy, market["candles"])
    facts, summary = build_market_context(symbol, live_price, ticker, market["futures"])
    setup["market_facts"] = facts
    setup["market_summary"] = summary
    return setup


# ── Post template & LLM prompt (keep in sync with frontend squareStudioStore.ts) ──

# Bump when the default prompt changes so stale saved prompt configs are ignored.
SIGNAL_PROMPT_VERSION = 2

SIGNAL_HASHTAGS = "#TradingSignals #BinanceSquare #TradeSignal"

DEFAULT_SIGNAL_SYSTEM_PROMPT = """You write short crypto trading-signal posts for Binance Square, in English only.

Every number (Entry, SL, TP) is pre-calculated from real support/resistance levels and the trader's stop-loss setting. Copy each number exactly as given. Never round, recalculate, reorder or add price levels.

Output only the post as plain text (no markdown, no code fences, no intro line), in exactly this layout:

<Title>
<Hook>

Entry: <Entry>

🛑 SL: <Stop loss>
<Take profit lines>

<Market context: 1-2 sentences>

Trade <$TICKER> here
#TradingSignals #BinanceSquare #TradeSignal

Rules:
- Title, Hook, Entry, Stop loss and Take profit lines: copy them exactly as given, keeping the $TICKER unchanged.
- Market context: 1-2 short, natural trader-style sentences built only from the facts under "Market data" (24h change, volume, range, funding, open interest, long/short ratio). Pick the 1-3 most notable facts and say what they suggest, using probabilistic language rather than certainty.
- Never invent news, ETF flows, listings, partnerships, indicators or any number that is not listed. If no market data is given, write one neutral sentence with no numbers.
- No profit-taking plan, no disclaimer, no extra hashtags, no emojis besides 🛑 and any already in the hook, and never 🟢 or 🔴."""

DEFAULT_SIGNAL_USER_PROMPT = """Write the Binance Square post for this setup.

Title: {TITLE}
Hook: {HOOK}
Entry: {ENTRY}
Stop loss: {STOP_LOSS}
Take profit lines:
{TP_LINES}

Market data for {SYMBOL} (Binance Futures, live):
{MARKET_CONTEXT}"""


def signal_title(setup: Dict[str, Any]) -> str:
    direction = "Long" if setup["direction"] == "LONG" else "Short"
    kind = "scalp setup" if setup.get("strategy") == "scalping" else "setup"
    return f"{direction} {kind} {setup['symbol']}"


def signal_tp_lines(setup: Dict[str, Any]) -> str:
    lines = [f"TP1: {setup['tp1_text']}"]
    if setup.get("tp2_text"):
        lines.append(f"TP2: {setup['tp2_text']}")
    if setup.get("tp3_text"):
        lines.append(f"TP3: {setup['tp3_text']}")
    return "\n".join(lines)


def render_signal_prompt(template: str, setup: Dict[str, Any], hook: str) -> str:
    facts = setup.get("market_facts") or []
    market_context = "\n".join(f"- {fact}" for fact in facts) if facts else "- (no market data available)"
    values = {
        "{TITLE}": signal_title(setup),
        "{HOOK}": hook,
        "{SYMBOL}": setup["symbol"],
        "{DIRECTION}": setup["direction"],
        "{ENTRY}": setup["entry_text"],
        "{STOP_LOSS}": setup["sl_text"],
        "{SL_PERCENT}": f"{setup['sl_percent']:g}",
        "{TP_LINES}": signal_tp_lines(setup),
        "{TP1}": setup["tp1_text"],
        "{TP2}": setup.get("tp2_text") or "none",
        "{TP3}": setup.get("tp3_text") or "none",
        "{MARKET_CONTEXT}": market_context,
        "{TECHNICAL_INDICATORS}": market_context,
    }
    for key, value in values.items():
        template = template.replace(key, value)
    return template


def render_signal_post(setup: Dict[str, Any], hook: str, disclaimer: str = "") -> str:
    """Template post used when no LLM is available. Same layout the LLM is asked for."""
    blocks = [
        f"{signal_title(setup)}\n{hook}",
        f"Entry: {setup['entry_text']}",
        f"🛑 SL: {setup['sl_text']}\n{signal_tp_lines(setup)}",
    ]
    if setup.get("market_summary"):
        blocks.append(setup["market_summary"])
    if disclaimer:
        blocks.append(disclaimer)
    blocks.append(f"Trade {setup['symbol']} here\n{SIGNAL_HASHTAGS}")
    return "\n\n".join(blocks)


def ensure_hook_after_title(content: str, hook: str) -> str:
    """Insert the hook when the LLM put Entry directly under the title."""
    lines = content.split("\n")
    non_empty = [i for i, line in enumerate(lines) if line.strip()]
    if len(non_empty) >= 2 and lines[non_empty[1]].strip().lower().startswith("entry"):
        title_idx = non_empty[0]
        return "\n".join(lines[: title_idx + 1] + [hook, ""] + lines[non_empty[1] :])
    return content
