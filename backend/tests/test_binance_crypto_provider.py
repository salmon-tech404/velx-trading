"""Unit tests for Binance Crypto Calendar Provider."""

import unittest
from unittest.mock import patch, MagicMock
import requests

from src.services.calendar_providers.binance_crypto_provider import (
    BinanceCryptoCalendarProvider,
    BinanceCryptoProviderError,
)
from src.api.calendar_routes import MacroCalendarEventModel


class TestBinanceCryptoCalendarProvider(unittest.TestCase):
    def setUp(self):
        self.provider = BinanceCryptoCalendarProvider()

    def test_provider_is_configured(self):
        """Binance CMS endpoint is public and always configured."""
        self.assertTrue(self.provider.is_configured)

    def test_provider_normalization(self):
        """Verify normalization of Binance CMS API response into MacroCalendarEventModel."""
        mock_payload = {
            "data": {
                "catalogs": [
                    {
                        "catalogId": 157,
                        "catalogName": "Maintenance Updates",
                        "articles": [
                            {
                                "id": 1001,
                                "code": "art-1001-code",
                                "title": "Binance Network Upgrade Notice (2026-09-22)",
                                "releaseDate": 1789628419135,
                            }
                        ],
                    },
                    {
                        "catalogId": 48,
                        "catalogName": "New Cryptocurrency Listing",
                        "articles": [
                            {
                                "id": 1002,
                                "code": "art-1002-code",
                                "title": "Binance Will Add REDDIT (RDDT) on Futures",
                                "releaseDate": 1789628419000,
                            }
                        ],
                    },
                ]
            }
        }

        with patch("requests.get") as mock_get:
            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.json.return_value = mock_payload
            mock_get.return_value = mock_resp

            events = self.provider.fetch_crypto_calendar()
            self.assertEqual(len(events), 2)

            for ev in events:
                model = MacroCalendarEventModel(**ev)
                self.assertTrue(model.id.startswith("binance-"))
                self.assertEqual(model.category, "crypto")
                self.assertEqual(model.country_or_org, "Binance")
                self.assertIsNotNone(model.name_vi)
                self.assertIn("https://www.binance.com", model.source_url)

            # Check upgrade event
            upgrade_ev = next(e for e in events if e["id"] == "binance-1001")
            self.assertEqual(upgrade_ev["group"], "network_upgrade")
            self.assertEqual(upgrade_ev["scheduled_at"][:10], "2026-09-22")

            # Check listing event
            listing_ev = next(e for e in events if e["id"] == "binance-1002")
            self.assertEqual(listing_ev["group"], "token_listing")
            self.assertEqual(listing_ev["impact_level"], "high")
            self.assertIn("RDDT", listing_ev["related_assets"])

    def test_provider_network_error(self):
        """Should raise BinanceCryptoProviderError on network failure."""
        with patch("requests.get", side_effect=requests.RequestException("Network down")):
            with self.assertRaises(BinanceCryptoProviderError):
                self.provider.fetch_crypto_calendar()


if __name__ == "__main__":
    unittest.main()
