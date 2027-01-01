"""Official calendar anchors for high-impact economic events (e.g. FOMC).

Source: https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm
Retrieved: 2026-10-10 (2027 meeting dates are tentative/projected).
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List, Tuple
from zoneinfo import ZoneInfo

# FOMC meeting schedules for 2026 and 2027.
# Tuple represents (day1, day2) in MM-DD format.
FOMC_MEETINGS: Dict[int, List[Tuple[str, str]]] = {
    2026: [
        ("01-27", "01-28"),
        ("03-17", "03-18"),
        ("04-28", "04-29"),
        ("06-16", "06-17"),
        ("07-28", "07-29"),
        ("09-15", "09-16"),
        ("10-27", "10-28"),
        ("12-08", "12-09"),
    ],
    2027: [
        ("01-26", "01-27"),
        ("03-16", "03-17"),
        ("04-27", "04-28"),
        ("06-08", "06-09"),
        ("07-27", "07-28"),
        ("09-14", "09-15"),
        ("10-26", "10-27"),
        ("12-07", "12-08"),
    ],
}

_NY_TZ = ZoneInfo("America/New_York")


def fomc_decision_datetimes(from_date: str, to_date: str) -> List[datetime]:
    """Return FOMC rate decision datetimes in UTC within date range [from_date, to_date].

    Each rate decision is announced on Day 2 of the scheduled FOMC meeting at 14:00
    America/New_York time, converted to UTC using zoneinfo (accounting for DST).

    Args:
        from_date: Start date string 'YYYY-MM-DD'.
        to_date: End date string 'YYYY-MM-DD'.

    Returns:
        List of datetime objects in UTC.
    """
    from_d = datetime.fromisoformat(from_date[:10]).date()
    to_d = datetime.fromisoformat(to_date[:10]).date()

    decisions: List[datetime] = []
    for year, meetings in FOMC_MEETINGS.items():
        if year < from_d.year - 1 or year > to_d.year + 1:
            continue
        for _day1, day2 in meetings:
            month_str, day_str = day2.split("-")
            month = int(month_str)
            day = int(day_str)
            # Announcement is at 14:00 New York time
            dt_ny = datetime(year, month, day, 14, 0, 0, tzinfo=_NY_TZ)
            dt_utc = dt_ny.astimezone(timezone.utc)
            if from_d <= dt_utc.date() <= to_d:
                decisions.append(dt_utc)

    decisions.sort()
    return decisions
