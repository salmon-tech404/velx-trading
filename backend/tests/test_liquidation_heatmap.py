import pytest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from fastapi import FastAPI

from src.api.square_routes import router
from src.services.liquidation_heatmap_service import (
    LiquidationHeatmapService,
    liquidation_heatmap_service,
    _HEATMAP_CACHE,
)


@pytest.fixture
def client():
    app = FastAPI()
    app.include_router(router)
    return TestClient(app)


def test_clean_symbol():
    assert LiquidationHeatmapService.clean_symbol("BTC") == "BTCUSDT"
    assert LiquidationHeatmapService.clean_symbol("$eth") == "ETHUSDT"
    assert LiquidationHeatmapService.clean_symbol("SOL/USDT") == "SOLUSDT"
    assert LiquidationHeatmapService.clean_symbol("BNBUSDC") == "BNBUSDC"


def test_calculate_heatmap_matrix_synthetic():
    service = LiquidationHeatmapService()
    # 5 sample candles
    base_ts = 1700000000000
    klines = [
        [base_ts + i * 3600000, 100.0, 105.0, 98.0, 102.0, 1000.0, 0, 102000.0, 10, 500, 51000, 0]
        for i in range(10)
    ]
    oi_data = [
        {"timestamp": base_ts + i * 3600000, "sumOpenInterestValue": 1000000.0}
        for i in range(10)
    ]

    result = service._calculate_heatmap_matrix("TESTUSDT", "1w", klines, oi_data)
    assert result["symbol"] == "TESTUSDT"
    assert result["timeframe"] == "1w"
    assert len(result["prices"]) == 88
    assert len(result["timestamps"]) == 10
    assert len(result["klines"]) == 10
    assert "stats" in result
    assert result["stats"]["current_price"] == 102.0
    assert result["stats"]["magnet_bias"] in ("BULLISH_MAGNET", "BEARISH_MAGNET", "BALANCED")


@pytest.mark.anyio
async def test_service_caching_and_force_refresh():
    service = LiquidationHeatmapService()
    _HEATMAP_CACHE.clear()

    mock_res = {
        "symbol": "BTCUSDT",
        "timeframe": "1w",
        "current_price": 85000.0,
        "price_min": 70000.0,
        "price_max": 95000.0,
        "timestamps": ["01, 12:00"],
        "raw_timestamps": [1700000000000],
        "prices": [80000.0, 85000.0],
        "matrix": [[0, 0, 100.0]],
        "klines": [[1700000000000, 84000, 85000, 83000, 86000]],
        "max_intensity": 100.0,
        "stats": {
            "current_price": 85000.0,
            "upside_magnet": None,
            "downside_magnet": None,
            "total_short_liq": 50.0,
            "total_long_liq": 50.0,
            "magnet_bias": "BALANCED",
        },
        "updated_at": "2026-10-04T12:00:00Z",
    }

    with patch.object(LiquidationHeatmapService, "_calculate_heatmap_matrix", return_value=mock_res):
        mock_resp = AsyncMock()
        mock_resp.status_code = 200
        mock_resp.json = lambda: [[1700000000000, "1", "2", "3", "4", "5", 0, "6"]]
        with patch("httpx.AsyncClient.get", return_value=mock_resp):
            res1 = await service.get_liquidation_heatmap("BTCUSDT", "1w", force_refresh=False)
            assert res1["cached"] is False

            res2 = await service.get_liquidation_heatmap("BTCUSDT", "1w", force_refresh=False)
            assert res2["cached"] is True

            res3 = await service.get_liquidation_heatmap("BTCUSDT", "1w", force_refresh=True)
            assert res3["cached"] is False


@pytest.mark.anyio
async def test_lru_cache_capacity_bound():
    service = LiquidationHeatmapService()
    _HEATMAP_CACHE.clear()

    mock_res = {"symbol": "BTCUSDT", "timeframe": "1w", "matrix": []}
    with patch.object(LiquidationHeatmapService, "_calculate_heatmap_matrix", return_value=mock_res):
        mock_resp = AsyncMock()
        mock_resp.status_code = 200
        mock_resp.json = lambda: [[1700000000000, "1", "2", "3", "4", "5", 0, "6"]]
        with patch("httpx.AsyncClient.get", return_value=mock_resp):
            # Fill cache with 25 different symbols (exceeding MAX_CACHE_ENTRIES = 20)
            for i in range(25):
                await service.get_liquidation_heatmap(f"COIN{i}USDT", "1w")

            # Must be strictly capped at 20 entries
            assert len(_HEATMAP_CACHE) == 20
            # The earliest entries (COIN0, COIN1, etc.) should have been evicted
            assert "COIN0USDT:1w" not in _HEATMAP_CACHE
            assert "COIN24USDT:1w" in _HEATMAP_CACHE


def test_api_route(client):
    mock_res = {
        "symbol": "BTCUSDT",
        "timeframe": "1w",
        "current_price": 85000.0,
        "price_min": 70000.0,
        "price_max": 95000.0,
        "timestamps": ["01, 12:00"],
        "raw_timestamps": [1700000000000],
        "prices": [80000.0, 85000.0],
        "matrix": [[0, 0, 100.0]],
        "klines": [[1700000000000, 84000, 85000, 83000, 86000]],
        "max_intensity": 100.0,
        "stats": {
            "current_price": 85000.0,
            "upside_magnet": None,
            "downside_magnet": None,
            "total_short_liq": 50.0,
            "total_long_liq": 50.0,
            "magnet_bias": "BALANCED",
        },
        "updated_at": "2026-10-04T12:00:00Z",
        "cached": False,
        "age_seconds": 0,
    }

    with patch.object(liquidation_heatmap_service, "get_liquidation_heatmap", new_callable=AsyncMock) as mock_service:
        mock_service.return_value = mock_res

        resp = client.get("/api/square/liquidation-heatmap?symbol=BTCUSDT&timeframe=1w")
        assert resp.status_code == 200
        data = resp.json()
        assert data["symbol"] == "BTCUSDT"
        assert data["current_price"] == 85000.0


def test_api_route_compute_fallback(client):
    base_ts = 1700000000000
    klines = [
        [base_ts + i * 3600000, 100.0, 105.0, 98.0, 102.0, 1000.0, 0, 102000.0, 10, 500, 51000, 0]
        for i in range(10)
    ]
    payload = {
        "symbol": "ETHUSDT",
        "timeframe": "1w",
        "klines": klines,
        "oi_data": [{"timestamp": base_ts, "sumOpenInterestValue": 500000.0}],
        "funding_rate": 0.0001,
    }

    resp = client.post("/api/square/liquidation-heatmap/compute", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["symbol"] == "ETHUSDT"
    assert data["timeframe"] == "1w"
    assert data["computed_from_fallback"] is True
    assert len(data["prices"]) == 88


def test_api_route_compute_empty_klines(client):
    resp = client.post("/api/square/liquidation-heatmap/compute", json={"symbol": "BTCUSDT", "klines": []})
    assert resp.status_code == 422


@pytest.mark.anyio
async def test_binance_circuit_breaker_cooldown():
    from src.services.binance_guard import (
        is_cooling_down,
        record_rate_limit,
        reset_cooldown,
        check_binance_available,
        BinanceRateLimitBlocked,
    )

    reset_cooldown()
    assert is_cooling_down()[0] is False

    # Simulate 418 IP ban with 120s Retry-After
    cooldown = record_rate_limit(418, {"Retry-After": "120"}, "IP banned until further notice")
    assert cooldown == 120.0
    cooling, remaining, reason = is_cooling_down()
    assert cooling is True
    assert remaining > 100.0
    assert "418" in reason

    with pytest.raises(BinanceRateLimitBlocked):
        check_binance_available()

    # Reset
    reset_cooldown()
    assert is_cooling_down()[0] is False


def test_compute_does_not_pollute_shared_cache(client):
    """Verify compute endpoint NEVER writes client-provided data into shared AI cache."""
    import time
    _HEATMAP_CACHE.clear()

    base_ts = 1700000000000
    klines = [
        [base_ts + i * 3600000, 100.0, 105.0, 98.0, 102.0, 1000.0, 0, 102000.0, 10, 500, 51000, 0]
        for i in range(10)
    ]
    payload = {
        "symbol": "CLIENT_TOKEN_USDT",
        "timeframe": "1w",
        "klines": klines,
        "oi_data": [{"timestamp": base_ts, "sumOpenInterestValue": 500000.0}],
        "funding_rate": 0.0001,
    }

    resp = client.post("/api/square/liquidation-heatmap/compute", json=payload)
    assert resp.status_code == 200

    # Ensure shared cache was NOT polluted
    assert len(_HEATMAP_CACHE) == 0
    assert "CLIENT_TOKEN_USDT:1w" not in _HEATMAP_CACHE

    # Direct service call must also not pollute
    LiquidationHeatmapService.compute_liquidation_heatmap(
        symbol="DIRECT_CLIENT_USDT",
        timeframe="1w",
        klines=klines,
    )
    assert len(_HEATMAP_CACHE) == 0


@pytest.mark.anyio
async def test_expired_cache_returned_as_stale_under_cooldown():
    """Verify expired cache entries (>3600s TTL) are retained and served with stale: True during 418/cooldown."""
    import time
    from src.services.binance_guard import record_rate_limit, reset_cooldown

    service = LiquidationHeatmapService()
    _HEATMAP_CACHE.clear()

    # Seed an expired cache entry (4000s old > 3600s TTL)
    old_payload = {
        "symbol": "BTCUSDT",
        "timeframe": "1w",
        "matrix": [[0, 0, 99.0]],
        "current_price": 80000.0,
    }
    _HEATMAP_CACHE["BTCUSDT:1w"] = (time.time() - 4000, old_payload)

    # Put system in cooldown (Binance banned 418)
    record_rate_limit(418, {"Retry-After": "180"}, "IP banned")

    try:
        res = await service.get_liquidation_heatmap("BTCUSDT", "1w")
        assert res["symbol"] == "BTCUSDT"
        assert res["cached"] is True
        assert res["stale"] is True
        assert res["error_fallback"] is True
        assert res["age_seconds"] >= 4000
    finally:
        reset_cooldown()
        _HEATMAP_CACHE.clear()


def test_compute_validation_limits(client):
    """Verify max_length=300 and kline schema validation on compute payload."""
    base_ts = 1700000000000

    # 1. More than 300 klines must be rejected with 422
    too_many_klines = [
        [base_ts + i * 3600000, 100.0, 105.0, 98.0, 102.0, 1000.0, 0, 102000.0]
        for i in range(301)
    ]
    resp = client.post(
        "/api/square/liquidation-heatmap/compute",
        json={"symbol": "BTCUSDT", "klines": too_many_klines},
    )
    assert resp.status_code == 422

    # 2. Kline with < 8 elements must be rejected with 422
    bad_kline = [[base_ts, 100.0, 105.0, 98.0, 102.0]]
    resp = client.post(
        "/api/square/liquidation-heatmap/compute",
        json={"symbol": "BTCUSDT", "klines": bad_kline},
    )
    assert resp.status_code == 422

    # 3. Kline with non-numeric value must be rejected with 422
    non_numeric_kline = [[base_ts, "not-a-number", 105.0, 98.0, 102.0, 1000.0, 0, 102000.0]]
    resp = client.post(
        "/api/square/liquidation-heatmap/compute",
        json={"symbol": "BTCUSDT", "klines": non_numeric_kline},
    )
    assert resp.status_code == 422



def test_api_route_compute_rejects_non_numeric_oi(client):
    kline = [1700000000000, "1", "2", "0.5", "1.5", "10", 0, "15"]
    resp = client.post(
        "/api/square/liquidation-heatmap/compute",
        json={"symbol": "BTCUSDT", "klines": [kline], "oi_data": [{"timestamp": 1, "sumOpenInterestValue": "abc"}]},
    )
    assert resp.status_code == 422
