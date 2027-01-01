"""Unit tests for Finnhub Economic Calendar Provider and Service Caching/Fallback."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
import requests

from src.services.calendar_providers.finnhub_provider import (
    FinnhubCalendarProvider,
    FinnhubProviderError,
)
from src.services.calendar_providers.tradingview_provider import TradingViewCalendarProvider
from src.services.calendar_service import CalendarService
from src.api.calendar_routes import MacroCalendarEventModel


class TestFinnhubCalendarProvider(unittest.TestCase):
    def test_provider_not_configured(self):
        """Provider without key should report is_configured=False and raise on fetch."""
        provider = FinnhubCalendarProvider(api_key="")
        self.assertFalse(provider.is_configured)
        with self.assertRaises(FinnhubProviderError):
            provider.fetch_economic_calendar("2026-09-01", "2026-09-30")

    def test_provider_normalization(self):
        """Test normalization of Finnhub raw JSON into MacroCalendarEventModel schema."""
        provider = FinnhubCalendarProvider(api_key="test-finnhub-token")
        self.assertTrue(provider.is_configured)

        mock_payload = {
            "economicCalendar": [
                {
                    "actual": 3.2,
                    "prev": 3.0,
                    "country": "US",
                    "currency": "USD",
                    "event": "Core CPI YoY",
                    "impact": "high",
                    "time": "2026-09-20 12:30:00",
                    "estimate": 3.1,
                    "unit": "%",
                },
                {
                    "actual": None,
                    "prev": 4.1,
                    "country": "US",
                    "currency": "USD",
                    "event": "FOMC Interest Rate Decision",
                    "impact": "high",
                    "time": "2026-09-25 18:00:00",
                    "estimate": 4.5,
                    "unit": "%",
                },
                {
                    "actual": None,
                    "prev": 180.0,
                    "country": "US",
                    "currency": "USD",
                    "event": "Nonfarm Payrolls",
                    "impact": "med",
                    "time": "2026-10-02 12:30:00",
                    "estimate": 175.0,
                    "unit": "k",
                }
            ]
        }

        with patch("requests.get") as mock_get:
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.json.return_value = mock_payload
            mock_get.return_value = mock_resp

            events = provider.fetch_economic_calendar("2026-09-01", "2026-10-10")

            self.assertEqual(len(events), 3)

            # Validate each event conforms to MacroCalendarEventModel
            for e in events:
                model = MacroCalendarEventModel(**e)
                self.assertTrue(model.id.startswith("finnhub-"))
                self.assertEqual(model.category, "macro")

            # Validate CPI event
            cpi_ev = events[0]
            self.assertEqual(cpi_ev["group"], "inflation")
            self.assertEqual(cpi_ev["impact_level"], "high")
            self.assertEqual(cpi_ev["status"], "released")
            self.assertEqual(cpi_ev["data_status"], "verified")
            self.assertEqual(cpi_ev["actual"], 3.2)
            self.assertEqual(cpi_ev["previous_original"], 3.0)
            self.assertEqual(cpi_ev["consensus"], 3.1)
            self.assertIn("SPY", cpi_ev["related_assets"])

            # Validate FOMC event
            fomc_ev = events[1]
            self.assertEqual(fomc_ev["group"], "interest_rate")
            self.assertEqual(fomc_ev["status"], "upcoming")
            self.assertEqual(fomc_ev["data_status"], "unreleased")

            # Validate Nonfarm event
            nfp_ev = events[2]
            self.assertEqual(nfp_ev["group"], "employment")
            self.assertEqual(nfp_ev["impact_level"], "medium")

    def test_provider_network_error(self):
        """Network timeouts should raise FinnhubProviderError."""
        provider = FinnhubCalendarProvider(api_key="test-token")
        with patch("requests.get", side_effect=requests.RequestException("Connection timed out")):
            with self.assertRaises(FinnhubProviderError):
                provider.fetch_economic_calendar("2026-09-01", "2026-09-10")

    def test_provider_rate_limit_429(self):
        """HTTP 429 should raise FinnhubProviderError with rate limit message."""
        provider = FinnhubCalendarProvider(api_key="test-token")
        with patch("requests.get") as mock_get:
            mock_resp = MagicMock()
            mock_resp.status_code = 429
            mock_get.return_value = mock_resp
            with self.assertRaises(FinnhubProviderError) as ctx:
                provider.fetch_economic_calendar("2026-09-01", "2026-09-10")
            self.assertIn("rate limit", str(ctx.exception).lower())


class TestCalendarServiceIntegration(unittest.TestCase):
    def setUp(self):
        # Temporary store so the test never writes the real calendar store.
        self._tmp = tempfile.TemporaryDirectory()
        self.service = CalendarService(store_path=Path(self._tmp.name) / "store.json", fred_provider=None)

    def tearDown(self):
        self._tmp.cleanup()

    def test_service_caching(self):
        """Verify that repeated queries hit the in-memory cache within TTL."""
        mock_provider = MagicMock(spec=TradingViewCalendarProvider)
        mock_provider.is_configured = True
        mock_provider.fetch_economic_calendar.return_value = [
            {
                "id": "tv-us-test-caching",
                "name": "Live GDP Test",
                "category": "macro",
                "group": "growth",
                "country_or_org": "US",
                "scheduled_at": "2026-09-25T12:30:00Z",
                "impact_level": "high",
                "impact_label": "High impact",
                "status": "upcoming",
                "data_status": "unreleased",
                "period": None,
                "unit": "%",
                "previous_original": 2.5,
                "previous_revised": None,
                "consensus": 2.6,
                "actual": None,
                "related_assets": ["USD", "SPY"],
                "source_name": "TradingView",
                "source_url": "https://www.tradingview.com",
                "last_synced_at": "2026-09-17T00:00:00Z",
                "description": "Test GDP",
                "why_it_matters": "GDP matters",
            }
        ]

        self.service.set_tradingview_provider(mock_provider)

        # First call: triggers fetch for week
        events1 = self.service.get_events(start_date="2026-09-21", end_date="2026-09-27", category="macro")
        self.assertEqual(len(events1), 1)
        self.assertEqual(mock_provider.fetch_economic_calendar.call_count, 1)

        # Second call with same dates: should hit cache, NOT call fetch again
        events2 = self.service.get_events(start_date="2026-09-21", end_date="2026-09-27", category="macro")
        self.assertEqual(len(events2), 1)
        self.assertEqual(mock_provider.fetch_economic_calendar.call_count, 1)

    def test_service_fallback_on_provider_error(self):
        """When provider fails, service falls back gracefully."""
        mock_provider = MagicMock(spec=TradingViewCalendarProvider)
        mock_provider.is_configured = True
        mock_provider.fetch_economic_calendar.side_effect = Exception("Simulated error")

        self.service.set_tradingview_provider(mock_provider)

        # Call get_events - should NOT raise exception, returns list
        events = self.service.get_events(start_date="2026-09-01", end_date="2026-10-30")
        self.assertIsInstance(events, list)


if __name__ == "__main__":
    unittest.main()
