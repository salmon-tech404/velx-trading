"""ForexFactory Calendar Provider.

Fetches current-week economic calendar data from ForexFactory / Fair Economy feed.
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
from typing import Any, Dict, List
import requests

logger = logging.getLogger(__name__)

FF_CALENDAR_URL = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"

CURRENCY_TO_COUNTRY: Dict[str, str] = {
    "USD": "US",
    "EUR": "EU",
    "GBP": "GB",
    "JPY": "JP",
    "CNY": "CN",
}


class ForexFactoryCalendarProvider:
    """Fetches and normalizes weekly economic calendar events from ForexFactory."""

    def __init__(self, timeout: int = 10):
        self.timeout = timeout

    def fetch_this_week(self) -> List[Dict[str, Any]]:
        """Fetch this week's events from ForexFactory JSON endpoint.

        Returns:
            List of dicts with keys: {title, country, scheduled_at, impact, forecast, previous}
        """
        try:
            resp = requests.get(FF_CALENDAR_URL, timeout=self.timeout)
            resp.raise_for_status()
            data = resp.json()
        except Exception as e:
            logger.warning(f"ForexFactory calendar fetch failed: {e}")
            raise

        events: List[Dict[str, Any]] = []
        for item in data:
            curr = str(item.get("country", "")).strip().upper()
            if curr not in CURRENCY_TO_COUNTRY:
                continue
            country = CURRENCY_TO_COUNTRY[curr]
            raw_date = str(item.get("date", "")).strip()
            if not raw_date:
                continue
            try:
                dt = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                dt_utc = dt.astimezone(timezone.utc)
                scheduled_at = dt_utc.strftime("%Y-%m-%dT%H:%M:%SZ")
            except Exception as ex:
                logger.debug(f"Failed to parse ForexFactory date {raw_date}: {ex}")
                continue

            events.append(
                {
                    "title": str(item.get("title", "")).strip(),
                    "country": country,
                    "scheduled_at": scheduled_at,
                    "impact": str(item.get("impact", "")).strip(),
                    "forecast": str(item.get("forecast", "")).strip(),
                    "previous": str(item.get("previous", "")).strip(),
                }
            )

        return events
