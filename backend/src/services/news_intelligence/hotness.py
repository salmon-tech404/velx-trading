"""Hotness scoring and live market movement integration for Square News (P3-T04).

Formula:
  score = Σ_publisher TIER_WEIGHT[tier] × exp(-age_hours / HOT_DECAY_HOURS)
          × (1 + 0.5 × (publisher_count - 1))
          × (1 + min(1, max(|market_moves[t]| for t in related_tokens) / 10))
"""

from __future__ import annotations

import asyncio
import logging
import math
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx

from src.services.binance_guard import create_async_binance_client, is_cooling_down

logger = logging.getLogger(__name__)

UTC = timezone.utc

TIER_WEIGHT: Dict[str, float] = {
    "official": 1.2,
    "top_tier_media": 1.0,
    "secondary_media": 0.7,
}

HOT_DECAY_HOURS: float = 12.0
MARKET_MOVES_CACHE_TTL: float = 300.0  # 5 minutes

_market_moves_cache: Dict[str, float] = {}
_market_moves_timestamp: float = 0.0
_cache_lock = asyncio.Lock()


def _parse_dt(s: str) -> datetime:
    if not s:
        return datetime(1970, 1, 1, tzinfo=UTC)
    s = s.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=UTC)
        return dt
    except Exception:
        return datetime(1970, 1, 1, tzinfo=UTC)


def hot_score(
    story: Dict[str, Any],
    now: Optional[datetime] = None,
    market_moves: Optional[Dict[str, float]] = None,
) -> float:
    """Compute the multi-factor virality and relevance hotness score for a story."""
    current_time = now or datetime.now(UTC)
    moves = market_moves or {}

    sources: List[Dict[str, Any]] = story.get("sources") or []

    # Calculate age_hours based on newest article in the cluster
    pub_dts: List[datetime] = []
    for s in sources:
        if s.get("published_at"):
            pub_dts.append(_parse_dt(s["published_at"]))
    if story.get("published_at"):
        pub_dts.append(_parse_dt(story["published_at"]))

    newest_dt = max(pub_dts) if pub_dts else current_time
    age_hours = max(0.0, (current_time - newest_dt).total_seconds() / 3600.0)

    # Publisher tier weighting: group by unique publisher
    pubs: Dict[str, str] = {}
    for s in sources:
        name = s.get("name") or "Unknown"
        tier = s.get("tier") or "top_tier_media"
        if name not in pubs or TIER_WEIGHT.get(tier, 1.0) > TIER_WEIGHT.get(pubs[name], 1.0):
            pubs[name] = tier

    tier_sum = sum(TIER_WEIGHT.get(t, 1.0) for t in pubs.values()) if pubs else 1.0
    publisher_count = story.get("publisher_count") or len(pubs) or 1

    # Time decay
    time_factor = math.exp(-age_hours / HOT_DECAY_HOURS)

    # Corroboration multiplier
    corrob_factor = 1.0 + 0.5 * (publisher_count - 1)

    # Market movement multiplier
    related_tokens = story.get("related_tokens") or []
    max_move = 0.0
    for tok in related_tokens:
        tok_clean = tok.upper()
        if tok_clean in moves:
            max_move = max(max_move, abs(float(moves[tok_clean])))

    market_factor = 1.0 + min(1.0, max_move / 10.0)

    score = tier_sum * time_factor * corrob_factor * market_factor
    return score


async def get_market_moves(force_refresh: bool = False) -> Dict[str, float]:
    """Fetch 24h ticker price moves from Binance with 5-minute memory cache."""
    global _market_moves_cache, _market_moves_timestamp

    cooling, _, _ = is_cooling_down()
    if cooling:
        return _market_moves_cache

    now_ts = time.time()
    if not force_refresh and _market_moves_cache and (now_ts - _market_moves_timestamp < MARKET_MOVES_CACHE_TTL):
        return _market_moves_cache

    async with _cache_lock:
        if not force_refresh and _market_moves_cache and (now_ts - _market_moves_timestamp < MARKET_MOVES_CACHE_TTL):
            return _market_moves_cache

        url = "https://api.binance.com/api/v3/ticker/24hr"
        try:
            async with create_async_binance_client(timeout=4.0) as client:
                res = await client.get(url)
                if res.status_code == 200:
                    data = res.json()
                    new_cache: Dict[str, float] = {}
                    if isinstance(data, list):
                        for item in data:
                            sym = item.get("symbol", "")
                            if sym.endswith("USDT"):
                                base = sym[:-4]
                                try:
                                    pct = float(item.get("priceChangePercent", 0.0))
                                    new_cache[base] = pct
                                except (ValueError, TypeError):
                                    pass
                    _market_moves_cache = new_cache
                    _market_moves_timestamp = now_ts
                    return _market_moves_cache
        except Exception as exc:
            logger.debug("Binance 24hr ticker fetch failed (falling back to cached/empty): %s", exc)

        return _market_moves_cache
