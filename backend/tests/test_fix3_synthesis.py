"""Tests for P3-T05: News Synthesis with Full-Text Crawling, Formats, and Live Token Data."""

from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import AsyncMock, patch
import pytest

from src.services.news_intelligence.article_crawler import ArticleCrawler
from src.services.news_intelligence.news_synthesizer import (
    ARTICLE_FORMATS,
    NewsSynthesizer,
)
from src.services.news_intelligence.written_registry import WrittenRegistry
from src.api.square_routes import GenerateNewsRequest, generate_news_article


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


def test_trafilatura_extraction_from_html_fixture():
    """Verify trafilatura extracts readable editorial body and strips nav, ads, comments, footer."""
    fixture_path = Path(__file__).parent / "fixtures" / "fix3" / "sample_article.html"
    assert fixture_path.exists(), f"Fixture missing at {fixture_path}"
    html_content = fixture_path.read_text(encoding="utf-8")

    extracted = ArticleCrawler.extract_text_from_html(html_content, max_chars=6000)
    assert extracted, "Extracted text should not be empty"

    # Core article content must be present
    assert "Bitcoin soared past the critical $85,000 resistance level" in extracted
    assert "$42.5 billion in total turnover" in extracted
    assert "Federal Reserve monetary policy guidance" in extracted

    # Navigation, sidebars, comments, and footers should be stripped
    assert "Trending Topics" not in extracted
    assert "CryptoNews Global Inc. All rights reserved" not in extracted
    assert "Sign up for our newsletter" not in extracted
    assert "Reader Comments" not in extracted


def test_article_formats_and_system_prompts_distinct():
    """Verify ARTICLE_FORMATS tuple and ensure all 4 system prompts across formats are distinct."""
    assert tuple(ARTICLE_FORMATS) == ("breaking", "explainer", "data_driven", "what_to_watch")

    # Vietnamese prompts
    prompts_vi = {
        fmt: NewsSynthesizer.build_system_prompt(language="vi", article_format=fmt)
        for fmt in ARTICLE_FORMATS
    }
    assert len(set(prompts_vi.values())) == 4, "Vietnamese system prompts must all be distinct"
    assert "BREAKING" in prompts_vi["breaking"]
    assert "EXPLAINER" in prompts_vi["explainer"]
    assert "DATA-DRIVEN" in prompts_vi["data_driven"]
    assert "WHAT-TO-WATCH" in prompts_vi["what_to_watch"]

    # English prompts
    prompts_en = {
        fmt: NewsSynthesizer.build_system_prompt(language="en", article_format=fmt)
        for fmt in ARTICLE_FORMATS
    }
    assert len(set(prompts_en.values())) == 4, "English system prompts must all be distinct"
    assert "BREAKING" in prompts_en["breaking"]
    assert "EXPLAINER" in prompts_en["explainer"]
    assert "DATA-DRIVEN" in prompts_en["data_driven"]
    assert "WHAT-TO-WATCH" in prompts_en["what_to_watch"]


def test_format_selection_avoids_last_two_used(tmp_path):
    """When the last 2 entries used breaking and explainer, the next chosen format must not be either."""
    reg_path = tmp_path / "test_reg.json"
    reg = WrittenRegistry(path=reg_path)

    # Record 2 entries: breaking then explainer (most recent is explainer, then breaking)
    reg.record(
        story={"id": "s-1", "article_ids": ["a-1"], "title": "First"},
        content="Content 1",
        mode="hot",
        symbol=None,
        article_format="breaking",
    )
    reg.record(
        story={"id": "s-2", "article_ids": ["a-2"], "title": "Second"},
        content="Content 2",
        mode="hot",
        symbol=None,
        article_format="explainer",
    )

    recent_formats = [e.get("article_format") for e in reg.recent(limit=10) if e.get("article_format")]
    excluded = set(recent_formats[:2])
    candidates = [f for f in ARTICLE_FORMATS if f not in excluded]

    assert "breaking" in excluded
    assert "explainer" in excluded
    assert set(candidates) == {"data_driven", "what_to_watch"}


@pytest.mark.asyncio
async def test_token_market_snapshot_injection(tmp_path):
    """mode=token with fake snapshot includes market data block with fake last_price."""
    fake_snapshot = {
        "symbol": "ETHUSDT",
        "timestamp_utc": "2026-10-10T15:30:00Z",
        "last_price": 3456.78,
        "market_data_text": "- 24h Change: +4.2%\n- 24h Volume: $1.8B",
    }


    captured_args = {}

    def mock_synth_gen(**kwargs):
        captured_args.update(kwargs)
        return {
            "success": True,
            "content": "ETH institutional demand surged past resistance. #Ethereum #CryptoNews",
            "provider": "deepseek",
            "model": "deepseek-flash",
            "article_format": kwargs.get("article_format", "data_driven"),
            "word_count": 50,
            "reading_time_minutes": 1,
            "sources": kwargs.get("sources", []),
            "verification_status": "verified",
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

    with patch("src.services.binance_intel_service.BinanceIntelService.build_token_market_snapshot", new=AsyncMock(return_value=fake_snapshot)), \
         patch("src.services.news_intelligence.news_synthesizer.news_synthesizer.generate_news_article", side_effect=mock_synth_gen), \
         patch("src.services.news_intelligence.written_registry.written_registry.recent", return_value=[]), \
         patch("src.services.news_intelligence.written_registry.written_registry.record", return_value={}):

        req = GenerateNewsRequest(
            story_title="Ethereum ETF Volume Accelerates Across Venues",
            story_summary="ETH sees record institutional inflow",
            sources=[{"name": "The Block", "title": "ETH Inflows", "url": "https://theblock.co/eth"}],
            mode="token",
            symbol="ETH",
            api_key="test-key",
        )

        res = await generate_news_article(req)
        assert res["success"] is True
        assert res["article_format"] in ARTICLE_FORMATS

        # Check market data block passed to synthesis
        market_block = captured_args.get("market_data_block", "")
        assert "Dữ liệu thị trường (nguồn Binance, lấy lúc 2026-10-10T15:30:00Z)" in market_block
        assert "3456.78" in market_block
        assert "+4.2%" in market_block


@pytest.mark.asyncio
async def test_token_market_snapshot_failure_graceful_handling():
    """When market snapshot fails, prompt clearly states 'không có dữ liệu thị trường' and sets error status."""
    captured_args = {}

    def mock_synth_gen(**kwargs):
        captured_args.update(kwargs)
        return {
            "success": True,
            "content": "Solana ecosystem activity overview. #Solana #CryptoNews",
            "provider": "deepseek",
            "model": "deepseek-flash",
            "article_format": kwargs.get("article_format", "data_driven"),
            "word_count": 50,
            "reading_time_minutes": 1,
            "sources": kwargs.get("sources", []),
            "verification_status": "verified",
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

    with patch("src.services.binance_intel_service.BinanceIntelService.build_token_market_snapshot", side_effect=Exception("API connection timeout")), \
         patch("src.services.news_intelligence.news_synthesizer.news_synthesizer.generate_news_article", side_effect=mock_synth_gen), \
         patch("src.services.news_intelligence.written_registry.written_registry.recent", return_value=[]), \
         patch("src.services.news_intelligence.written_registry.written_registry.record", return_value={}):

        req = GenerateNewsRequest(
            story_title="Solana Network Transaction Volume Update",
            story_summary="SOL metrics update",
            sources=[{"name": "CoinDesk", "title": "SOL Update", "url": "https://coindesk.com/sol"}],
            mode="token",
            symbol="SOL",
            api_key="test-key",
        )

        res = await generate_news_article(req)
        assert res["success"] is True
        assert res.get("market_snapshot_status") == "error"

        market_block = captured_args.get("market_data_block", "")
        assert "không có dữ liệu thị trường" in market_block


def test_user_prompt_includes_market_data():
    """Verify build_user_prompt integrates market data block."""
    prompt = NewsSynthesizer.build_user_prompt(
        story_title="Bitcoin Spot ETF Milestones",
        story_summary="Record BTC inflow",
        sources=[{"name": "CoinDesk", "title": "BTC Spot Inflow", "url": "https://coindesk.com/btc"}],
        verification_status="verified",
        language="vi",
        article_format="data_driven",
        market_data_block="Dữ liệu thị trường (nguồn Binance, lấy lúc 2026-10-10T12:00:00Z) — chỉ được dùng các số trong khối này: Last Price: 85200.5",
    )
    assert "Dữ liệu thị trường (nguồn Binance, lấy lúc 2026-10-10T12:00:00Z)" in prompt
    assert "Last Price: 85200.5" in prompt
    assert "Định dạng bài viết: data_driven" in prompt
