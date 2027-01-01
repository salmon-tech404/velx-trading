"""Unit tests for CalendarService P2-T03 & P2-T04: honest status, no stubs, store caching."""

from datetime import datetime, timezone
import json
from pathlib import Path
import tempfile

from src.services.calendar_service import CalendarService

UTC = timezone.utc


class FailingProvider:
    is_configured = True

    def fetch_economic_calendar(self, *args, **kwargs):
        raise ConnectionError("Simulated network outage")

    def fetch_crypto_calendar(self, *args, **kwargs):
        raise ConnectionError("Simulated crypto outage")


def test_calendar_service_failing_provider_empty_store():
    with tempfile.TemporaryDirectory() as tmp_dir:
        store_path = Path(tmp_dir) / "calendar_store.json"
        svc = CalendarService(
            store_path=store_path,
            tradingview_provider=FailingProvider(),
            binance_crypto_provider=FailingProvider(),
            now_fn=lambda: datetime(2026, 10, 10, 8, 0, 0, tzinfo=UTC),
        )

        res = svc.get_events_with_status("2026-10-05", "2026-10-20")
        assert res["events"] == []
        assert res["sync"]["macro"]["status"] == "error"
        assert res["sync"]["crypto"]["status"] == "error"
        assert "error" in res["sync"]["macro"]["message"].lower()

        # Không có bất kỳ event nào được tự chế hay có chữ FOMC
        events_json = json.dumps(res["events"])
        assert "fomc" not in events_json.lower()
        assert "event-fomc-rate-2026" not in events_json


def test_calendar_service_stale_fallback_from_store():
    with tempfile.TemporaryDirectory() as tmp_dir:
        store_path = Path(tmp_dir) / "calendar_store.json"
        # Pre-seed store with existing data
        preseeded_data = {
            "macro:2026-W41": {
                "synced_at": "2026-10-09T08:00:00+00:00",
                "events": [
                    {
                        "id": "tv-9999",
                        "name": "US PPI MoM",
                        "category": "macro",
                        "group": "inflation",
                        "country_or_org": "US",
                        "scheduled_at": "2026-10-08T12:30:00Z",
                        "impact_level": "medium",
                        "impact_label": "Moderate Volatility",
                        "status": "released",
                        "data_status": "verified",
                        "source_name": "Bureau of Labor Statistics",
                        "last_synced_at": "2026-10-09T08:00:00+00:00",
                        "description": "",
                        "why_it_matters": "",
                    }
                ],
                "sources": {"tradingview": "ok"},
            }
        }
        with open(store_path, "w", encoding="utf-8") as f:
            json.dump(preseeded_data, f)

        # Service configured with failing provider -> should serve stale data
        svc = CalendarService(
            store_path=store_path,
            tradingview_provider=FailingProvider(),
            binance_crypto_provider=FailingProvider(),
            now_fn=lambda: datetime(2026, 10, 10, 8, 0, 0, tzinfo=UTC),
        )

        res = svc.get_events_with_status("2026-10-05", "2026-10-11", category="macro")
        assert len(res["events"]) == 1
        assert res["events"][0]["id"] == "tv-9999"
        assert res["events"][0]["data_status"] == "stale"
        assert res["sync"]["macro"]["status"] == "stale"


def test_calendar_service_caching_and_ttl_refresh():
    from datetime import timedelta

    class CountingProvider:
        def __init__(self):
            self.call_count = 0
            self.should_fail = False

        def fetch_economic_calendar(self, from_date, to_date, countries=None):
            self.call_count += 1
            if self.should_fail:
                raise ConnectionError("Simulated provider failure")
            return [
                {
                    "id": "tv-123",
                    "name": "US Retail Sales",
                    "category": "macro",
                    "group": "growth",
                    "country_or_org": "US",
                    "scheduled_at": "2026-10-08T12:30:00Z",
                    "impact_level": "high",
                    "impact_label": "High Volatility",
                    "status": "scheduled",
                    "data_status": "verified",
                    "source_name": "TradingView",
                }
            ]

    with tempfile.TemporaryDirectory() as tmp_dir:
        store_path = Path(tmp_dir) / "store.json"
        provider = CountingProvider()
        current_time = datetime(2026, 10, 10, 8, 0, 0, tzinfo=UTC)

        def get_current_time():
            return current_time

        svc = CalendarService(
            store_path=store_path,
            tradingview_provider=provider,
            now_fn=get_current_time,
        )

        # First call: calls provider once
        res1 = svc.get_events_with_status("2026-10-05", "2026-10-11", category="macro")
        assert len(res1["events"]) == 1
        assert provider.call_count == 1
        assert store_path.exists()

        # Call again within 10 minutes: provider call count stays 1
        current_time += timedelta(minutes=10)
        res2 = svc.get_events_with_status("2026-10-05", "2026-10-11", category="macro")
        assert len(res2["events"]) == 1
        assert provider.call_count == 1

        # Call after 16 minutes: provider is refreshed
        current_time += timedelta(minutes=6)
        res3 = svc.get_events_with_status("2026-10-05", "2026-10-11", category="macro")
        assert len(res3["events"]) == 1
        assert provider.call_count == 2

        # Provider fails after another 16 minutes -> serves stale data from store
        current_time += timedelta(minutes=16)
        provider.should_fail = True
        res4 = svc.get_events_with_status("2026-10-05", "2026-10-11", category="macro")
        assert len(res4["events"]) == 1
        assert all(e["data_status"] == "stale" for e in res4["events"])
        assert res4["sync"]["macro"]["status"] == "stale"



def test_forexfactory_failure_is_reported_in_sync_message(tmp_path):
    """When only the ForexFactory cross-check fails, macro data is still served and the gap is reported."""
    from datetime import datetime, timezone

    from src.services.calendar_service import CalendarService

    class _TV:
        is_configured = True

        def fetch_economic_calendar(self, from_date, to_date, target_countries=None):
            return []

    class _FF:
        def fetch_this_week(self):
            raise ConnectionError("429 Too Many Requests")

    svc = CalendarService(
        store_path=tmp_path / "store.json",
        tradingview_provider=_TV(),
        forexfactory_provider=_FF(),
        binance_crypto_provider=None,
        fred_provider=None,
        now_fn=lambda: datetime(2026, 10, 10, 8, tzinfo=timezone.utc),
    )
    out = svc.get_events_with_status(start_date="2026-10-05", end_date="2026-10-11", category="macro")
    assert out["sync"]["macro"]["status"] == "ok"
    assert "ForexFactory" in (out["sync"]["macro"]["message"] or "")
