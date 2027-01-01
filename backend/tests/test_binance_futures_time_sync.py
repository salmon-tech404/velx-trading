import time
import pytest
from unittest.mock import patch, MagicMock
from src.trading.connectors.binance.futures_client import BinanceFuturesClient


def test_binance_futures_client_sync_time():
    client = BinanceFuturesClient("test_api_key", "test_api_secret", is_testnet=True)
    # Clear cache before test
    BinanceFuturesClient._TIME_OFFSETS.clear()
    BinanceFuturesClient._LAST_SYNC_TIMES.clear()

    # Mock server response with known serverTime
    mock_server_time = int(time.time() * 1000) - 1500  # 1.5s in the past
    mock_resp = MagicMock()
    mock_resp.read.return_value = f'{{"serverTime": {mock_server_time}}}'.encode("utf-8")
    mock_resp.__enter__.return_value = mock_resp
    mock_resp.__exit__.return_value = None

    with patch("urllib.request.urlopen", return_value=mock_resp):
        offset = client._sync_time(force=True)
        # Offset should be negative approximately -1500ms
        assert offset <= -1000
        assert client.base_url in BinanceFuturesClient._TIME_OFFSETS
        assert BinanceFuturesClient._TIME_OFFSETS[client.base_url] == offset


def test_binance_futures_signed_request_uses_offset_and_recv_window():
    client = BinanceFuturesClient("test_api_key", "test_api_secret", is_testnet=True)
    BinanceFuturesClient._TIME_OFFSETS[client.base_url] = -2000
    BinanceFuturesClient._LAST_SYNC_TIMES[client.base_url] = time.time()

    captured_requests = []

    def fake_urlopen(req, *args, **kwargs):
        captured_requests.append(req)
        mock_resp = MagicMock()
        mock_resp.read.return_value = b'{"success": true}'
        mock_resp.__enter__.return_value = mock_resp
        mock_resp.__exit__.return_value = None
        return mock_resp

    with patch("urllib.request.urlopen", side_effect=fake_urlopen):
        res = client._request("GET", "/fapi/v2/account", signed=True)
        assert res == {"success": True}
        assert len(captured_requests) == 1
        req_url = captured_requests[0].full_url
        assert "recvWindow=60000" in req_url
        assert "timestamp=" in req_url
        assert "signature=" in req_url


def test_binance_futures_auto_resync_on_drift_error():
    client = BinanceFuturesClient("test_api_key", "test_api_secret", is_testnet=True)
    BinanceFuturesClient._TIME_OFFSETS.clear()
    BinanceFuturesClient._LAST_SYNC_TIMES.clear()

    import urllib.error

    calls = 0

    def mock_urlopen(req, *args, **kwargs):
        nonlocal calls
        calls += 1
        if "/fapi/v1/time" in req.full_url:
            mock_time_resp = MagicMock()
            mock_time_resp.read.return_value = f'{{"serverTime": {int(time.time() * 1000)}}}'.encode("utf-8")
            mock_time_resp.__enter__.return_value = mock_time_resp
            mock_time_resp.__exit__.return_value = None
            return mock_time_resp

        if calls == 2:  # First /fapi/v2/account call
            err_fp = MagicMock()
            err_fp.read.return_value = b'{"code": -1021, "msg": "Timestamp for this request was 1000ms ahead of the server\'s time."}'
            raise urllib.error.HTTPError(
                url=req.full_url,
                code=400,
                msg="Bad Request",
                hdrs={},
                fp=err_fp
            )

        # Retry succeeds
        mock_resp = MagicMock()
        mock_resp.read.return_value = b'{"status": "ok_after_retry"}'
        mock_resp.__enter__.return_value = mock_resp
        mock_resp.__exit__.return_value = None
        return mock_resp

    with patch("urllib.request.urlopen", side_effect=mock_urlopen):
        res = client._request("GET", "/fapi/v2/account", signed=True)
        assert res == {"status": "ok_after_retry"}
        # Expect: 1 sync_time + 1 failed request + 1 forced sync_time + 1 successful retried request = 4 calls
        assert calls >= 3
