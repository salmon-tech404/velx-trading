"""API test for GET /api/square/token-prompt/{symbol}."""

import pytest
from httpx import ASGITransport, AsyncClient
from api_server import app


@pytest.mark.asyncio
async def test_api_token_prompt_success():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://127.0.0.1:8000") as client:
        resp = await client.get("/api/square/token-prompt/SOL?lang=vi")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ok"
        assert data["symbol"] == "SOL"
        assert data["token_name"] == "Solana"
        assert "prompt" in data
        assert "Solana (SOL)" in data["prompt"]
        assert "snapshot" in data


@pytest.mark.asyncio
async def test_api_token_prompt_invalid_symbol():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://127.0.0.1:8000") as client:
        resp = await client.get("/api/square/token-prompt/X")
        assert resp.status_code == 400
        assert "Mã token không hợp lệ" in resp.json()["detail"]
