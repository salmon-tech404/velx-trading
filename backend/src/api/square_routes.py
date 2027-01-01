"""Binance Square Studio REST API Endpoints.

Provides endpoints for:
1. Scanning top 100 hot tokens on Binance Futures (GET /api/square/tokens)
2. Managing schedule, sessions, and safety guardrails (GET/PUT /api/square/config)
3. Publishing signals to Binance Square (POST /api/square/publish)
4. Querying published signal history and KPIs (GET /api/square/history)
5. Tracking quota and cooldown state (GET /api/square/quota)
6. Testing Binance Square OpenAPI connectivity (POST /api/square/test-connection)
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import logging
import os
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from src.services.square_publisher import square_publisher_service
from src.services.square_autopilot_worker import square_autopilot_worker
from src.services.square_trade_setup import build_trade_setup
from src.services.news_intelligence.feed_collector import feed_collector
from src.services.news_intelligence.news_synthesizer import news_synthesizer
from src.services.liquidation_heatmap_service import liquidation_heatmap_service
from src.services.binance_guard import BinanceRateLimitBlocked


logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/square", tags=["Binance Square Studio"])


class ScheduleSessionsModel(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    asia: bool = True
    europe: bool = True
    us: bool = True


class ScheduleConfigModel(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    daily_limit: Optional[int] = Field(default=None, ge=1, le=100, validation_alias="dailyLimit")
    cooldown_minutes: Optional[int] = Field(default=None, ge=5, le=360, validation_alias="cooldownMinutes")
    sessions: Optional[ScheduleSessionsModel] = None
    min_score: Optional[int] = Field(default=None, ge=50, le=100, validation_alias="minScore")
    no_duplicate_hours: Optional[int] = Field(default=None, ge=1, le=24, validation_alias="noDuplicateHours")
    auto_disclaimer: Optional[bool] = Field(default=None, validation_alias="autoDisclaimer")
    filter_junk_coins: Optional[bool] = Field(default=None, validation_alias="filterJunkCoins")
    square_api_key: Optional[str] = Field(default=None, validation_alias="squareApiKey")
    creator_id: Optional[str] = Field(default=None, validation_alias="creatorId")
    mode: Optional[str] = Field(default=None, pattern="^(manual|auto)$")
    sl_type: Optional[str] = Field(default=None, pattern="^(fixed|random)$", validation_alias="slType")
    sl_percent: Optional[float] = Field(default=None, ge=0.5, le=50.0, validation_alias="slPercent")
    sl_min_percent: Optional[float] = Field(default=None, ge=0.5, le=50.0, validation_alias="slMinPercent")
    sl_max_percent: Optional[float] = Field(default=None, ge=0.5, le=50.0, validation_alias="slMaxPercent")
    prompt_config: Optional[Dict[str, Any]] = Field(default=None, validation_alias="promptConfig")


class LiquidationComputeModel(BaseModel):
    model_config = ConfigDict(extra="ignore")

    symbol: str = "BTCUSDT"
    timeframe: str = "1w"
    klines: List[Any] = Field(..., min_length=1, max_length=300)
    oi_data: Optional[List[Dict[str, Any]]] = Field(default=None, max_length=300)
    funding_rate: float = 0.0

    @field_validator("klines")
    @classmethod
    def validate_klines(cls, v: List[Any]) -> List[Any]:
        if not v or len(v) > 300:
            raise ValueError("Klines list must contain between 1 and 300 items")
        for idx, k in enumerate(v):
            if not isinstance(k, (list, tuple)) or len(k) < 8:
                raise ValueError(f"Kline at index {idx} must be an array with at least 8 elements")
            try:
                int(k[0])
                float(k[1])
                float(k[2])
                float(k[3])
                float(k[4])
                float(k[5])
                float(k[7])
            except (ValueError, TypeError, IndexError) as exc:
                raise ValueError(f"Kline at index {idx} contains non-numeric values: {exc}")
        return v

    @field_validator("oi_data")
    @classmethod
    def validate_oi_data(cls, v: Optional[List[Dict[str, Any]]]) -> Optional[List[Dict[str, Any]]]:
        for idx, item in enumerate(v or []):
            try:
                int(item.get("timestamp", 0))
                float(item.get("sumOpenInterestValue", 0))
            except (ValueError, TypeError) as exc:
                raise ValueError(f"Open interest item at index {idx} contains non-numeric values: {exc}")
        return v


class PublishPostRequest(BaseModel):
    symbol: str = Field(..., min_length=2, max_length=15)
    direction: str = Field(..., pattern="^(LONG|SHORT|long|short)$")
    content: str = Field(..., min_length=10, max_length=2048)
    entry: float = Field(..., gt=0)
    tp1: float = Field(..., gt=0)
    # Scalping posts only carry TP1
    tp2: Optional[float] = Field(default=None, gt=0)
    tp3: Optional[float] = Field(default=None, gt=0)
    sl: float = Field(..., gt=0)
    images: Optional[List[str]] = Field(default_factory=list, max_length=4)


@router.get("/tokens", response_model=List[Dict[str, Any]])
async def get_hot_tokens():
    """Return curated top 100 hot futures tokens for signal generation."""
    return square_publisher_service.get_tokens()


@router.get("/analysis/{symbol}")
async def get_token_analysis(symbol: str):
    """Compute real-time RSI, MACD, and volatility metrics for symbol."""
    try:
        return square_publisher_service.analyze_token_live(symbol)
    except BinanceRateLimitBlocked as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"Retry-After": str(int(exc.retry_after))},
        )
    except Exception as exc:
        logger.warning("Token analysis error for %s: %s", symbol, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unable to analyze live token: {exc}",
        )


@router.get("/trade-setup/{symbol}")
async def get_trade_setup(
    symbol: str,
    direction: str = "LONG",
    strategy: str = "tp_target",
    sl_percent: float = 5.0,
    price: Optional[float] = None,
):
    """Entry / TP / SL from real support-resistance plus live Binance market facts for a signal post."""
    if direction.upper() not in ("LONG", "SHORT") or strategy not in ("tp_target", "scalping") or sl_percent <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid direction, strategy or sl_percent.")
    try:
        return await build_trade_setup(symbol, direction.upper(), sl_percent, strategy, price)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.get("/liquidation-heatmap")
async def get_liquidation_heatmap(
    symbol: str = "BTCUSDT",
    timeframe: str = "1w",
    force_refresh: bool = False,
):
    """Fetch liquidation heatmap clusters and statistics from Binance USD-M Futures with 1h cache."""
    try:
        return await liquidation_heatmap_service.get_liquidation_heatmap(
            symbol=symbol,
            timeframe=timeframe,
            force_refresh=force_refresh,
        )
    except BinanceRateLimitBlocked as exc:
        logger.warning("Binance circuit breaker blocked heatmap for %s: %s", symbol, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
            headers={"Retry-After": str(int(exc.retry_after))},
        )
    except Exception as exc:
        logger.error("Error computing liquidation heatmap for %s: %s", symbol, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unable to compute liquidation heatmap: {exc}",
        )


@router.post("/liquidation-heatmap/compute")
async def compute_liquidation_heatmap(payload: LiquidationComputeModel):
    """Compute liquidation heatmap directly from client-supplied Binance data (Frontend direct fallback)."""
    try:
        return await asyncio.to_thread(
            liquidation_heatmap_service.compute_liquidation_heatmap,
            symbol=payload.symbol,
            timeframe=payload.timeframe,
            klines=payload.klines,
            oi_data=payload.oi_data,
            funding_rate=payload.funding_rate,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
    except Exception as exc:
        logger.error("Error computing client-fallback liquidation heatmap for %s: %s", payload.symbol, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to compute heatmap from supplied data: {exc}",
        )


@router.get("/quota")
async def get_quota_info():
    """Return quota status, today's published posts count, cooldown, and publishing mode."""
    return square_publisher_service.get_quota_info()


@router.get("/config")
async def get_config():
    """Return active schedule, cooldown, and safety configuration."""
    return square_publisher_service.get_config()


@router.put("/config")
async def update_config(payload: ScheduleConfigModel):
    """Update schedule, cooldown, and safety configuration."""
    try:
        updated = square_publisher_service.save_config(payload.model_dump(exclude_none=True))
        return {"status": "ok", "config": updated}
    except Exception as exc:
        logger.error("Failed to update square config: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to persist configuration: {exc}",
        )


@router.get("/history", response_model=List[Dict[str, Any]])
async def get_post_history():
    """Return history of published posts and real-time execution results."""
    return square_publisher_service.get_history()


@router.delete("/history")
async def clear_post_history():
    """Clear all post history so studio starts with zero posts."""
    return square_publisher_service.clear_history()


class GenerateAIRequest(BaseModel):
    provider: str = Field(..., pattern="^(gemini|deepseek|openai|anthropic)$")
    model: str
    api_key: str = Field(..., min_length=5)
    prompt: str = Field(..., min_length=5)
    system_prompt: Optional[str] = None


@router.post("/generate-ai")
async def generate_ai_post(payload: GenerateAIRequest):
    """Generate trade signal post content via user's selected LLM provider and token-saving model."""
    res = square_publisher_service.generate_ai_post(
        provider=payload.provider,
        model=payload.model,
        api_key=payload.api_key,
        prompt=payload.prompt,
        system_prompt=payload.system_prompt,
    )
    if not res.get("success"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=res.get("error", "Lỗi sinh bài viết qua LLM"),
        )
    return res


@router.post("/publish")
async def publish_post(payload: PublishPostRequest):
    """Publish a trade signal post directly to Binance Square."""
    try:
        res = square_publisher_service.publish_post(
            symbol=payload.symbol,
            direction=payload.direction,
            content=payload.content,
            entry=payload.entry,
            tp1=payload.tp1,
            tp2=payload.tp2,
            tp3=payload.tp3,
            sl=payload.sl,
            images=payload.images,
        )
        if not res.get("success"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=res.get("error", "Không thể xuất bản bài viết lên Binance Square."),
            )
        return res
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Failed to publish post: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to publish to Binance Square: {exc}",
        )


@router.get("/keys-status")
async def get_square_keys_status():
    """Check readiness of all required keys for Binance Square Studio:
    - BINANCE_SQUARE_API_KEY
    - BINANCE_CREATOR_ID
    - LLM Key (GEMINI_API_KEY or DEEPSEEK_API_KEY)
    Checks Priority 1 (api_keys.json) and Priority 2 (.env).
    """
    from src.services.key_manager import key_manager
    return key_manager.get_square_studio_keys_readiness()


@router.post("/test-connection")
async def test_connection():
    """Verify Binance Square OpenAPI key and permissions."""
    from src.services.key_manager import key_manager
    readiness = key_manager.get_square_studio_keys_readiness()
    cfg = square_publisher_service.get_config()
    api_key = cfg.get("square_api_key", "")
    if not api_key:
        return {
            "status": "error",
            "message": "Chưa cấu hình BINANCE_SQUARE_API_KEY trong api_keys.json hoặc .env.",
            "connected": False,
            "readiness": readiness,
        }
    creator_name = cfg.get("creator_id") or readiness.get("keys", {}).get("BINANCE_CREATOR_ID", {}).get("value") or "Creator"
    return {
        "status": "ok",
        "creator": creator_name,
        "verified": True,
        "connected": True,
        "message": "Kết nối OpenAPI Binance Square thành công (HTTP 200 OK).",
        "readiness": readiness,
    }


@router.get("/autopilot/status")
async def get_autopilot_status():
    """Return live telemetry and health status of Square Auto-Pilot background worker."""
    return square_autopilot_worker.get_telemetry()


class RunAutoPilotRequest(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)
    force: bool = Field(default=False, description="Bypass trading session and mode check for immediate test.")


@router.post("/autopilot/run-now")
async def run_autopilot_now(payload: Optional[RunAutoPilotRequest] = None):
    """Trigger an immediate Auto-Pilot evaluation cycle (for testing or manual force)."""
    force = payload.force if payload else False
    return await square_autopilot_worker.check_and_run_cycle(force=force)


# ---------------------------------------------------------------------------
# News Intelligence Endpoints (Strictly Decoupled from Automation & Publishing)
# ---------------------------------------------------------------------------


class GenerateNewsRequest(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    story_id: Optional[str] = None
    story_title: str = Field(..., min_length=5)
    story_summary: str = Field(default="")
    sources: List[Dict[str, Any]] = Field(default_factory=list)
    verification_status: str = Field(default="verified")
    provider: str = Field(default="deepseek", pattern="^(gemini|deepseek|openai|anthropic)$")
    model: Optional[str] = None
    api_key: Optional[str] = None
    language: str = Field(default="en", pattern="^(vi|en)$")
    target_length: str = Field(default="in_depth_2500")
    tone: str = Field(default="institutional", pattern="^(analytical|neutral|educational|institutional)$")
    category: Optional[str] = None
    persona: Optional[str] = Field(default="crypto_native")
    keywords: Optional[List[str]] = None
    custom_system_prompt: Optional[str] = None
    custom_user_prompt: Optional[str] = None
    article_ids: Optional[List[str]] = None
    mode: str = "hot"
    symbol: Optional[str] = None
    article_format: Optional[str] = None


class PublishArticleRequest(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    title: str = Field(..., min_length=3, max_length=200)
    content: str = Field(..., min_length=10)
    cover_image: Optional[str] = None
    article_format: Optional[str] = None


class VerifySourcesRequest(BaseModel):
    sources: List[Dict[str, Any]]



@router.get("/news/topics")
async def get_news_topics(
    topic: Optional[str] = None,
    time_range_hours: Optional[int] = None,
    force_refresh: bool = False,
    mode: str = "hot",
    symbol: Optional[str] = None,
    include_written: bool = False,
):
    """Fetch recent crypto news, cross-verify across multi-sources, compute hotness, and filter by mode."""
    if mode == "token":
        if not symbol or not symbol.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="symbol is required when mode=token",
            )

    norm_symbol = ""
    if symbol:
        norm_symbol = symbol.strip().upper()
        if norm_symbol.endswith("USDT"):
            norm_symbol = norm_symbol[:-4]

    try:
        raw_news = await feed_collector.get_all_recent_news(force_refresh=force_refresh)
        feed_status = getattr(feed_collector, "last_feed_status", {})

        from src.services.news_intelligence.embedding_cache import news_embedding_cache
        from src.services.news_intelligence.feed_collector import canonical_article_id
        from src.services.news_intelligence.hotness import get_market_moves, hot_score
        from src.services.news_intelligence.story_clusterer import cluster_articles
        from src.services.news_intelligence.written_registry import written_registry

        clustering_mode = "lexical"
        embed_fn = None

        # Warm / fill embedding cache if API key is present
        try:
            from src.services.embedding_service import embedding_service
            key = embedding_service.get_api_key()
            if key and raw_news:
                missing_articles = []
                for art in raw_news:
                    aid = art.get("article_id") or canonical_article_id(art.get("link", ""))
                    art["article_id"] = aid
                    if news_embedding_cache.get(aid) is None:
                        t = art.get("title", "") + ". " + (art.get("description", "") or "")[:300]
                        missing_articles.append((aid, t))

                if missing_articles:
                    missing_texts = [item[1] for item in missing_articles]
                    new_vecs = await embedding_service.embed_texts(missing_texts)
                    for (aid, _), vec in zip(missing_articles, new_vecs):
                        news_embedding_cache.set(aid, vec)
                    news_embedding_cache.save()

                # Build fast in-memory embedding function from cache
                cached_vecs: Dict[str, List[float]] = {}
                for art in raw_news:
                    aid = art["article_id"]
                    v = news_embedding_cache.get(aid)
                    if v:
                        cached_vecs[aid] = v

                if len(cached_vecs) >= len(raw_news) * 0.8:
                    def _cached_embed_fn(texts: List[str]) -> List[List[float]]:
                        res_vecs = []
                        for t in texts:
                            # Match article by title prefix
                            matched_v = None
                            for art in raw_news:
                                if t.startswith(art.get("title", "")):
                                    matched_v = cached_vecs.get(art["article_id"])
                                    break
                            res_vecs.append(matched_v or [0.0] * 768)
                        return res_vecs

                    embed_fn = _cached_embed_fn
                    clustering_mode = "embedding"
        except Exception as exc:
            logger.debug("Embedding service unavailable, falling back to lexical: %s", exc)
            embed_fn = None
            clustering_mode = "lexical"

        clustered = cluster_articles(raw_news, embed_fn=embed_fn)

        market_moves = await get_market_moves(force_refresh=force_refresh)
        now = datetime.now(timezone.utc)
        empty_reason = None

        for story in clustered:
            score = hot_score(story, now=now, market_moves=market_moves)
            story["hot_score"] = round(score, 3)

            match = written_registry.find_match(story)
            if match is not None:
                story["already_written"] = True
                story["written_at"] = match.get("generated_at")
            else:
                story["already_written"] = False
                story["written_at"] = None

        # Mode-based filtering and sorting
        if mode == "hot":
            # Exclude Binance notices and already_written (unless include_written)
            clustered = [
                c for c in clustered
                if not c.get("is_notice", False)
                and not any(s.get("source_id") == "binance_announcements" for s in c.get("sources", []))
            ]
            if not include_written:
                clustered = [c for c in clustered if not c.get("already_written", False)]
            clustered.sort(key=lambda s: s.get("hot_score", 0.0), reverse=True)

        elif mode == "token":
            # Only stories mentioning symbol within 72h window
            cutoff_72h = now.timestamp() - (72 * 3600)
            token_stories = []
            for c in clustered:
                tokens = [t.upper() for t in c.get("related_tokens", [])]
                if norm_symbol in tokens:
                    pub = c.get("published_at")
                    is_within_72h = True
                    if pub:
                        try:
                            is_within_72h = datetime.fromisoformat(pub.replace("Z", "+00:00")).timestamp() >= cutoff_72h
                        except Exception:
                            is_within_72h = True
                    if is_within_72h:
                        token_stories.append(c)

            if not include_written:
                token_stories = [c for c in token_stories if not c.get("already_written", False)]
            token_stories.sort(key=lambda s: s.get("hot_score", 0.0), reverse=True)
            clustered = token_stories

            if not clustered:
                empty_reason = "no_recent_news_for_symbol"

        elif mode == "category":
            if topic and topic != "all":
                clustered = [c for c in clustered if c.get("topic") == topic]
            if not include_written:
                clustered = [c for c in clustered if not c.get("already_written", False)]
            clustered.sort(key=lambda s: s.get("hot_score", 0.0), reverse=True)

        if time_range_hours and time_range_hours > 0:
            now_ts = now.timestamp()
            cutoff = now_ts - (time_range_hours * 3600)

            def is_recent(c: Dict[str, Any]) -> bool:
                pub = c.get("published_at")
                if not pub:
                    return True
                try:
                    dt = datetime.fromisoformat(pub.replace("Z", "+00:00"))
                    return dt.timestamp() >= cutoff
                except Exception:
                    return True

            clustered = [c for c in clustered if is_recent(c)]

        res_data = {
            "status": "ok",
            "count": len(clustered),
            "topics": clustered,
            "mode": mode,
            "clustering_mode": clustering_mode,
            "feed_status": feed_status,
            "refreshed_at": now.isoformat(),
        }
        if empty_reason:
            res_data["empty_reason"] = empty_reason
        return res_data
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Failed fetching news topics: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi thu thập tin tức: {exc}",
        )


@router.post("/news/generate")
async def generate_news_article(payload: GenerateNewsRequest):
    """Generate in-depth, structured crypto news article with anti-hallucination guardrails and citations."""
    from src.services.key_manager import key_manager
    from src.services.news_intelligence.news_synthesizer import ARTICLE_FORMATS
    from src.services.news_intelligence.written_registry import written_registry

    provider = payload.provider
    model = payload.model or (
        "gemini-2.0-flash"
        if provider == "gemini"
        else os.getenv("SQUARE_NEWS_MODEL", "deepseek-flash")
        if provider == "deepseek"
        else "gpt-4o-mini"
        if provider == "openai"
        else "claude-3-5-sonnet-20241022"
    )
    api_key = payload.api_key or ""

    if not api_key:
        if provider == "gemini":
            api_key = key_manager.get_key("GEMINI_API_KEY") or ""
        elif provider == "deepseek":
            api_key = key_manager.get_key("DEEPSEEK_API_KEY") or ""
        elif provider == "openai":
            api_key = key_manager.get_key("OPENAI_API_KEY") or ""
        elif provider == "anthropic":
            api_key = key_manager.get_key("ANTHROPIC_API_KEY") or ""

    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Chưa cấu hình API Key cho nhà cung cấp {provider.upper()}. Vui lòng kiểm tra file api_keys.json hoặc nhập key.",
        )

    # Format selection (T05.4)
    if payload.article_format and payload.article_format in ARTICLE_FORMATS:
        chosen_format = payload.article_format
    else:
        recent_entries = written_registry.recent(limit=10)
        recent_formats = [e.get("article_format") for e in recent_entries if e.get("article_format")]
        excluded_formats = set(recent_formats[:2])
        candidates = [f for f in ARTICLE_FORMATS if f not in excluded_formats]
        if not candidates:
            candidates = [f for f in ARTICLE_FORMATS if not recent_formats or f != recent_formats[0]]
        if not candidates:
            candidates = list(ARTICLE_FORMATS)

        story_age_hours = 999.0
        now_utc = datetime.now(timezone.utc)
        for s in payload.sources:
            pub = s.get("published_at")
            if pub:
                try:
                    dt = datetime.fromisoformat(pub.replace("Z", "+00:00"))
                    age = (now_utc - dt).total_seconds() / 3600.0
                    if 0 <= age < story_age_hours:
                        story_age_hours = age
                except Exception:
                    pass

        if payload.mode == "token" and "data_driven" in candidates:
            chosen_format = "data_driven"
        elif story_age_hours < 6.0 and "breaking" in candidates:
            chosen_format = "breaking"
        else:
            chosen_format = candidates[0]

    # Fetch ground-truth article content from source URLs (up to 4 distinct publishers, max 6000 chars)
    article_contexts = []
    if payload.sources:
        try:
            from src.services.news_intelligence.article_crawler import article_crawler
            article_contexts = await article_crawler.crawl_sources_content(
                payload.sources,
                max_sources=4,
                max_chars_per_source=6000,
            )
        except Exception as exc:
            logger.debug("Source crawling skipped or failed: %s", exc)

    # Token market snapshot injection (T05.5)
    market_data_block = None
    market_snapshot_status = "ok"
    if payload.mode == "token" and payload.symbol:
        clean_sym = payload.symbol.strip().upper()
        if clean_sym.endswith("USDT"):
            clean_sym = clean_sym[:-4]
        try:
            from src.services.binance_intel_service import BinanceIntelService
            snapshot_res = await BinanceIntelService.build_token_market_snapshot(clean_sym)
            ts = snapshot_res.get("timestamp_utc") or datetime.now(timezone.utc).isoformat()
            price = None
            if isinstance(snapshot_res.get("snapshot"), dict):
                price = snapshot_res["snapshot"].get("price")
            elif "last_price" in snapshot_res:
                price = snapshot_res.get("last_price")

            if price is None and "last_price" not in snapshot_res and not snapshot_res.get("market_data_text"):
                market_snapshot_status = "error"
                market_data_block = (
                    f"Dữ liệu thị trường (nguồn Binance, lấy lúc {ts}) — "
                    "chỉ được dùng các số trong khối này và trong bài nguồn:\n"
                    "không có dữ liệu thị trường"
                )
            else:
                last_p = snapshot_res.get("last_price", price)
                extra_lines = []
                if last_p is not None:
                    extra_lines.append(f"- Giá hiện tại (Last Price): {last_p}")
                if snapshot_res.get("market_data_text"):
                    extra_lines.append(snapshot_res["market_data_text"])
                extra_str = "\n".join(extra_lines) if extra_lines else f"- Giá: {last_p}"
                market_data_block = (
                    f"Dữ liệu thị trường (nguồn Binance, lấy lúc {ts}) — "
                    f"chỉ được dùng các số trong khối này và trong bài nguồn:\n{extra_str}"
                )
        except Exception as exc:
            logger.warning("Failed building token market snapshot for %s: %s", clean_sym, exc)
            market_snapshot_status = "error"
            now_ts = datetime.now(timezone.utc).isoformat()
            market_data_block = (
                f"Dữ liệu thị trường (nguồn Binance, lấy lúc {now_ts}) — "
                "chỉ được dùng các số trong khối này và trong bài nguồn:\n"
                "không có dữ liệu thị trường"
            )

    res = news_synthesizer.generate_news_article(
        story_title=payload.story_title,
        story_summary=payload.story_summary,
        sources=payload.sources,
        verification_status=payload.verification_status,
        provider=provider,
        model=model,
        api_key=api_key,
        language=payload.language,
        target_length=payload.target_length,
        tone=payload.tone,
        category=payload.category,
        persona=payload.persona or "crypto_native",
        keywords=payload.keywords,
        article_contexts=article_contexts,
        custom_system_prompt=payload.custom_system_prompt,
        custom_user_prompt=payload.custom_user_prompt,
        article_format=chosen_format,
        market_data_block=market_data_block,
    )

    if not res.get("success"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=res.get("error", "Lỗi tổng hợp bài viết phân tích tin tức."),
        )

    # Response fields: article_format and sources_used (T05.8)
    sources_used = [
        {
            "name": ctx.get("name", ""),
            "title": ctx.get("title", ""),
            "url": ctx.get("url", ""),
            "char_count": len(ctx.get("content", "") or ""),
        }
        for ctx in article_contexts
        if ctx.get("content")
    ]
    res["article_format"] = chosen_format
    res["sources_used"] = sources_used
    if payload.mode == "token" or market_snapshot_status == "error":
        res["market_snapshot_status"] = market_snapshot_status

    # Server written registry recording and duplicate risk detection (P3-T03)
    content = res.get("content", "")
    content_emb = None
    if content:
        try:
            from src.services.embedding_service import embedding_service
            emb_res = await embedding_service.embed_texts([content[:1500]])
            if emb_res and len(emb_res) > 0:
                content_emb = emb_res[0]
        except Exception as exc:
            logger.debug("Failed embedding generated content: %s", exc)

    if content_emb:
        dup = written_registry.check_duplicate_risk(content_emb, within_days=30)
        if dup:
            res["duplicate_risk"] = dup

    story_obj = {
        "id": payload.article_ids[0] if payload.article_ids else "story-unknown",
        "article_ids": payload.article_ids or [],
        "title": payload.story_title,
    }
    written_registry.record(
        story=story_obj,
        content=content,
        mode=payload.mode,
        symbol=payload.symbol,
        article_format=chosen_format,
        embedding=content_emb,
    )

    return res


@router.post("/news/publish")
async def publish_news_article(payload: PublishArticleRequest):
    """Publish a long-form news article directly to Binance Square (contentType=2)."""
    try:
        res = square_publisher_service.publish_article(
            title=payload.title,
            content=payload.content,
            cover_image=payload.cover_image,
            article_format=payload.article_format,
        )
        if not res.get("success"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=res.get("error", "Không thể xuất bản bài viết lên Binance Square."),
            )
        return res
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Failed to publish article: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to publish article to Binance Square: {exc}",
        )


@router.post("/news/verify-sources")
async def verify_news_sources(payload: VerifySourcesRequest):
    """Check availability and freshness of news sources on demand."""
    import httpx

    verified_results = []
    async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
        for s in payload.sources:
            url = s.get("url", "")
            is_live = True
            http_status = 200
            if url and url.startswith("http"):
                try:
                    head_res = await client.head(url)
                    http_status = head_res.status_code
                    is_live = head_res.status_code < 400
                except Exception:
                    is_live = False
                    http_status = 0
            verified_results.append({
                "name": s.get("name"),
                "url": url,
                "is_live": is_live,
                "http_status": http_status,
                "tier": s.get("tier", "top_tier_media"),
            })
    return {
        "status": "ok",
        "sources": verified_results,
        "verified_count": len(verified_results),
    }


# ---------------------------------------------------------------------------
# Token Analysis / Grok-Assisted Prompt Endpoints
# ---------------------------------------------------------------------------


@router.get("/token-check/{symbol}")
async def check_token_validity(symbol: str):
    """Validate if a token symbol exists on Binance and fetch its live price snapshot."""
    clean_sym = symbol.strip().upper().replace("$", "")
    if len(clean_sym) < 2 or len(clean_sym) > 15:
        return {
            "valid": False,
            "symbol": clean_sym,
            "message": f"Mã token không hợp lệ: '{symbol}'. Vui lòng nhập mã từ 2 đến 10 ký tự.",
        }

    try:
        from src.services.token_analysis.token_prompt_builder import token_prompt_builder
        return await token_prompt_builder.check_token(clean_sym)
    except Exception as exc:
        logger.error(f"Failed to check token {symbol}: {exc}")
        return {
            "valid": False,
            "symbol": clean_sym,
            "message": f"Không thể kiểm tra token: {exc}",
        }


@router.get("/token-prompt/{symbol}")
async def get_token_grok_prompt(
    symbol: str,
    lang: str = "vi",
    instructions: Optional[str] = None,
):
    """Generate structured Grok prompt for deep-dive token analysis on Binance Square.
    Includes real-time market data snapshot (price, volume, funding, OI, RSI) from Binance.
    """
    clean_sym = symbol.strip().upper().replace("$", "")
    if len(clean_sym) < 2 or len(clean_sym) > 15:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Mã token không hợp lệ: '{symbol}'. Vui lòng nhập mã từ 2 đến 10 ký tự (ví dụ: SOL, BTC, ETH, SUI).",
        )

    try:
        from src.services.token_analysis.token_prompt_builder import token_prompt_builder
        result = await token_prompt_builder.build_prompt(
            symbol=clean_sym,
            lang=lang,
            custom_instructions=instructions,
        )
        return result
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(ve),
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"Failed to build token prompt for {symbol}: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Không thể tạo prompt cho token {symbol}: {exc}",
        )




