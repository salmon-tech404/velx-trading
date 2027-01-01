"""On-Chain Intelligence & Macroeconomic Calendar Service (Vector 4 - 100% Free Stack)."""

from __future__ import annotations

import asyncio
import time
import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

_ONCHAIN_CACHE: Dict[str, Dict[str, Any]] = {}
_CACHE_TTL_SECONDS = 60.0


def _get_from_cache(key: str) -> Optional[Dict[str, Any]]:
    cached = _ONCHAIN_CACHE.get(key)
    if cached and (time.time() - cached["timestamp"] < _CACHE_TTL_SECONDS):
        return cached["data"]
    return None


def _set_to_cache(key: str, data: Dict[str, Any]) -> None:
    _ONCHAIN_CACHE[key] = {
        "data": data,
        "timestamp": time.time(),
    }


# Mapping of popular tokens to their respective underlying L1/L2 chains
TOKEN_TO_CHAIN_MAP = {
    "SOL": "Solana",
    "ETH": "Ethereum",
    "BNB": "BSC",
    "SUI": "Sui",
    "NEAR": "Near",
    "APT": "Aptos",
    "AVAX": "Avalanche",
    "ARB": "Arbitrum",
    "OP": "Optimism",
    "TON": "TON",
    "MATIC": "Polygon",
    "POL": "Polygon",
    "FTM": "Fantom",
    "INJ": "Injective",
    "SEI": "Sei",
    "BASE": "Base",
}


def _pct_change(points: List[Dict[str, Any]], days_back: int) -> Optional[float]:
    """Percent change of the last daily TVL point versus the point `days_back` days earlier."""
    if len(points) <= days_back:
        return None
    prev = float(points[-1 - days_back]["tvl"])
    if prev <= 0:
        return None
    return round((float(points[-1]["tvl"]) / prev - 1) * 100, 2)


def _upcoming_macro_events(limit: int = 5) -> Tuple[List[Dict[str, Any]], str]:
    """High-impact macro events for the next 7 days from the synced calendar (never a static list)."""
    from src.services.calendar_service import calendar_service

    now = datetime.now(timezone.utc)
    out = calendar_service.get_events_with_status(
        start_date=now.strftime("%Y-%m-%d"),
        end_date=(now + timedelta(days=7)).strftime("%Y-%m-%d"),
        category="macro",
        impact_level="high",
    )
    upcoming = [e for e in out["events"] if e.get("scheduled_at", "") >= now.isoformat()[:16]]
    events = [
        {
            "event": e.get("name"),
            "name": e.get("name"),
            "name_vi": e.get("name_vi"),
            "country": e.get("country_or_org"),
            "scheduled_at": e.get("scheduled_at"),
            "consensus": e.get("consensus"),
            "previous": e.get("previous_original"),
            "unit": e.get("unit"),
            "scale": e.get("scale"),
            "verification": e.get("verification"),
        }
        for e in upcoming[:limit]
    ]
    return events, out["sync"]["macro"]["status"]


class OnChainMacroService:
    """Fetches DefiLlama on-chain TVL trends and global macroeconomic risk events."""

    LLAMA_CHAINS_URL = "https://api.llama.fi/v2/chains"
    LLAMA_HISTORY_URL = "https://api.llama.fi/v2/historicalChainTvl"

    @classmethod
    async def get_onchain_and_macro(cls, symbol: Optional[str] = None) -> Dict[str, Any]:
        """Fetch DefiLlama TVL changes and Macroeconomic event schedule."""
        clean_sym = symbol.strip().upper().replace("USDT", "") if symbol else None
        target_chain = TOKEN_TO_CHAIN_MAP.get(clean_sym, None) if clean_sym else None

        cache_key = f"onchain:{clean_sym or 'GLOBAL'}"
        cached = _get_from_cache(cache_key)
        if cached:
            return cached

        chain_name = target_chain or "Tổng Toàn Mạng DeFi"
        history_url = f"{cls.LLAMA_HISTORY_URL}/{target_chain}" if target_chain else cls.LLAMA_HISTORY_URL
        chain_tvl_usd: Optional[float] = None
        change_24h: Optional[float] = None
        change_7d: Optional[float] = None
        top_chains_summary: List[Dict[str, Any]] = []
        tvl_ok = False

        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                hist_resp = await client.get(history_url)
                chains_resp = await client.get(cls.LLAMA_CHAINS_URL)
            if hist_resp.status_code == 200:
                points = [p for p in hist_resp.json() if isinstance(p, dict) and p.get("tvl")]
                if points:
                    chain_tvl_usd = float(points[-1]["tvl"])
                    change_24h = _pct_change(points, 1)
                    change_7d = _pct_change(points, 7)
                    tvl_ok = True
            if chains_resp.status_code == 200:
                ranked = sorted(chains_resp.json(), key=lambda c: c.get("tvl", 0) or 0, reverse=True)
                top_chains_summary = [
                    {"chain": c.get("name"), "tvl_billion_usd": round((c.get("tvl") or 0) / 1e9, 2)}
                    for c in ranked[:6]
                    if c.get("name")
                ]
        except Exception as e:
            logger.warning("DefiLlama fetch error: %s", e)

        try:
            macro_events, macro_sync_status = await asyncio.to_thread(_upcoming_macro_events)
        except Exception as e:
            logger.warning("Calendar lookup for macro events failed: %s", e)
            macro_events, macro_sync_status = [], "error"

        if change_24h is None:
            flow_status = None
        elif change_24h >= 0:
            flow_status = "Inflow (Dòng tiền ròng tăng)"
        else:
            flow_status = "Outflow (Dòng tiền ròng rút)"

        tvl_integrity = "HEALTHY" if tvl_ok else "DEGRADED"
        result = {
            "symbol": clean_sym or "GLOBAL",
            "chain_name": chain_name,
            "data_integrity": tvl_integrity,
            "tvl_integrity": tvl_integrity,
            "macro_integrity": macro_sync_status,
            "source": "DefiLlama historicalChainTvl",
            "chain_tvl_usd": round(chain_tvl_usd, 0) if chain_tvl_usd is not None else None,
            "chain_tvl_billion_usd": round(chain_tvl_usd / 1e9, 2) if chain_tvl_usd is not None else None,
            "chain_tvl_change_24h_pct": change_24h,
            "chain_tvl_change_7d_pct": change_7d,
            "onchain_flow_status": flow_status,
            "top_chains_by_tvl": top_chains_summary,
            "macro_events": macro_events,
        }

        _set_to_cache(cache_key, result)
        return result
