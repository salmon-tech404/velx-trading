"""Federal Reserve Economic Data (FRED) release dates provider.

Provides release dates for major US macro indicators (CPI, Employment Situation, GDP, PCE).
Release IDs from St. Louis Fed FRED API:
  - 10: Consumer Price Index (CPI)
  - 50: Employment Situation (NFP, Unemployment)
  - 53: Gross Domestic Product (GDP)
  - 54: Personal Income and Outlays (PCE)
"""

from __future__ import annotations

import logging
import os
from typing import Any, Dict, List, Optional
import requests

logger = logging.getLogger(__name__)

FRED_API_BASE = "https://api.stlouisfed.org/fred"

# Canonical release IDs verified against FRED API
FRED_RELEASES: Dict[int, str] = {
    10: "US.CPI_YOY",               # Consumer Price Index
    50: "US.NFP",                   # Employment Situation
    53: "US.GDP_QOQ",               # Gross Domestic Product
    54: "US.CORE_PCE_PRICE_INDEX",  # Personal Income and Outlays
}


class FredReleaseProvider:
    """Fetches official release dates from FRED API when configured."""

    def __init__(self, api_key: Optional[str] = None, timeout: int = 10):
        self.api_key = api_key or os.getenv("FRED_API_KEY")
        self.timeout = timeout

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def fetch_release_dates(self, release_id: int) -> List[Dict[str, Any]]:
        """Fetch release dates for a given FRED release ID.

        Returns:
            List of dicts: {"release_id": int, "date": "YYYY-MM-DD"}
        """
        if not self.is_configured:
            return []

        url = f"{FRED_API_BASE}/release/dates"
        params = {
            "release_id": release_id,
            "api_key": self.api_key,
            "file_type": "json",
            "include_release_dates_with_no_data": "true",
        }
        try:
            resp = requests.get(url, params=params, timeout=self.timeout)
            resp.raise_for_status()
            data = resp.json()
            dates = []
            for item in data.get("release_dates", []):
                date_str = item.get("date")
                if date_str:
                    dates.append({"release_id": release_id, "date": date_str})
            return dates
        except Exception as e:
            logger.warning(f"FRED release dates fetch failed for release {release_id}: {e}")
            return []
