"""Unit tests for TradingView Economic Calendar Provider."""

import unittest
from unittest.mock import patch, MagicMock
import requests

from src.services.calendar_providers.tradingview_provider import (
    TradingViewCalendarProvider,
    TradingViewProviderError,
)
from src.api.calendar_routes import MacroCalendarEventModel


class TestTradingViewCalendarProvider(unittest.TestCase):
    def setUp(self):
        self.provider = TradingViewCalendarProvider()

    def test_provider_is_configured(self):
        """TradingView provider does not require API key and is always configured."""
        self.assertTrue(self.provider.is_configured)

    def test_provider_normalization(self):
        """Verify normalization of TradingView API response into MacroCalendarEventModel."""
        mock_payload = {
            "result": [
                {
                    "id": "421325",
                    "title": "Fed Interest Rate Decision",
                    "country": "US",
                    "indicator": "Interest Rate",
                    "comment": "The Federal Reserve determines the target rate.",
                    "date": "2026-09-25T18:00:00.000Z",
                    "actual": None,
                    "forecast": 5.0,
                    "previous": 5.25,
                    "currency": "USD",
                    "unit": "%",
                    "importance": 1,
                    "source": "Federal Reserve",
                    "source_url": "https://www.federalreserve.gov",
                },
                {
                    "id": "421326",
                    "title": "Consumer Price Index (CPI)",
                    "country": "US",
                    "indicator": "Inflation Rate",
                    "comment": "Inflation indicator.",
                    "date": "2026-09-26T12:30:00.000Z",
                    "actual": 2.9,
                    "forecast": 2.8,
                    "previous": 3.0,
                    "currency": "USD",
                    "unit": "%",
                    "importance": 1,
                    "source": "Bureau of Labor Statistics",
                    "source_url": "https://www.bls.gov",
                },
            ]
        }

        with patch("requests.get") as mock_get:
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.json.return_value = mock_payload
            mock_get.return_value = mock_resp

            events = self.provider.fetch_economic_calendar("2026-09-20", "2026-09-30")
            self.assertEqual(len(events), 2)

            for ev in events:
                model = MacroCalendarEventModel(**ev)
                self.assertTrue(model.id.startswith("tv-"))
                self.assertEqual(model.category, "macro")

            self.assertIsNotNone(events[0]["name_vi"])
            self.assertIsNone(events[1]["name_vi"])

            rate_ev = events[0]
            self.assertEqual(rate_ev["name"], "Fed Interest Rate Decision")
            self.assertEqual(rate_ev["group"], "interest_rate_decision")
            self.assertEqual(rate_ev["impact_level"], "high")
            self.assertEqual(rate_ev["consensus"], 5.0)
            self.assertEqual(rate_ev["previous_original"], 5.25)
            self.assertIn("BTC", rate_ev["related_assets"])

    def test_provider_network_error(self):
        """Should raise TradingViewProviderError on network failure."""
        with patch("requests.get", side_effect=requests.RequestException("Network down")):
            with self.assertRaises(TradingViewProviderError):
                self.provider.fetch_economic_calendar("2026-09-20", "2026-09-30")


if __name__ == "__main__":
    unittest.main()
