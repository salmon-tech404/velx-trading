"""Unit tests for TradingView provider fix3 requirements."""

from datetime import datetime, timezone
import json
from pathlib import Path
from unittest.mock import MagicMock, patch

from src.services.calendar_providers.tradingview_provider import (
    TradingViewCalendarProvider,
)

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures" / "fix3"
UTC = timezone.utc


def _load_fixture(filename: str):
    path = FIXTURES_DIR / filename
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def _parse_dt(s: str) -> datetime:
    s = s.replace("Z", "+00:00")
    dt = datetime.fromisoformat(s)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def test_tradingview_fetch_with_chunks_and_filtering():
    fixture_data = _load_fixture("tv_get_US-EU-GB-JP-CN_2026-10-03_2026-11-09.json")["result"]
    calls = []

    def mock_get(url, params=None, headers=None, timeout=None, **kwargs):
        calls.append({"url": url, "params": dict(params or {}), "timeout": timeout})
        p = params or {}
        frm = _parse_dt(p["from"]) if "from" in p else datetime.min.replace(tzinfo=UTC)
        to = _parse_dt(p["to"]) if "to" in p else datetime.max.replace(tzinfo=UTC)
        countries = set(str(p.get("countries", "")).split(",")) - {""}

        res = [
            e for e in fixture_data
            if frm <= _parse_dt(e["date"]) <= to and (not countries or e.get("country") in countries)
        ]
        resp = MagicMock()
        resp.status_code = 200
        resp.json.return_value = {"status": "ok", "result": res}
        return resp

    provider = TradingViewCalendarProvider()
    with patch("requests.get", side_effect=mock_get):
        events = provider.fetch_economic_calendar("2026-10-03", "2026-11-09")

    # 1. 6 chunks for 2026-10-03 to 2026-11-09
    assert len(calls) == 6
    for call in calls:
        assert "countries" in call["params"]
        assert call["timeout"] is not None

    # 2. >= 700 events and no duplicate id
    assert len(events) >= 700
    ids = [e["id"] for e in events]
    assert len(ids) == len(set(ids))

    # 3. FOMC Minutes at 2026-10-07T18:00:00.000Z and Fed Interest Rate Decision at 2026-10-28T18:00:00.000Z
    fomc_minutes = [
        e for e in events
        if e["name"] == "FOMC Minutes" and _parse_dt(e["scheduled_at"]) == _parse_dt("2026-10-07T18:00:00.000Z")
    ]
    assert len(fomc_minutes) == 1

    fed_decision = [
        e for e in events
        if e["name"] == "Fed Interest Rate Decision" and _parse_dt(e["scheduled_at"]) == _parse_dt("2026-10-28T18:00:00.000Z")
    ]
    assert len(fed_decision) == 1

    # 4. Existing Home Sales has scale == 'M'
    home_sales = [e for e in events if e["name"] == "Existing Home Sales"]
    assert len(home_sales) >= 1
    assert home_sales[0].get("scale") == "M"


def test_tradingview_error_fixture_does_not_crash():
    bug_fixture = _load_fixture("tv_post_bug_response_2026-10-10.json")

    def mock_get(url, params=None, headers=None, timeout=None, **kwargs):
        resp = MagicMock()
        resp.status_code = 200
        resp.json.return_value = bug_fixture
        return resp

    provider = TradingViewCalendarProvider()
    with patch("requests.get", side_effect=mock_get):
        events = provider.fetch_economic_calendar("2026-10-10", "2026-10-10")
        assert isinstance(events, list)

        # Also when target_countries includes those countries
        events_with_countries = provider.fetch_economic_calendar(
            "2026-10-10", "2026-10-10", target_countries=["CU", "EG", "FJ"]
        )
        assert isinstance(events_with_countries, list)
        assert len(events_with_countries) > 0
