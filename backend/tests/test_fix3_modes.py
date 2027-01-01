"""P1-T06: dual / market_only / quant_only behave differently and validate their inputs."""

import asyncio
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.api import market_ai_routes
from src.auth.dependencies import get_current_user
from src.services import market_ai_service as mai

SHEET = {"generated_at": "2026-10-10T00:00:00Z", "facts": [
    {"id": "F01", "key": "tf.4h.rsi", "label": "RSI 4h", "value": 55.0, "source": "t", "as_of": "x"},
], "missing": []}


def _run(mode, query, symbol=None):
    prompts = []

    async def fake_llm(system, user):
        prompts.append(user)
        return None, "LOCAL_DETERMINISTIC_QUANT"

    service = mai.MarketAISynthesisService()
    token_builder = AsyncMock(return_value=dict(SHEET))
    with patch.object(mai, "build_market_fact_sheet", AsyncMock(return_value=dict(SHEET))), \
         patch.object(mai, "build_token_fact_sheet", token_builder), \
         patch.object(mai.BinanceIntelService, "get_market_overview", AsyncMock(return_value={})), \
         patch.object(mai.BinanceIntelService, "get_futures_intel", AsyncMock(return_value={})), \
         patch.object(mai.BinanceIntelService, "get_technical_metrics", AsyncMock(return_value={})), \
         patch.object(mai.SocialSentimentService, "get_social_sentiment", AsyncMock(return_value={})), \
         patch.object(mai.OnChainMacroService, "get_onchain_and_macro", AsyncMock(return_value={})), \
         patch.object(service, "_knowledge_citations", AsyncMock(return_value=[])), \
         patch.object(service, "_retrieve_quant_grounding", return_value=[]), \
         patch.object(service, "_call_llm_report", side_effect=fake_llm):
        result = asyncio.run(service.analyze(query, symbol=symbol, mode=mode, lang="vi"))
    return result, prompts, token_builder


def test_modes_send_different_prompts():
    _, dual, _ = _run("dual", "BTC thế nào?")
    _, market, token_builder = _run("market_only", "Thị trường hôm nay")
    _, quant, _ = _run("quant_only", "ETH 4h")
    assert len({dual[0], market[0], quant[0]}) == 3
    assert "MODE: quant_only" in quant[0]
    token_builder.assert_not_awaited()


def test_quant_only_without_symbol_asks_for_one_and_skips_llm():
    result, prompts, _ = _run("quant_only", "Phân tích chuyên sâu")
    assert result["status"] == "needs_symbol"
    assert result["message_key"] == "analysis.needsSymbol"
    assert prompts == []


def test_unknown_mode_rejected_by_service():
    with pytest.raises(ValueError):
        asyncio.run(mai.MarketAISynthesisService().analyze("x", mode="all_vectors"))


def test_unknown_mode_rejected_by_route_with_422():
    app = FastAPI()
    app.include_router(market_ai_routes.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "u", "email": "e", "role": "user", "is_active": True}
    resp = TestClient(app).post("/api/analysis/query", json={"query": "BTC?", "mode": "bogus"})
    assert resp.status_code == 422
