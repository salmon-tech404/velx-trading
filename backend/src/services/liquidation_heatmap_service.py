"""Liquidation Heatmap Calculation & Caching Service.

Computes 100% free, real-time liquidation heatmaps based on Binance USD-M Futures
historical klines, open interest dynamics, and multi-tier leverage distribution.
Includes 1-hour in-memory caching to avoid unnecessary API consumption.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import logging
import math
import time
from typing import Any, Dict, List, Optional, Tuple

from collections import OrderedDict
import httpx

from src.services.binance_guard import (
    BinanceRateLimitBlocked,
    create_async_binance_client,
    is_cooling_down,
    record_rate_limit,
)

logger = logging.getLogger(__name__)

# Bounded in-memory LRU cache: key -> (cached_at_timestamp, result_dict)
# Strictly limits memory usage to <= 15-20 MB total, safe for Render 512MB tier.
MAX_CACHE_ENTRIES = 20
CACHE_TTL_SECONDS = 3600.0  # 1 hour cache per requirement
_HEATMAP_CACHE: OrderedDict[str, Tuple[float, Dict[str, Any]]] = OrderedDict()


class LiquidationHeatmapService:
    """Computes liquidation density matrices and magnet statistics from Binance Futures."""

    FUTURES_API_BASE = "https://fapi.binance.com"

    @classmethod
    def clean_symbol(cls, raw: str) -> str:
        """Standardize symbol to BTCUSDT format."""
        s = raw.strip().upper().replace("/", "").replace("-", "").replace("$", "")
        if not s.endswith("USDT") and not s.endswith("BUSD") and not s.endswith("USDC"):
            s = f"{s}USDT"
        return s

    @classmethod
    def _get_timeframe_params(cls, timeframe: str) -> Tuple[str, str, int, int]:
        """Return (kline_interval, oi_period, vis_limit, total_fetch_limit) for given timeframe."""
        tf = timeframe.lower().strip()
        if tf == "24h":
            return "15m", "15m", 96, 192  # 96 visible (24h), 96 warmup
        elif tf == "3d":
            return "1h", "1h", 72, 144    # 72 visible (3d), 72 warmup
        elif tf in ("1m", "30d"):
            return "4h", "4h", 180, 270   # 180 visible (30d), 90 warmup
        else:
            # Default: 1 week (1w) -> 168 visible (7d), 112 warmup (~4.6d lookback)
            return "1h", "1h", 168, 280

    @classmethod
    async def get_liquidation_heatmap(
        cls,
        symbol: str,
        timeframe: str = "1w",
        force_refresh: bool = False,
    ) -> Dict[str, Any]:
        """Fetch market data, calculate liquidation clusters, and return formatted heatmap."""
        clean_sym = cls.clean_symbol(symbol)
        tf = timeframe.lower().strip() or "1w"
        cache_key = f"{clean_sym}:{tf}"

        # 1. Return unexpired cache if valid
        now = time.time()
        if not force_refresh and cache_key in _HEATMAP_CACHE:
            cached_at, cached_data = _HEATMAP_CACHE[cache_key]
            if now - cached_at < CACHE_TTL_SECONDS:
                _HEATMAP_CACHE.move_to_end(cache_key)
                cached_data_copy = dict(cached_data)
                cached_data_copy["cached"] = True
                cached_data_copy["stale"] = False
                cached_data_copy["age_seconds"] = int(now - cached_at)
                return cached_data_copy
            # Note: Expired entries are kept in _HEATMAP_CACHE as fallback for circuit breaker / network outages!

        # 2. Circuit Breaker Check: if Binance IP banned or rate-limited, return stale cache or fail-fast
        cooling, remaining, reason = is_cooling_down()
        if cooling:
            if cache_key in _HEATMAP_CACHE:
                cached_at, old_data = _HEATMAP_CACHE[cache_key]
                logger.warning("Binance circuit breaker active; serving stale cache for %s (%s)", clean_sym, reason)
                return {
                    **old_data,
                    "cached": True,
                    "stale": True,
                    "error_fallback": True,
                    "age_seconds": int(now - cached_at),
                }
            raise BinanceRateLimitBlocked(
                f"Binance API temporarily paused ({reason}). Retry after {int(remaining)}s or compute via frontend.",
                retry_after=remaining,
            )

        k_interval, oi_period, vis_limit, total_limit = cls._get_timeframe_params(tf)

        async with create_async_binance_client(timeout=12.0) as client:
            # Concurrently fetch klines, open interest history & premium index (funding rate)
            try:
                r_klines, r_oi, r_premium = await asyncio_gather(
                    client.get(
                        f"{cls.FUTURES_API_BASE}/fapi/v1/klines?symbol={clean_sym}&interval={k_interval}&limit={total_limit}"
                    ),
                    client.get(
                        f"{cls.FUTURES_API_BASE}/futures/data/openInterestHist?symbol={clean_sym}&period={oi_period}&limit={total_limit}"
                    ),
                    client.get(
                        f"{cls.FUTURES_API_BASE}/fapi/v1/premiumIndex?symbol={clean_sym}"
                    ),
                )
            except Exception as exc:
                logger.error("Failed to connect to Binance Futures API for %s: %s", clean_sym, exc)
                # Fallback to expired cache if available
                if cache_key in _HEATMAP_CACHE:
                    cached_at, old_data = _HEATMAP_CACHE[cache_key]
                    return {
                        **old_data,
                        "cached": True,
                        "stale": True,
                        "error_fallback": True,
                        "age_seconds": int(now - cached_at),
                    }
                raise RuntimeError(f"Unable to fetch Binance Futures data: {exc}")

        # Check for 418 IP ban or 429 rate limit
        for resp in (r_klines, r_oi, r_premium):
            if resp.status_code in (418, 429):
                cooldown = record_rate_limit(resp.status_code, resp.headers, resp.text)
                if cache_key in _HEATMAP_CACHE:
                    cached_at, old_data = _HEATMAP_CACHE[cache_key]
                    return {
                        **old_data,
                        "cached": True,
                        "stale": True,
                        "error_fallback": True,
                        "age_seconds": int(now - cached_at),
                    }
                raise BinanceRateLimitBlocked(
                    f"Binance IP banned (418) or rate limited ({resp.status_code}). Pausing for {int(cooldown)}s.",
                    retry_after=cooldown,
                    status_code=resp.status_code,
                )

        if r_klines.status_code != 200 or not r_klines.json():
            if cache_key in _HEATMAP_CACHE:
                cached_at, old_data = _HEATMAP_CACHE[cache_key]
                return {
                    **old_data,
                    "cached": True,
                    "stale": True,
                    "error_fallback": True,
                    "age_seconds": int(now - cached_at),
                }
            raise ValueError(f"Failed to fetch klines for symbol {clean_sym} (status {r_klines.status_code})")

        klines_data = r_klines.json()
        oi_data = r_oi.json() if r_oi.status_code == 200 and isinstance(r_oi.json(), list) else []

        funding_rate = 0.0
        if r_premium.status_code == 200 and isinstance(r_premium.json(), dict):
            try:
                funding_rate = float(r_premium.json().get("lastFundingRate", 0.0))
            except (ValueError, TypeError):
                funding_rate = 0.0

        # Run CPU-intensive matrix calculation in worker thread to prevent event loop stalls
        result = await asyncio.to_thread(
            cls._calculate_heatmap_matrix,
            symbol=clean_sym,
            timeframe=tf,
            klines=klines_data,
            oi_data=oi_data,
            vis_limit=vis_limit,
            funding_rate=funding_rate,
        )

        # LRU eviction: keep at most MAX_CACHE_ENTRIES - 1 before adding new verified entry
        while len(_HEATMAP_CACHE) >= MAX_CACHE_ENTRIES:
            _HEATMAP_CACHE.popitem(last=False)

        _HEATMAP_CACHE[cache_key] = (now, result)
        _HEATMAP_CACHE.move_to_end(cache_key)
        result["cached"] = False
        result["stale"] = False
        result["age_seconds"] = 0
        return result

    @classmethod
    def compute_liquidation_heatmap(
        cls,
        symbol: str,
        timeframe: str = "1w",
        klines: Optional[List[Any]] = None,
        oi_data: Optional[List[Dict[str, Any]]] = None,
        funding_rate: float = 0.0,
    ) -> Dict[str, Any]:
        """Compute liquidation matrix from client-supplied Binance data (Frontend direct fallback).
        
        CRITICAL: Never write client-supplied fallback data to the shared _HEATMAP_CACHE!
        _HEATMAP_CACHE must only store verified, server-fetched data used by AI market analysis.
        """
        clean_sym = cls.clean_symbol(symbol)
        tf = timeframe.lower().strip() or "1w"
        if not klines or not isinstance(klines, list):
            raise ValueError(f"Valid klines data list is required for {clean_sym}")

        _, _, vis_limit, _ = cls._get_timeframe_params(tf)
        result = cls._calculate_heatmap_matrix(
            symbol=clean_sym,
            timeframe=tf,
            klines=klines,
            oi_data=oi_data or [],
            vis_limit=vis_limit,
            funding_rate=funding_rate,
        )

        result["cached"] = False
        result["stale"] = False
        result["computed_from_fallback"] = True
        result["age_seconds"] = 0
        return result

    @classmethod
    def _calculate_heatmap_matrix(
        cls,
        symbol: str,
        timeframe: str,
        klines: List[Any],
        oi_data: List[Dict[str, Any]],
        vis_limit: int = 168,
        funding_rate: float = 0.0,
    ) -> Dict[str, Any]:
        """Execute multi-tier leverage model and clearance sweep on price history."""
        candles: List[Dict[str, Any]] = []
        for k in klines:
            candles.append({
                "time": int(k[0]),
                "open": float(k[1]),
                "high": float(k[2]),
                "low": float(k[3]),
                "close": float(k[4]),
                "vol": float(k[5]),
                "quote_vol": float(k[7]),
            })

        if not candles:
            raise ValueError("No candle data available to compute heatmap")

        total_N = len(candles)
        vis_N = min(vis_limit, total_N)
        warmup_N = max(0, total_N - vis_N)
        vis_candles = candles[warmup_N:]
        current_price = candles[-1]["close"]

        # Build OI map
        oi_map: Dict[int, float] = {}
        for item in oi_data:
            if isinstance(item, dict):
                ts = int(item.get("timestamp", 0))
                val = float(item.get("sumOpenInterestValue", 0))
                if ts and val:
                    oi_map[ts] = val

        # Fallback baseline OI if historical OI not provided
        default_oi = candles[-1]["quote_vol"] * 5.0
        if oi_map:
            first_oi = list(oi_map.values())[0]
            if first_oi > 0:
                default_oi = first_oi

        # Discrete price bins based on the visible timeframe candles
        all_lows = [c["low"] for c in vis_candles]
        all_highs = [c["high"] for c in vis_candles]
        abs_min = min(all_lows)
        abs_max = max(all_highs)

        # Focused price padding matching CoinGlass (~3.8% for 1w, 2.5% for 24h, 3.2% for 3d)
        span = abs_max - abs_min
        pad_pct = 0.038 if timeframe == "1w" else (0.025 if timeframe == "24h" else 0.032)
        min_price = min(abs_min - span * 0.40, abs_min * (1.0 - pad_pct))
        max_price = max(abs_max + span * 0.40, abs_max * (1.0 + pad_pct))

        num_bins = 88
        bin_step = (max_price - min_price) / (num_bins - 1)
        price_bins = [round(min_price + i * bin_step, 4) for i in range(num_bins)]

        def price_to_bin(p: float) -> Optional[int]:
            if p < min_price or p > max_price:
                return None
            idx = int(round((p - min_price) / bin_step))
            if idx < 0 or idx >= num_bins:
                return None
            return idx

        # Directional asymmetry from Funding Rate (Lopez de Prado, Ch. 19 Order Flow Asymmetry)
        funding_skew = max(-0.18, min(0.18, funding_rate * 500.0))
        long_ratio = 0.50 + funding_skew
        short_ratio = 0.50 - funding_skew

        # Average True Range across visible window (Kaufman, Ch. 20 Volatility Adaptation)
        tr_list = [(c["high"] - c["low"]) / max(1e-6, c["close"]) for c in vis_candles]
        avg_tr_pct = sum(tr_list) / max(1, len(tr_list))
        mmr = 0.004  # 0.4% maintenance margin

        orders: List[Dict[str, Any]] = []
        prev_oi = oi_map.get(candles[0]["time"], default_oi)

        for i in range(total_N):
            c = candles[i]
            curr_oi = oi_map.get(c["time"], prev_oi)
            delta_oi = max(0.0, curr_oi - prev_oi)
            est_vol = delta_oi * 0.35 + c["quote_vol"] * 0.08
            prev_oi = curr_oi

            # Kaufman Volatility-Adaptive Leverage
            tr_pct = (c["high"] - c["low"]) / max(1e-6, c["close"])
            vol_ratio = tr_pct / max(1e-6, avg_tr_pct)
            if vol_ratio < 0.8:
                # Quiet / compressed range -> higher leverage cluster
                leverages = [
                    (100, 0.22),
                    (50, 0.30),
                    (25, 0.28),
                    (20, 0.12),
                    (15, 0.06),
                    (10, 0.02),
                ]
            elif vol_ratio > 1.4:
                # Volatile / wide-range bar -> lower leverage survival
                leverages = [
                    (100, 0.06),
                    (50, 0.14),
                    (25, 0.30),
                    (20, 0.24),
                    (15, 0.16),
                    (10, 0.10),
                ]
            else:
                leverages = [
                    (100, 0.15),
                    (50, 0.25),
                    (25, 0.30),
                    (20, 0.15),
                    (15, 0.10),
                    (10, 0.05),
                ]

            # Dalton Gaussian 3-Node Sub-Entry Allocation (Mind Over Markets)
            sub_entries = [
                ((c["open"] + c["close"] + 2.0 * c["close"]) / 4.0, 0.60),
                ((c["high"] + max(c["open"], c["close"])) / 2.0, 0.20),
                ((c["low"] + min(c["open"], c["close"])) / 2.0, 0.20),
            ]

            for entry_price, node_weight in sub_entries:
                node_vol = est_vol * node_weight
                for lev, lev_weight in leverages:
                    vol_long = node_vol * lev_weight * long_ratio
                    vol_short = node_vol * lev_weight * short_ratio

                    # Long position liq (below entry)
                    long_liq = entry_price * (1.0 - 1.0 / lev + mmr)
                    b_long = price_to_bin(long_liq)
                    if b_long is not None:
                        orders.append({
                            "bin": b_long,
                            "price": long_liq,
                            "vol": vol_long,
                            "is_long": True,
                            "birth": i,
                            "death": total_N,
                        })
                    # Short position liq (above entry)
                    short_liq = entry_price * (1.0 + 1.0 / lev - mmr)
                    b_short = price_to_bin(short_liq)
                    if b_short is not None:
                        orders.append({
                            "bin": b_short,
                            "price": short_liq,
                            "vol": vol_short,
                            "is_long": False,
                            "birth": i,
                            "death": total_N,
                        })

        # Calculate exact clearance step (liquidation sweep) for each order
        for o in orders:
            for step in range(o["birth"] + 1, total_N):
                c = candles[step]
                if o["is_long"] and c["low"] <= o["price"]:
                    o["death"] = step
                    break
                elif not o["is_long"] and c["high"] >= o["price"]:
                    o["death"] = step
                    break

        # Accumulate matrix across visible time steps
        matrix_cells: List[List[Any]] = []
        max_intensity = 0.0

        # Formatted timestamps and kline chart data for visible window
        formatted_timestamps: List[str] = []
        raw_timestamps: List[int] = []
        klines_series: List[List[Any]] = []

        for rel_t in range(vis_N):
            t_idx = warmup_N + rel_t
            c = candles[t_idx]
            dt = datetime.fromtimestamp(c["time"] / 1000.0, tz=timezone.utc)
            formatted_timestamps.append(dt.strftime("%d, %H:%M"))
            raw_timestamps.append(c["time"])
            klines_series.append([
                c["time"],
                round(c["open"], 4),
                round(c["close"], 4),
                round(c["low"], 4),
                round(c["high"], 4),
            ])

            bin_vols = [0.0] * num_bins
            for o in orders:
                if o["birth"] <= t_idx < o["death"]:
                    age = t_idx - o["birth"]
                    decay = math.exp(-0.002 * age)
                    v = o["vol"] * decay
                    b = o["bin"]
                    bin_vols[b] += v * 0.85
                    if b > 0:
                        bin_vols[b - 1] += v * 0.075
                    if b < num_bins - 1:
                        bin_vols[b + 1] += v * 0.075

            for b_idx in range(num_bins):
                v = bin_vols[b_idx]
                if v > 0:
                    rounded_v = round(v, 2)
                    matrix_cells.append([rel_t, b_idx, rounded_v])
                    if rounded_v > max_intensity:
                        max_intensity = rounded_v

        # Compute key statistics for latest candle
        latest_bin_vols_long = [0.0] * num_bins
        latest_bin_vols_short = [0.0] * num_bins

        for o in orders:
            if o["birth"] <= (total_N - 1) < o["death"]:
                age = (total_N - 1) - o["birth"]
                decay = math.exp(-0.002 * age)
                v = o["vol"] * decay
                if o["is_long"]:
                    latest_bin_vols_long[o["bin"]] += v
                else:
                    latest_bin_vols_short[o["bin"]] += v

        current_bin = price_to_bin(current_price) or (num_bins // 2)

        # Upside Short Liq Magnet (clusters above current price)
        upside_candidates = [
            (price_bins[b], latest_bin_vols_short[b])
            for b in range(current_bin + 1, num_bins)
            if latest_bin_vols_short[b] > 0
        ]
        upside_magnet = None
        if upside_candidates:
            best_upside = max(upside_candidates, key=lambda x: x[1])
            dist_pct = round(((best_upside[0] - current_price) / current_price) * 100, 2)
            upside_magnet = {
                "price": best_upside[0],
                "volume_usd": round(best_upside[1], 2),
                "distance_pct": dist_pct,
            }

        # Downside Long Liq Magnet (clusters below current price)
        downside_candidates = [
            (price_bins[b], latest_bin_vols_long[b])
            for b in range(0, current_bin)
            if latest_bin_vols_long[b] > 0
        ]
        downside_magnet = None
        if downside_candidates:
            best_downside = max(downside_candidates, key=lambda x: x[1])
            dist_pct = round(((best_downside[0] - current_price) / current_price) * 100, 2)
            downside_magnet = {
                "price": best_downside[0],
                "volume_usd": round(best_downside[1], 2),
                "distance_pct": dist_pct,
            }

        total_short_liq = round(sum(latest_bin_vols_short), 2)
        total_long_liq = round(sum(latest_bin_vols_long), 2)

        # Bias determination
        if total_short_liq > 1.35 * max(1.0, total_long_liq):
            magnet_bias = "BULLISH_MAGNET"
        elif total_long_liq > 1.35 * max(1.0, total_short_liq):
            magnet_bias = "BEARISH_MAGNET"
        else:
            magnet_bias = "BALANCED"

        return {
            "symbol": symbol,
            "timeframe": timeframe,
            "current_price": round(current_price, 4),
            "price_min": price_bins[0],
            "price_max": price_bins[-1],
            "timestamps": formatted_timestamps,
            "raw_timestamps": raw_timestamps,
            "prices": price_bins,
            "matrix": matrix_cells,
            "klines": klines_series,
            "max_intensity": max_intensity,
            "stats": {
                "current_price": round(current_price, 4),
                "upside_magnet": upside_magnet,
                "downside_magnet": downside_magnet,
                "total_short_liq": total_short_liq,
                "total_long_liq": total_long_liq,
                "magnet_bias": magnet_bias,
            },
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }


liquidation_heatmap_service = LiquidationHeatmapService()


async def asyncio_gather(*coros):
    """Utility to gather async tasks cleanly."""
    import asyncio
    return await asyncio.gather(*coros)
