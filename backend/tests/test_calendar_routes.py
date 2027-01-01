import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.auth.dependencies import get_current_user
from src.services.calendar_service import CalendarService
from src.api.calendar_routes import router as calendar_router, MacroCalendarEventModel


class MockTVProvider:
    is_configured = True

    def fetch_economic_calendar(self, from_date, to_date, target_countries=None):
        return [
            {
                "id": "tv-1001",
                "name": "Fed Interest Rate Decision",
                "category": "macro",
                "group": "interest_rate_decision",
                "country_or_org": "US",
                "scheduled_at": "2026-10-10T18:00:00Z",
                "impact_level": "high",
                "impact_label": "High Risk Impact",
                "status": "upcoming",
                "data_status": "verified",
                "source_name": "Federal Reserve",
                "last_synced_at": "2026-10-10T08:00:00Z",
                "description": "",
                "why_it_matters": "",
            },
            {
                "id": "tv-1002",
                "name": "US Inflation Rate YoY",
                "category": "macro",
                "group": "inflation",
                "country_or_org": "US",
                "scheduled_at": "2026-10-10T12:30:00Z",
                "impact_level": "high",
                "impact_label": "High Risk Impact",
                "status": "upcoming",
                "data_status": "verified",
                "source_name": "Bureau of Labor Statistics",
                "last_synced_at": "2026-10-10T08:00:00Z",
                "description": "",
                "why_it_matters": "",
            },
            {
                "id": "tv-1003",
                "name": "US Retail Sales",
                "category": "macro",
                "group": "growth",
                "country_or_org": "US",
                "scheduled_at": "2026-10-11T12:30:00Z",
                "impact_level": "medium",
                "impact_label": "Moderate Volatility",
                "status": "upcoming",
                "data_status": "verified",
                "source_name": "Census Bureau",
                "last_synced_at": "2026-10-10T08:00:00Z",
                "description": "",
                "why_it_matters": "",
            },
        ]


class MockCryptoProvider:
    is_configured = True

    def fetch_crypto_calendar(self, from_date, to_date):
        return [
            {
                "id": "binance-2001",
                "name": "Binance Will List HYPE",
                "category": "crypto",
                "group": "token_listing",
                "country_or_org": "Binance",
                "scheduled_at": "2026-10-10T14:00:00Z",
                "impact_level": "high",
                "impact_label": "High Risk Impact",
                "status": "upcoming",
                "data_status": "verified",
                "source_name": "Binance Official Announcements",
                "last_synced_at": "2026-10-10T08:00:00Z",
                "description": "",
                "why_it_matters": "",
            },
            {
                "id": "binance-2002",
                "name": "Binance Delisting USDP",
                "category": "crypto",
                "group": "delisting",
                "country_or_org": "Binance",
                "scheduled_at": "2026-10-11T02:00:00Z",
                "impact_level": "medium",
                "impact_label": "Moderate Volatility",
                "status": "upcoming",
                "data_status": "stale",
                "source_name": "Binance Official Announcements",
                "last_synced_at": "2026-10-10T08:00:00Z",
                "description": "",
                "why_it_matters": "",
            },
        ]


app = FastAPI()
app.include_router(calendar_router)
app.dependency_overrides[get_current_user] = lambda: {
    "id": "test-user-id",
    "email": "trader@test.local",
    "role": "user",
    "is_active": True,
}


class TestMacroCalendarAPI(unittest.TestCase):
    def setUp(self):
        # Isolated service + temporary store: the module-level service writes the real
        # backend/data/calendar_events_store.json that users see, so tests must never touch it.
        self._tmp = tempfile.TemporaryDirectory()
        self.service = CalendarService(
            store_path=Path(self._tmp.name) / "store.json",
            tradingview_provider=MockTVProvider(),
            forexfactory_provider=None,
            binance_crypto_provider=MockCryptoProvider(),
            fred_provider=None,
        )
        self._patch = patch("src.api.calendar_routes.calendar_service", self.service)
        self._patch.start()
        self.client = TestClient(app)

    def tearDown(self):
        self._patch.stop()
        self._tmp.cleanup()

    def test_calendar_service_stub_events(self):
        """Ensure calendar_service returns well-formed events from mock provider."""
        events = self.service.get_events(start_date="2026-10-05", end_date="2026-10-15")
        self.assertGreaterEqual(len(events), 5)
        for e in events:
            model = MacroCalendarEventModel(**e)
            self.assertTrue(model.id)
            self.assertTrue(model.name)
            self.assertIn(model.category, ["macro", "crypto"])
            self.assertIn(model.impact_level, ["high", "medium", "low"])
            self.assertIn(model.status, ["upcoming", "released", "delayed", "cancelled"])
            self.assertIn(model.data_status, ["unreleased", "verified", "sync_error", "stale"])

    def test_api_get_calendar_events(self):
        """Test GET /api/calendar/events endpoint."""
        response = self.client.get("/api/calendar/events?start_date=2026-10-05&end_date=2026-10-15")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("events", data)
        self.assertIn("total", data)
        self.assertIn("sync", data)
        self.assertGreaterEqual(data["total"], 5)

    def test_api_get_calendar_events_filtered(self):
        """Test GET /api/calendar/events with filters."""
        resp_macro = self.client.get("/api/calendar/events?category=macro&start_date=2026-10-05&end_date=2026-10-15")
        self.assertEqual(resp_macro.status_code, 200)
        events_macro = resp_macro.json()["events"]
        for e in events_macro:
            self.assertEqual(e["category"], "macro")

        resp_crypto = self.client.get("/api/calendar/events?category=crypto&start_date=2026-10-05&end_date=2026-10-15")
        self.assertEqual(resp_crypto.status_code, 200)
        events_crypto = resp_crypto.json()["events"]
        for e in events_crypto:
            self.assertEqual(e["category"], "crypto")

        resp_high = self.client.get("/api/calendar/events?impact_level=high&start_date=2026-10-05&end_date=2026-10-15")
        self.assertEqual(resp_high.status_code, 200)
        events_high = resp_high.json()["events"]
        for e in events_high:
            self.assertEqual(e["impact_level"], "high")

    def test_api_get_calendar_events_date_range(self):
        """Test GET /api/calendar/events with start_date and end_date filters."""
        resp = self.client.get("/api/calendar/events?start_date=2026-10-10&end_date=2026-10-10")
        self.assertEqual(resp.status_code, 200)
        events = resp.json()["events"]
        for e in events:
            date_prefix = e["scheduled_at"][:10]
            self.assertEqual(date_prefix, "2026-10-10")

    def test_api_get_calendar_event_detail(self):
        """Test GET /api/calendar/events/{id} detail endpoint."""
        self.client.get("/api/calendar/events?start_date=2026-10-05&end_date=2026-10-15")
        resp = self.client.get("/api/calendar/events/tv-1001")
        self.assertEqual(resp.status_code, 200)
        detail = resp.json()
        self.assertEqual(detail["id"], "tv-1001")
        self.assertEqual(detail["country_or_org"], "US")
        self.assertIn("Federal Reserve", detail["source_name"])

        resp_404 = self.client.get("/api/calendar/events/non-existent-event-id")
        self.assertEqual(resp_404.status_code, 404)


if __name__ == "__main__":
    unittest.main()
