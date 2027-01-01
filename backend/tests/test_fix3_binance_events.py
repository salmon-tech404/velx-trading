"""Unit tests for P2-T06: Binance crypto event parsing, classification, and noise reduction."""

from datetime import datetime, timezone
import json
from pathlib import Path
from unittest.mock import patch, MagicMock

from src.services.calendar_providers.binance_crypto_provider import (
    BinanceCryptoCalendarProvider,
    parse_event_datetime,
    classify_event,
    extract_related_assets,
)

UTC = timezone.utc
FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures" / "fix3"


def test_parse_event_datetime_cases():
    """Verify parse_event_datetime follows strict priority rules."""
    rel = datetime(2026, 10, 1, 9, 30, tzinfo=UTC)

    # Case 1: on YYYY-MM-DD -> event
    t1 = "Binance Will Extend the Monitoring Tag to Include BICO & CVC on 2026-10-09"
    dt1, b1 = parse_event_datetime(t1, rel)
    assert b1 == "event"
    assert dt1.strftime("%Y-%m-%d") == "2026-10-09"
    assert classify_event(49, t1) == ("monitoring_tag", "medium")
    assert extract_related_assets(t1) == ["BICO", "CVC"]

    # Case 2: on YYYY-MM-DD -> event, delisting
    t2 = "Binance Will Delist USDP on 2026-09-24"
    dt2, b2 = parse_event_datetime(t2, rel)
    assert b2 == "event"
    assert dt2.strftime("%Y-%m-%d") == "2026-09-24"
    assert classify_event(161, t2) == ("delisting", "medium")
    assert extract_related_assets(t2) == ["USDP"]

    # Case 3: (YYYY-MM-DD) at end -> announcement
    t3 = "Binance Futures Will Delist Multiple USDⓈ-M Perpetual Contracts (2026-10-05)"
    dt3, b3 = parse_event_datetime(t3, rel)
    assert b3 == "announcement"
    assert dt3.strftime("%Y-%m-%d") == "2026-10-05"
    assert classify_event(49, t3) == ("delisting", "medium")

    # Case 4: No date in title -> release_dt, announcement
    t4 = "Binance Will List Hyperliquid (HYPE) with Seed Tag Applied"
    dt4, b4 = parse_event_datetime(t4, rel)
    assert b4 == "announcement"
    assert dt4 == rel
    assert classify_event(48, t4) == ("token_listing", "high")
    assert extract_related_assets(t4) == ["HYPE"]


def test_binance_fixture_filtering_and_cleanliness():
    """Verify that fixture events drop catalog 93/51 and delistings precede listings."""
    raw = json.loads((FIXTURES_DIR / "binance_announcements_2026-10-10.json").read_text(encoding="utf-8"))
    banned_ids = {
        f"binance-{a['id']}"
        for c in raw["data"]["catalogs"]
        if c["catalogId"] in (93, 51)
        for a in c["articles"]
    }

    mock_resp = MagicMock(status_code=200, ok=True)
    mock_resp.json.return_value = raw

    with patch("requests.get", return_value=mock_resp):
        provider = BinanceCryptoCalendarProvider()
        events = provider.fetch_crypto_calendar(from_date="2025-01-01", to_date="2027-12-31")

    assert len(events) > 0

    # Ensure no events from banned catalogs (93, 51)
    leaked = [e["name"] for e in events if e["id"] in banned_ids]
    assert not leaked, f"Banned catalog events leaked: {leaked[:3]}"

    # Delistings must never be classified as token_listing
    misclassified = [
        e["name"]
        for e in events
        if any(w in e["name"].lower() for w in ["delist", "removal of", "will remove", "cease support"])
        and e["group"] == "token_listing"
    ]
    assert not misclassified, f"Delistings classified as token_listing: {misclassified[:3]}"

    # No fallback assets
    fake_assets = [
        e["name"]
        for e in events
        if e.get("related_assets") == ["BNB", "BTC", "ETH"]
        and not any(k in e["name"] for k in ["BNB", "BTC", "ETH"])
    ]
    assert not fake_assets, f"Default fake assets assigned: {fake_assets[:3]}"

    # Every event must have date_basis in ('event', 'announcement')
    assert all(e.get("date_basis") in ("event", "announcement") for e in events)


def test_extract_related_assets_ticker_lists():
    """Ticker lists and 'TICKER (Project Name)' forms are parsed without inventing symbols."""
    from src.services.calendar_providers.binance_crypto_provider import extract_related_assets

    removed = extract_related_assets(
        "Binance Alpha Will Remove SUP, CUDIS, PYTHIA, BLUM, KIN, DN, GAIA, STRIKE, CDL, KO, VRA, EPT, SLX (SLIMEX), CAI (2026-10-09)"
    )
    assert "SLIMEX" not in removed
    assert {"SUP", "SLX", "CAI"} <= set(removed)
    assert extract_related_assets("Binance Will Delist ICX, SCRT, STORJ on 2026-09-03") == ["ICX", "SCRT", "STORJ"]
    assert extract_related_assets("Binance Will List Hyperliquid (HYPE) with Seed Tag Applied") == ["HYPE"]
    assert extract_related_assets("Binance Futures Will Delist Multiple USDⓈ-M Perpetual Contracts (2026-10-05)") == []
