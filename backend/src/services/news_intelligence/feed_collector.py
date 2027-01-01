"""Multi-source Crypto News & Announcements Collector.

Fetches real-time crypto news, regulatory updates, project announcements,
and on-chain events from reputable public feeds in parallel:
1. Binance Official Announcements (CMS public API)
2. CoinDesk RSS
3. Cointelegraph RSS
4. Decrypt RSS
5. The Block RSS
6. Bitcoin Magazine RSS
7. CryptoSlate RSS
8. Blockworks RSS
9. The Defiant RSS
10. CryptoPotato RSS
"""

from __future__ import annotations

import asyncio
import hashlib
import html
import logging
import re
import time
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any, Dict, List, Optional
import httpx

logger = logging.getLogger(__name__)

# Reputable crypto feeds conforming to P3-T01.1
DEFAULT_FEEDS: List[Dict[str, Any]] = [
    {
        "id": "binance_announcements",
        "name": "Binance Official",
        "tier": "official",
        "type": "api",
        "url": "https://www.binance.com/bapi/composite/v1/public/cms/article/list/query",
    },
    {
        "id": "coindesk",
        "name": "CoinDesk",
        "tier": "top_tier_media",
        "type": "rss",
        "url": "https://www.coindesk.com/arc/outboundfeeds/rss/",
    },
    {
        "id": "cointelegraph",
        "name": "Cointelegraph",
        "tier": "top_tier_media",
        "type": "rss",
        "url": "https://cointelegraph.com/rss",
    },
    {
        "id": "decrypt",
        "name": "Decrypt",
        "tier": "top_tier_media",
        "type": "rss",
        "url": "https://decrypt.co/feed",
    },
    {
        "id": "theblock",
        "name": "The Block",
        "tier": "top_tier_media",
        "type": "rss",
        "url": "https://www.theblock.co/rss.xml",
    },
    {
        "id": "bitcoinmagazine",
        "name": "Bitcoin Magazine",
        "tier": "top_tier_media",
        "type": "rss",
        "url": "https://bitcoinmagazine.com/.rss/full/",
    },
    {
        "id": "cryptoslate",
        "name": "CryptoSlate",
        "tier": "top_tier_media",
        "type": "rss",
        "url": "https://cryptoslate.com/feed/",
    },
    {
        "id": "blockworks",
        "name": "Blockworks",
        "tier": "top_tier_media",
        "type": "rss",
        "url": "https://blockworks.co/feed",
    },
    {
        "id": "thedefiant",
        "name": "The Defiant",
        "tier": "top_tier_media",
        "type": "rss",
        "url": "https://thedefiant.io/api/feed",
    },
    {
        "id": "cryptopotato",
        "name": "CryptoPotato",
        "tier": "secondary_media",
        "type": "rss",
        "url": "https://cryptopotato.com/feed/",
    },
]

# In-memory cache for aggregated news items (TTL 10 mins)
_NEWS_CACHE: Dict[str, Any] = {
    "timestamp": 0.0,
    "items": [],
}
_CACHE_TTL_SECONDS = 600.0


def canonical_article_id(url: str) -> str:
    """Stable 16-hex canonical ID for an article URL.

    normalized_url: lowercase scheme+host, strip 'www.', strip query utm_* / ref / source,
    strip fragment, strip trailing slash.
    Format: 'a-' + sha1(normalized_url)[:16].
    """
    try:
        parsed = urllib.parse.urlparse(url.strip())
        scheme = parsed.scheme.lower()
        netloc = parsed.netloc.lower()
        if netloc.startswith("www."):
            netloc = netloc[4:]

        path = parsed.path
        if path.endswith("/") and len(path) > 1:
            path = path[:-1]

        query = ""
        if parsed.query:
            pairs = urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
            filtered = [
                (k, v)
                for k, v in pairs
                if not k.lower().startswith("utm_") and k.lower() not in ("ref", "source")
            ]
            if filtered:
                query = urllib.parse.urlencode(filtered)

        norm = urllib.parse.urlunparse((scheme, netloc, path, "", query, ""))
    except Exception:
        norm = url.strip().lower()

    digest = hashlib.sha1(norm.encode("utf-8")).hexdigest()[:16]
    return f"a-{digest}"


def clean_description(raw: Optional[str]) -> str:
    """Unescape HTML, strip tags, collapse whitespace, cut to 600 chars (P3-T01.5)."""
    if not raw:
        return ""
    text = html.unescape(raw)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:600]


def _parse_pubdate(date_str: Optional[str]) -> Optional[datetime]:
    if not date_str:
        return None
    try:
        dt = parsedate_to_datetime(date_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        pass
    try:
        return datetime.fromisoformat(date_str.replace("Z", "+00:00"))
    except Exception:
        return None


class NewsFeedCollector:
    """Collects and normalizes live news articles from multiple independent sources."""

    last_feed_status: Dict[str, str] = {}

    def __init__(self):
        self.last_feed_status: Dict[str, str] = {}

    @staticmethod
    async def fetch_rss_feed(feed_cfg: Dict[str, Any], client: httpx.AsyncClient) -> List[Dict[str, Any]]:
        articles: List[Dict[str, Any]] = []
        resp = await client.get(feed_cfg["url"], timeout=8.0)
        if resp.status_code != 200:
            raise ConnectionError(f"Status {resp.status_code}")

        root = ET.fromstring(resp.text)
        channel = root.find("channel")
        items = channel.findall("item") if channel is not None else root.findall(".//item")

        # Max 30 items per RSS (T01.3)
        for item in items[:30]:
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            pub_date_str = item.findtext("pubDate") or item.findtext(
                "dc:date", namespaces={"dc": "http://purl.org/dc/elements/1.1/"}
            )
            desc = (item.findtext("description") or "").strip()

            if not title or not link:
                continue

            dt = _parse_pubdate(pub_date_str) or datetime.now(timezone.utc)
            clean_desc = clean_description(desc)
            art_id = canonical_article_id(link)

            articles.append({
                "id": art_id,
                "title": title,
                "link": link,
                "description": clean_desc,
                "published_at": dt.isoformat(),
                "source_name": feed_cfg["name"],
                "source_id": feed_cfg["id"],
                "tier": feed_cfg["tier"],
            })
        return articles

    @staticmethod
    async def fetch_binance_announcements(feed_cfg: Dict[str, Any], client: httpx.AsyncClient) -> List[Dict[str, Any]]:
        articles: List[Dict[str, Any]] = []
        params = {"type": 1, "pageNo": 1, "pageSize": 20}
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "application/json",
        }
        resp = await client.get(feed_cfg["url"], params=params, headers=headers, timeout=8.0)
        if resp.status_code != 200:
            raise ConnectionError(f"Status {resp.status_code}")

        data = resp.json().get("data", {})
        catalogs = data.get("catalogs", [])
        # Only catalogs 48 (listing) and 161 (delisting), max 8 articles total (T01.3)
        target_catalogs = {48, 161}
        for cat in catalogs:
            cid = cat.get("catalogId")
            if cid in target_catalogs:
                for art in cat.get("articles", []):
                    if len(articles) >= 8:
                        break
                    title = str(art.get("title") or "").strip()
                    code = str(art.get("code") or "")
                    release_date_ms = art.get("releaseDate")
                    dt = datetime.fromtimestamp(release_date_ms / 1000.0, timezone.utc) if release_date_ms else datetime.now(timezone.utc)
                    link = f"https://www.binance.com/en/support/announcement/{code}" if code else "https://www.binance.com/en/support/announcement"

                    if title:
                        art_id = canonical_article_id(link)
                        articles.append({
                            "id": art_id,
                            "title": title,
                            "link": link,
                            "description": title,
                            "published_at": dt.isoformat(),
                            "source_name": "Binance Official",
                            "source_id": "binance_announcements",
                            "tier": "official",
                            "is_exchange_notice": True,
                        })
            if len(articles) >= 8:
                break
        return articles

    @classmethod
    async def get_all_recent_news(cls, force_refresh: bool = False) -> List[Dict[str, Any]]:
        """Fetch all news across feeds in parallel with status reporting."""
        now = time.time()
        if not force_refresh and _NEWS_CACHE["items"] and (now - _NEWS_CACHE["timestamp"] < _CACHE_TTL_SECONDS):
            return list(_NEWS_CACHE["items"])

        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            "Accept": "application/rss+xml, application/xml, text/xml, application/json",
        }

        status: Dict[str, str] = {}
        all_articles: List[Dict[str, Any]] = []

        async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
            async def _fetch_single(feed: Dict[str, Any]):
                fid = feed["id"]
                fname = feed["name"]
                try:
                    if feed["type"] == "api":
                        items = await cls.fetch_binance_announcements(feed, client)
                    else:
                        items = await cls.fetch_rss_feed(feed, client)
                    status[fid] = "ok"
                    return items
                except Exception as exc:
                    code = getattr(getattr(exc, "response", None), "status_code", None) or type(exc).__name__
                    logger.warning("Feed %s (%s) failed: %s", fname, fid, exc)
                    status[fid] = f"error:{code}"
                    return []

            results = await asyncio.gather(*[_fetch_single(feed) for feed in DEFAULT_FEEDS])
            for items in results:
                if items:
                    all_articles.extend(items)

        # Deduplicate by canonical id (T01.6)
        seen_ids = set()
        deduped: List[Dict[str, Any]] = []
        for item in all_articles:
            aid = item.get("id")
            if aid and aid not in seen_ids:
                seen_ids.add(aid)
                deduped.append(item)

        # Sort descending by published_at
        deduped.sort(key=lambda x: x.get("published_at", ""), reverse=True)

        cls.last_feed_status = dict(status)
        feed_collector.last_feed_status = dict(status)

        if deduped:
            _NEWS_CACHE["timestamp"] = now
            _NEWS_CACHE["items"] = deduped
            logger.info("Successfully fetched %d crypto news items across %d feeds.", len(deduped), len(DEFAULT_FEEDS))

        return deduped or list(_NEWS_CACHE["items"])


feed_collector = NewsFeedCollector()
