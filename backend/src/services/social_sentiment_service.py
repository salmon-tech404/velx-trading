"""Social & Community Sentiment Intelligence Service (Vector 3 - 100% Free Stack)."""

from __future__ import annotations

import time
import logging
import httpx
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

_SENTIMENT_CACHE: Dict[str, Dict[str, Any]] = {}
_CACHE_TTL_SECONDS = 45.0


def _get_from_cache(key: str) -> Optional[Dict[str, Any]]:
    cached = _SENTIMENT_CACHE.get(key)
    if cached and (time.time() - cached["timestamp"] < _CACHE_TTL_SECONDS):
        return cached["data"]
    return None


def _set_to_cache(key: str, data: Dict[str, Any]) -> None:
    _SENTIMENT_CACHE[key] = {
        "data": data,
        "timestamp": time.time(),
    }


class SocialSentimentService:
    """Fetches Binance official announcements, news sentiment, and trending tokens."""

    BINANCE_NEWS_API = "https://www.binance.com/bapi/composite/v1/public/cms/article/list/query"
    COINGECKO_TRENDING_API = "https://api.coingecko.com/api/v3/search/trending"

    @classmethod
    async def get_social_sentiment(cls, symbol: Optional[str] = None) -> Dict[str, Any]:
        """Aggregate Binance official market news sentiment and social dominance signals."""
        clean_sym = symbol.strip().upper().replace("USDT", "") if symbol else None
        cache_key = f"sentiment:{clean_sym or 'ALL'}"
        cached = _get_from_cache(cache_key)
        if cached:
            return cached

        bullish_count = 0
        bearish_count = 0
        total_posts = 0
        top_topics: List[str] = []
        recent_headlines: List[str] = []

        try:
            params = {
                "type": 1,
                "pageNo": 1,
                "pageSize": 15,
            }
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept": "application/json",
            }
            async with httpx.AsyncClient(timeout=4.0) as client:
                resp = await client.get(cls.BINANCE_NEWS_API, params=params, headers=headers)
                if resp.status_code == 200:
                    res_json = resp.json()
                    catalogs = res_json.get("data", {}).get("catalogs", [])
                    all_articles: List[Dict[str, Any]] = []
                    for cat in catalogs:
                        all_articles.extend(cat.get("articles", []))

                    if all_articles:
                        bullish_count = 0
                        bearish_count = 0
                        total_posts = 0

                        bull_keywords = ["launch", "add", "listing", "reward", "airdrop", "futures", "gain", "up", "earn"]
                        bear_keywords = ["delist", "removal", "adjust", "discontinue", "warning", "maintenance", "down"]

                        for art in all_articles:
                            title = str(art.get("title", "")).lower()
                            if clean_sym and clean_sym.lower() not in title:
                                continue

                            total_posts += 1
                            if art.get("title"):
                                recent_headlines.append(art.get("title"))

                            is_bull = any(k in title for k in bull_keywords)
                            is_bear = any(k in title for k in bear_keywords)

                            if is_bull and not is_bear:
                                bullish_count += 1
                            elif is_bear and not is_bull:
                                bearish_count += 1
        except Exception as e:
            logger.warning("Binance announcements fetch error: %s", e)

        classified = bullish_count + bearish_count
        if classified == 0:
            # No classifiable announcements: report the gap instead of inventing a stance.
            result = {
                "symbol": clean_sym or "MARKET",
                "source": "Binance Official Announcements (keyword tone)",
                "method": "keyword_tone_on_announcement_titles",
                "data_integrity": "DEGRADED",
                "source_mode": "NO_DATA",
                "bullish_pct": None,
                "bearish_pct": None,
                "fomo_status": None,
                "sentiment_tag": None,
                "total_sampled_posts": total_posts,
                "top_hashtags": [],
                "recent_headlines": [],
            }
            _set_to_cache(cache_key, result)
            return result

        bullish_pct = round((bullish_count / classified) * 100, 1)
        bearish_pct = round(100.0 - bullish_pct, 1)

        if bullish_pct >= 75.0:
            fomo_status = "High FOMO (Cảnh báo hưng phấn quá mức)"
            sentiment_tag = "Extreme Greed Sentiment"
        elif bullish_pct >= 55.0:
            fomo_status = "Moderate Bullish (Tâm lý lạc quan vừa phải)"
            sentiment_tag = "Bullish Sentiment"
        elif bullish_pct <= 35.0:
            fomo_status = "Extreme Fear / Panic (Hoảng loạn bán tháo)"
            sentiment_tag = "Bearish Panic"
        else:
            fomo_status = "Balanced (Tâm lý phân hóa giằng co)"
            sentiment_tag = "Neutral"

        result = {
            "symbol": clean_sym or "MARKET",
            "source": "Binance Official Announcements (keyword tone)",
            "method": "keyword_tone_on_announcement_titles",
            "data_integrity": "HEALTHY",
            "source_mode": "REALTIME_CMS",
            "bullish_pct": bullish_pct,
            "bearish_pct": bearish_pct,
            "fomo_status": fomo_status,
            "sentiment_tag": sentiment_tag,
            "total_sampled_posts": total_posts,
            "top_hashtags": top_topics[:4],
            "recent_headlines": recent_headlines[:3],
        }

        _set_to_cache(cache_key, result)
        return result
