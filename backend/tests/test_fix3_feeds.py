import re
from unittest.mock import patch
import pytest

from src.services.news_intelligence.feed_collector import (
    DEFAULT_FEEDS,
    NewsFeedCollector,
    canonical_article_id,
    clean_description,
)


def test_canonical_article_id_normalization():
    id1 = canonical_article_id("https://www.coindesk.com/a/b/?utm_source=x#top")
    id2 = canonical_article_id("https://coindesk.com/a/b")
    assert id1 == id2
    assert re.fullmatch(r"a-[0-9a-f]{16}", id1)

    id3 = canonical_article_id("https://coindesk.com/a/c")
    assert id1 != id3


def test_clean_description_html():
    raw_html = "<p>Hello &amp; <b>world</b></p>"
    cleaned = clean_description(raw_html)
    assert cleaned == "Hello & world"

    long_text = "abc " * 300
    assert len(clean_description(long_text)) <= 600


def test_default_feeds_catalog():
    ids = {f["id"] for f in DEFAULT_FEEDS}
    for required in ("bitcoinmagazine", "cryptoslate", "blockworks", "thedefiant", "cryptopotato"):
        assert required in ids
    assert "defillama" not in ids


@pytest.mark.asyncio
async def test_mock_feed_failure_isolation():
    """When 1 feed fails, other feeds continue running and last_feed_status records error."""
    mock_rss_articles = [
        {
            "id": "a-1234567890abcdef",
            "title": "Bitcoin Hits Record",
            "link": "https://coindesk.com/btc-record",
            "description": "Details about BTC",
            "published_at": "2026-10-10T12:00:00+00:00",
            "source_name": "CoinDesk",
            "source_id": "coindesk",
            "tier": "top_tier_media",
        }
    ]

    async def mock_fetch_rss(feed_cfg, client):
        if feed_cfg["id"] == "bitcoinmagazine":
            raise ConnectionError("Simulated 503 Service Unavailable")
        return list(mock_rss_articles)

    async def mock_fetch_binance(feed_cfg, client):
        return []

    with patch.object(NewsFeedCollector, "fetch_rss_feed", side_effect=mock_fetch_rss), \
         patch.object(NewsFeedCollector, "fetch_binance_announcements", side_effect=mock_fetch_binance):
        items = await NewsFeedCollector.get_all_recent_news(force_refresh=True)

        # Other feeds must successfully return items
        assert len(items) >= 1
        assert any(item["title"] == "Bitcoin Hits Record" for item in items)

        # last_feed_status must record error for bitcoinmagazine and ok for others
        status = NewsFeedCollector.last_feed_status
        assert "bitcoinmagazine" in status
        assert status["bitcoinmagazine"].startswith("error:")
        assert status["coindesk"] == "ok"
