"""FastAPI Routes for Gemini-Style Dual-Stream AI Market & Token Analysis."""

from __future__ import annotations

from typing import Any, Dict, Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

from src.auth.dependencies import get_current_user
from src.services.binance_intel_service import BinanceIntelService
from src.services.market_ai_service import MarketAISynthesisService

router = APIRouter(
    prefix="/api/analysis",
    tags=["AI Market & Token Analysis"],
    dependencies=[Depends(get_current_user)],
)
_synthesis_service = MarketAISynthesisService()


class AnalysisQueryRequest(BaseModel):
    query: str = Field(..., description="User query about market or specific token")
    symbol: Optional[str] = Field(None, description="Optional target token symbol (e.g., BTC, NEAR)")
    mode: Literal["dual", "market_only", "quant_only"] = Field("dual", description="Analysis mode")
    lang: Optional[str] = Field("en", description="Target language code (e.g., en, ja, vi, zh-CN, ko, de, es, ar)")


@router.post("/query")
async def analyze_market_or_token(req: AnalysisQueryRequest, request: Request) -> Dict[str, Any]:
    """Execute dual-stream market analysis or single token deep-dive."""
    if not req.query or not req.query.strip():
        raise HTTPException(status_code=400, detail="Query string cannot be empty")

    target_lang = req.lang or request.headers.get("accept-language", "en")
    if target_lang:
        target_lang = target_lang.split(",")[0].strip()

    try:
        result = await _synthesis_service.analyze(
            query=req.query.strip(),
            symbol=req.symbol.strip() if req.symbol else None,
            mode=req.mode,
            lang=target_lang or "en",
        )
        return {"status": "ok", "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to execute analysis: {str(e)}")


@router.get("/market-overview")
async def get_market_overview() -> Dict[str, Any]:
    """Get quick cached 24h market overview from Binance."""
    try:
        overview = await BinanceIntelService.get_market_overview()
        return {"status": "ok", "data": overview}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch market overview: {str(e)}")


@router.get("/token-metrics")
async def get_token_metrics(
    symbol: str = Query("BTCUSDT", description="Target symbol"),
    interval: str = Query("15m", description="Candle timeframe")
) -> Dict[str, Any]:
    """Get real-time technical indicators and futures telemetry for a symbol."""
    try:
        clean_sym = BinanceIntelService.clean_symbol(symbol)
        tech = await BinanceIntelService.get_technical_metrics(clean_sym, interval=interval)
        futures = await BinanceIntelService.get_futures_intel(clean_sym)
        return {
            "status": "ok",
            "data": {
                "symbol": clean_sym,
                "technical": tech,
                "futures": futures,
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch metrics for {symbol}: {str(e)}")


def register_market_ai_routes(app: Any) -> None:
    """Register Market AI routes onto the main FastAPI application."""
    app.include_router(router)
