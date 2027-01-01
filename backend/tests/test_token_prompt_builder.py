"""Tests for TokenPromptBuilder and Grok prompt generation."""

import pytest
from src.services.token_analysis.token_prompt_builder import token_prompt_builder


@pytest.mark.asyncio
async def test_build_prompt_sol_vi():
    """Verify Vietnamese Grok prompt for SOL contains all variables filled and real numbers."""
    res = await token_prompt_builder.build_prompt("SOL", lang="vi")
    assert res["status"] == "ok"
    assert res["symbol"] == "SOL"
    assert res["token_name"] == "Solana"
    assert res["language"] == "vi"

    prompt = res["prompt"]
    assert "{TOKEN_NAME}" not in prompt
    assert "{SYMBOL}" not in prompt
    assert "{LANGUAGE}" not in prompt
    assert "{MARKET_DATA}" not in prompt
    assert "{CHAIN_NAME}" not in prompt
    assert "{EXPLORER_NAME}" not in prompt
    assert "Solana (SOL)" in prompt
    assert "tiếng Việt" in prompt
    assert "Giá hiện tại:" in prompt
    assert "#Solana #SOL" in prompt
    assert "Arkham Intelligence" in prompt
    assert "@lookonchain" in prompt
    assert "PHẦN A — BÀI VIẾT" in prompt
    assert "PHẦN B — GHI CHÚ KIỂM CHỨNG" in prompt


@pytest.mark.asyncio
async def test_build_prompt_btc_en():
    """Verify English Grok prompt for BTC."""
    res = await token_prompt_builder.build_prompt("BTCUSDT", lang="en")
    assert res["status"] == "ok"
    assert res["symbol"] == "BTC"
    assert res["token_name"] == "Bitcoin"
    assert res["language"] == "en"

    prompt = res["prompt"]
    assert "{TOKEN_NAME}" not in prompt
    assert "{CHAIN_NAME}" not in prompt
    assert "{EXPLORER_NAME}" not in prompt
    assert "Bitcoin (BTC)" in prompt
    assert "English" in prompt
    assert "Arkham Intelligence" in prompt
    assert "@lookonchain" in prompt
    assert "SECTION A — ARTICLE" in prompt
    assert "SECTION B — CITATION NOTES" in prompt


@pytest.mark.asyncio
async def test_build_prompt_pendle_vi():
    """Verify Vietnamese Grok prompt for PENDLE contains Ethereum & Arbitrum chain explorer info."""
    res = await token_prompt_builder.build_prompt("PENDLE", lang="vi")
    assert res["status"] == "ok"
    assert res["symbol"] == "PENDLE"
    assert res["token_name"] == "Pendle"
    assert res["chain_name"] == "Ethereum & Arbitrum"
    assert "Etherscan & Arbiscan" in res["explorer_name"]

    prompt = res["prompt"]
    assert "{CHAIN_NAME}" not in prompt
    assert "{EXPLORER_NAME}" not in prompt
    assert "Pendle (PENDLE)" in prompt
    assert "Ethereum & Arbitrum" in prompt
    assert "Etherscan & Arbiscan" in prompt


@pytest.mark.asyncio
async def test_check_token_valid():
    """Verify check_token returns valid=True with price for valid Binance tokens."""
    res = await token_prompt_builder.check_token("ETH")
    assert res["valid"] is True
    assert res["symbol"] == "ETH"
    assert res["token_name"] == "Ethereum"
    assert res["price"] is not None


@pytest.mark.asyncio
async def test_check_token_invalid():
    """Verify check_token returns valid=False for non-existent token."""
    res = await token_prompt_builder.check_token("NONEXISTENTTOKEN999")
    assert res["valid"] is False
    assert "Không tìm thấy" in res["message"]

