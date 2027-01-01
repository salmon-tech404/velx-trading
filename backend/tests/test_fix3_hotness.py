"""Test suite for Square News hotness scoring and 3 topic modes (P3-T04)."""

from __future__ import annotations

import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from src.api.square_routes import router
from src.services.news_intelligence.hotness import hot_score

app = FastAPI()
app.include_router(router)

UTC = timezone.utc
FIXTURE_DIR = Path(__file__).resolve().parent / "fixtures" / "fix3"


@pytest.fixture(autouse=True)
def _isolated_news_state(tmp_path, monkeypatch):
    """Route tests must not write the real registry / embedding cache or call the embedding API."""
    from unittest.mock import AsyncMock

    from src.services import embedding_service as es_module
    from src.services.news_intelligence import embedding_cache as ec_module
    from src.services.news_intelligence import written_registry as wr_module

    registry = wr_module.WrittenRegistry(tmp_path / "news_written_registry.json")
    monkeypatch.setattr(wr_module, "written_registry", registry)
    monkeypatch.setattr(ec_module, "news_embedding_cache", ec_module.NewsEmbeddingCache(tmp_path / "news_embedding_cache.json"))
    monkeypatch.setattr(es_module.embedding_service, "embed_texts", AsyncMock(side_effect=RuntimeError("embedding disabled in tests")))
    return registry


@pytest.fixture(scope="module")
def raw_articles() -> list:
    p = FIXTURE_DIR / "news_raw_snapshot_2026-10-10.json"
    return json.loads(p.read_text(encoding="utf-8"))


def test_hot_score_recency_and_publisher_count():
    """Newer stories rank higher than older ones, and multi-publisher corroborated stories rank higher."""
    now = datetime(2026, 10, 10, 12, tzinfo=UTC)

    def make_story(age_h: float, pubs: int = 1, tokens: list = None):
        pub_iso = (now - timedelta(hours=age_h)).isoformat()
        return {
            "published_at": pub_iso,
            "publisher_count": pubs,
            "related_tokens": tokens or [],
            "sources": [{"name": f"Publisher_{i}", "tier": "top_tier_media", "published_at": pub_iso} for i in range(pubs)],
        }

    # Recency: 1h old > 10h old
    score_1h = hot_score(make_story(1.0), now=now)
    score_10h = hot_score(make_story(10.0), now=now)
    assert score_1h > score_10h

    # Corroboration: 3 publishers > 1 publisher at same age
    score_3p = hot_score(make_story(2.0, pubs=3), now=now)
    score_1p = hot_score(make_story(2.0, pubs=1), now=now)
    assert score_3p > score_1p


def test_hot_score_market_movement_multiplier():
    """A 10% market move doubles the hot score."""
    now = datetime(2026, 10, 10, 12, tzinfo=UTC)
    pub_iso = (now - timedelta(hours=2.0)).isoformat()
    story = {
        "published_at": pub_iso,
        "publisher_count": 1,
        "related_tokens": ["ETH"],
        "sources": [{"name": "P1", "tier": "top_tier_media", "published_at": pub_iso}],
    }

    score_with_move = hot_score(story, now=now, market_moves={"ETH": 10.0})
    score_no_move = hot_score(story, now=now, market_moves={})

    ratio = score_with_move / score_no_move
    assert abs(ratio - 2.0) < 0.05


@pytest.mark.asyncio
async def test_mode_token_requires_symbol():
    """mode=token without symbol parameter must return 400."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        resp = await ac.get("/api/square/news/topics?mode=token")
        assert resp.status_code == 400
        assert "symbol is required" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_mode_token_filtering_and_empty_handling(raw_articles):
    """mode=token only returns stories containing that token; empty token returns empty_reason."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        with mock.patch("src.services.news_intelligence.feed_collector.feed_collector.get_all_recent_news", return_value=raw_articles):
            # Token with known news on fixture (ETH)
            resp = await ac.get("/api/square/news/topics?mode=token&symbol=ETH")
            assert resp.status_code == 200
            data = resp.json()
            assert data["mode"] == "token"
            assert data["count"] > 0
            for topic in data["topics"]:
                tokens = [t.upper() for t in topic.get("related_tokens", [])]
                assert "ETH" in tokens

            # Token with no news on fixture (e.g. UNKNOWNCOIN)
            resp_empty = await ac.get("/api/square/news/topics?mode=token&symbol=NONEXISTENTCOIN")
            assert resp_empty.status_code == 200
            empty_data = resp_empty.json()
            assert empty_data["count"] == 0
            assert empty_data["topics"] == []
            assert empty_data.get("empty_reason") == "no_recent_news_for_symbol"


@pytest.mark.asyncio
async def test_already_written_story_filtering(raw_articles, _isolated_news_state):
    """A story recorded in written_registry disappears from hot mode, and reappears when include_written=true."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        with mock.patch("src.services.news_intelligence.feed_collector.feed_collector.get_all_recent_news", return_value=raw_articles):
            # Step 1: get baseline hot topics
            resp1 = await ac.get("/api/square/news/topics?mode=hot")
            assert resp1.status_code == 200
            topics1 = resp1.json()["topics"]
            first_story = topics1[0]
            first_sid = first_story["id"]

            # Step 2: Record this first story in written_registry
            _isolated_news_state.record(
                story=first_story,
                content="Mock synthesized post content for story",
                mode="hot",
                symbol=None,
                article_format="breaking",
            )

            # Step 3: Fetch hot topics again without include_written -> first story must disappear
            resp2 = await ac.get("/api/square/news/topics?mode=hot")
            assert resp2.status_code == 200
            topics2 = resp2.json()["topics"]
            topic_ids2 = [t["id"] for t in topics2]
            assert first_sid not in topic_ids2

            # Step 4: Fetch with include_written=true -> first story appears with already_written=True
            resp3 = await ac.get("/api/square/news/topics?mode=hot&include_written=true")
            assert resp3.status_code == 200
            topics3 = resp3.json()["topics"]
            found = next((t for t in topics3 if t["id"] == first_sid), None)
            assert found is not None
            assert found.get("already_written") is True
            assert found.get("written_at") is not None


@pytest.mark.asyncio
async def test_topics_response_latency(raw_articles):
    """When embedding cache is warm, response time of /news/topics must be under 3.0 seconds."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        with mock.patch("src.services.news_intelligence.feed_collector.feed_collector.get_all_recent_news", return_value=raw_articles):
            start = time.perf_counter()
            resp = await ac.get("/api/square/news/topics?mode=hot")
            duration = time.perf_counter() - start
            assert resp.status_code == 200
            assert duration <= 3.0, f"Processing time {duration:.3f}s exceeded 3.0s limit"
