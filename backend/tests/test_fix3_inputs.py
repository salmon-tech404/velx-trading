"""P1-T01: market inputs must report missing data instead of inventing defaults."""

import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import httpx

from src.services import onchain_macro_service as om
from src.services import social_sentiment_service as ss


def _offline():
    return AsyncMock(side_effect=httpx.ConnectError("offline"))


def _calendar_stub(events):
    stub = MagicMock()
    stub.get_events_with_status.return_value = {"events": events, "sync": {"macro": {"status": "ok"}}}
    return stub


def test_onchain_offline_returns_none_not_constants():
    om._ONCHAIN_CACHE.clear()
    with patch("httpx.AsyncClient.get", _offline()), \
         patch("src.services.calendar_service.calendar_service", _calendar_stub([])):
        out = asyncio.run(om.OnChainMacroService.get_onchain_and_macro("ETHUSDT"))
    assert out["chain_tvl_change_24h_pct"] is None
    assert out["chain_tvl_change_7d_pct"] is None
    assert out["chain_tvl_billion_usd"] is None
    assert out["onchain_flow_status"] is None
    assert out["top_chains_by_tvl"] == []
    assert out["data_integrity"] == "DEGRADED"


def test_tvl_change_uses_real_history_points():
    points = [{"date": 1, "tvl": 100.0}, {"date": 2, "tvl": 100.0}, {"date": 3, "tvl": 102.0}]
    assert om._pct_change(points, 1) == 2.0
    assert om._pct_change(points, 2) == 2.0
    assert om._pct_change(points, 3) is None


def test_macro_events_come_from_calendar_service():
    event = {
        "name": "Inflation Rate YoY", "name_vi": "Lạm phát CPI Mỹ (so với cùng kỳ)", "country_or_org": "US",
        "scheduled_at": "2999-01-01T12:30:00Z", "consensus": 3.6, "previous_original": 3.4,
        "unit": "%", "scale": None, "verification": "single_source",
    }
    with patch("src.services.calendar_service.calendar_service", _calendar_stub([event])):
        events, status = om._upcoming_macro_events()
    assert status == "ok"
    assert events[0]["name"] == "Inflation Rate YoY"
    assert events[0]["previous"] == 3.4


def test_sentiment_without_announcements_has_no_invented_stance():
    ss._SENTIMENT_CACHE.clear()
    with patch("httpx.AsyncClient.get", _offline()):
        out = asyncio.run(ss.SocialSentimentService.get_social_sentiment("ETHUSDT"))
    assert out["bullish_pct"] is None
    assert out["fomo_status"] is None
    assert out["top_hashtags"] == []
    assert out["data_integrity"] == "DEGRADED"
    assert "Announcements" in out["source"]
