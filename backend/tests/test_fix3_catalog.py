"""Unit tests for indicator catalog normalization and tier rules (P2-T02)."""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
from unittest.mock import MagicMock, patch

from src.services.calendar_providers.indicator_catalog import resolve_indicator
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


def test_resolve_indicator_direct():
    us_cpi = resolve_indicator("US", "Inflation Rate YoY")
    assert us_cpi is not None
    assert us_cpi["canonical_key"] == "US.CPI_YOY"
    assert us_cpi["crypto_tier"] == "high"
    assert "so với cùng kỳ" in us_cpi["name_vi"]

    waller = resolve_indicator("US", "Fed Waller Speech")
    assert waller is not None
    assert waller["canonical_key"] == "US.FED_MEMBER_SPEECH"
    assert waller["name_vi"] == "Phát biểu của thành viên Fed Waller"
    assert waller["group"] == "central_bank_speech"
    assert waller["crypto_tier"] is None

    warsh = resolve_indicator("US", "Fed Chair Warsh Speech")
    assert warsh is not None
    assert warsh["canonical_key"] == "US.FED_CHAIR_SPEECH"
    assert warsh["name_vi"] == "Phát biểu của Chủ tịch Fed Warsh"
    assert warsh["group"] == "central_bank_speech"
    assert warsh["crypto_tier"] == "high"

    unknown = resolve_indicator("US", "Random Unlisted Economic Survey")
    assert unknown is None


def test_tradingview_catalog_normalization_on_fixture():
    fixture_data = _load_fixture("tv_get_US-EU-GB-JP-CN_2026-10-03_2026-11-09.json")["result"]

    def mock_get(url, params=None, headers=None, timeout=None, **kwargs):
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

    # 1. Mọi event có title khớp Speech$ -> name_vi không chứa "Quyết định" và group == "central_bank_speech"
    speeches = [e for e in events if re.search(r"Speech$", e["name"])]
    assert len(speeches) > 0
    for s in speeches:
        if s.get("name_vi"):
            assert "Quyết định" not in s["name_vi"]
        if s["country_or_org"] in ("US", "EU", "GB", "JP"):
            assert s["group"] == "central_bank_speech"

    # 2. Đúng 1 event canonical_key == "US.FED_RATE_DECISION" vào ngày 2026-10-28
    fed_rate_events = [e for e in events if e.get("canonical_key") == "US.FED_RATE_DECISION"]
    assert len(fed_rate_events) == 1
    assert fed_rate_events[0]["scheduled_at"][:10] == "2026-10-28"

    # 3. Không có 2 event Mỹ cùng (name_vi, scheduled_at) khi name_vi khác None
    seen_us = set()
    for e in events:
        if e["country_or_org"] == "US" and e.get("name_vi"):
            key = (e["name_vi"], _parse_dt(e["scheduled_at"]))
            assert key not in seen_us
            seen_us.add(key)

    # 4. Inflation Rate YoY -> impact_level == "high"
    us_cpi_events = [e for e in events if e["name"] == "Inflation Rate YoY" and e["country_or_org"] == "US"]
    assert len(us_cpi_events) >= 1
    assert us_cpi_events[0]["impact_level"] == "high"

    # 5. Fed Waller Speech -> impact_level == "medium"
    waller_events = [e for e in events if e["name"] == "Fed Waller Speech"]
    assert len(waller_events) >= 1
    assert waller_events[0]["impact_level"] == "medium"

    # 6. Fed Chair Warsh Speech -> impact_level == "high", name_vi == "Phát biểu của Chủ tịch Fed Warsh"
    warsh_events = [e for e in events if e["name"] == "Fed Chair Warsh Speech"]
    assert len(warsh_events) >= 1
    assert warsh_events[0]["impact_level"] == "high"
    assert warsh_events[0]["name_vi"] == "Phát biểu của Chủ tịch Fed Warsh"

    # 7. Non-catalog events have name_vi is None
    non_catalog = [e for e in events if not e.get("canonical_key")]
    for nc in non_catalog:
        assert nc.get("name_vi") is None
