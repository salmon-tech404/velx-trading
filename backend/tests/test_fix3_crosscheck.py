"""Unit tests for P2-T05: multi-source cross-check, FOMC official anchors, deduplication."""

from datetime import datetime, timezone
import json
from pathlib import Path
import tempfile
from unittest.mock import patch, MagicMock

from src.services.calendar_service import CalendarService, _parse_dt
from src.services.calendar_providers.official_anchors import (
    fomc_decision_datetimes,
    FOMC_MEETINGS,
)
from src.services.calendar_providers.tradingview_provider import TradingViewCalendarProvider
from src.services.calendar_providers.forexfactory_provider import ForexFactoryCalendarProvider

UTC = timezone.utc
FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures" / "fix3"


def test_fomc_decision_datetimes():
    """Verify FOMC official decisions for Q4 2026 match FOMC calendars."""
    dts = fomc_decision_datetimes("2026-10-01", "2026-12-31")
    expected = [
        datetime(2026, 10, 28, 18, 0, tzinfo=UTC),
        datetime(2026, 12, 9, 19, 0, tzinfo=UTC),
    ]
    assert dts == expected
    assert 2026 in FOMC_MEETINGS
    assert 2027 in FOMC_MEETINGS


def test_cross_check_ism_services_pmi():
    """ISM Services PMI matches ForexFactory and gets cross_checked verification."""
    tv_fixture = json.loads((FIXTURES_DIR / "tv_get_US-EU-GB-JP-CN_2026-10-03_2026-11-09.json").read_text(encoding="utf-8"))
    ff_fixture = json.loads((FIXTURES_DIR / "forexfactory_thisweek_2026-10-10.json").read_text(encoding="utf-8"))

    def fake_get(url, *args, **kwargs):
        mock_resp = MagicMock(status_code=200, ok=True)
        if "tradingview" in url:
            mock_resp.json.return_value = tv_fixture
        elif "faireconomy" in url:
            mock_resp.json.return_value = ff_fixture
        else:
            mock_resp.json.return_value = {}
        return mock_resp

    with patch("requests.get", side_effect=fake_get):
        with tempfile.TemporaryDirectory() as tmp_dir:
            store_path = Path(tmp_dir) / "store.json"
            svc = CalendarService(
                store_path=store_path,
                tradingview_provider=TradingViewCalendarProvider(),
                forexfactory_provider=ForexFactoryCalendarProvider(),
                binance_crypto_provider=MagicMock(fetch_crypto_calendar=lambda **kw: []),
                fred_provider=None,
                now_fn=lambda: datetime(2026, 10, 7, 8, tzinfo=UTC),
            )

            res = svc.get_events_with_status("2026-10-04", "2026-10-10", category="macro")
            ism = [e for e in res["events"] if e.get("name") == "ISM Services PMI" and e.get("country_or_org") == "US"]
            assert len(ism) == 1
            assert ism[0]["verification"] == "cross_checked"
            assert "forexfactory" in ism[0]["sources_matched"]
            assert "tradingview" in ism[0]["sources_matched"]


def test_fomc_official_anchor_injection_when_missing():
    """When TV data lacks FOMC rate decision, official anchor is injected without mock numbers."""
    tv_fixture = json.loads((FIXTURES_DIR / "tv_get_US-EU-GB-JP-CN_2026-10-03_2026-11-09.json").read_text(encoding="utf-8"))
    filtered_res = [e for e in tv_fixture["result"] if e.get("title") != "Fed Interest Rate Decision"]
    tv_fixture_filtered = {"status": "ok", "result": filtered_res}

    def fake_get(url, *args, **kwargs):
        mock_resp = MagicMock(status_code=200, ok=True)
        if "tradingview" in url:
            mock_resp.json.return_value = tv_fixture_filtered
        else:
            mock_resp.json.return_value = []
        return mock_resp

    with patch("requests.get", side_effect=fake_get):
        with tempfile.TemporaryDirectory() as tmp_dir:
            store_path = Path(tmp_dir) / "store.json"
            svc = CalendarService(
                store_path=store_path,
                tradingview_provider=TradingViewCalendarProvider(),
                forexfactory_provider=MagicMock(fetch_this_week=lambda: []),
                binance_crypto_provider=MagicMock(fetch_crypto_calendar=lambda **kw: []),
                fred_provider=None,
                now_fn=lambda: datetime(2026, 10, 25, 8, tzinfo=UTC),
            )

            res = svc.get_events_with_status("2026-10-26", "2026-11-01", category="macro")
            fed_events = [e for e in res["events"] if e.get("canonical_key") == "US.FED_RATE_DECISION"]
            assert len(fed_events) == 1
            fed = fed_events[0]
            assert fed["verification"] == "official"
            assert fed["scheduled_at"] == "2026-10-28T18:00:00Z"
            assert fed["consensus"] is None
            assert fed["actual"] is None
            assert fed["previous"] is None
            assert "fed_official" in fed["sources_matched"]


def test_no_duplicate_events_by_dedupe_key():
    """Verify that no two events share the same deduplication key."""
    tv_fixture = json.loads((FIXTURES_DIR / "tv_get_US-EU-GB-JP-CN_2026-10-03_2026-11-09.json").read_text(encoding="utf-8"))
    ff_fixture = json.loads((FIXTURES_DIR / "forexfactory_thisweek_2026-10-10.json").read_text(encoding="utf-8"))

    def fake_get(url, *args, **kwargs):
        mock_resp = MagicMock(status_code=200, ok=True)
        if "tradingview" in url:
            mock_resp.json.return_value = tv_fixture
        elif "faireconomy" in url:
            mock_resp.json.return_value = ff_fixture
        else:
            mock_resp.json.return_value = []
        return mock_resp

    with patch("requests.get", side_effect=fake_get):
        with tempfile.TemporaryDirectory() as tmp_dir:
            store_path = Path(tmp_dir) / "store.json"
            svc = CalendarService(
                store_path=store_path,
                tradingview_provider=TradingViewCalendarProvider(),
                forexfactory_provider=ForexFactoryCalendarProvider(),
                binance_crypto_provider=MagicMock(fetch_crypto_calendar=lambda **kw: []),
                fred_provider=None,
                now_fn=lambda: datetime(2026, 10, 7, 8, tzinfo=UTC),
            )

            res = svc.get_events_with_status("2026-10-04", "2026-10-10", category="macro")
            keys = set()
            for e in res["events"]:
                k = (
                    e.get("country_or_org"),
                    e.get("canonical_key") or e.get("name", "").lower(),
                    _parse_dt(e["scheduled_at"]).replace(minute=0, second=0, microsecond=0),
                )
                assert k not in keys, f"Duplicate dedupe key found: {k}"
                keys.add(k)
