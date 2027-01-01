"""Tests for BinanceIntelService build_token_market_snapshot and anti-mock data guarantee."""

import pytest
from src.services.binance_intel_service import BinanceIntelService


@pytest.mark.asyncio
async def test_build_token_market_snapshot_sol():
    """Verify live snapshot for SOL contains real, formatted numbers without mock defaults."""
    res = await BinanceIntelService.build_token_market_snapshot("SOL")
    assert res is not None
    assert res["symbol"] == "SOLUSDT"
    assert "timestamp_utc" in res
    assert "UTC" in res["timestamp_utc"]

    snapshot = res["snapshot"]
    assert snapshot["price"] is not None
    assert snapshot["price"] > 0
    assert "$" in snapshot["price_formatted"]
    assert snapshot["price"] != 100.0  # Ensures old mock 100.0 is never returned

    # Check market data text
    md_text = res["market_data_text"]
    assert "Giá hiện tại:" in md_text
    assert "Funding Rate" in md_text
    assert "Open Interest" in md_text
    assert "Khung 4H:" in md_text
    assert "Khung 1D:" in md_text


@pytest.mark.asyncio
async def test_build_token_market_snapshot_invalid_symbol():
    """Verify non-existent token gracefully handles missing data without crash or fake numbers."""
    res = await BinanceIntelService.build_token_market_snapshot("NONEXISTENTCOIN999")
    assert res is not None
    assert res["symbol"] == "NONEXISTENTCOIN999USDT"
    # Price should be None, not 100.0 or 0
    assert res["snapshot"]["price"] is None
    assert "Không có dữ liệu" in res["market_data_text"]
    assert "price" in res["missing_fields"]
