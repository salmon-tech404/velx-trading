"""Market Search analysis: code computes the facts, verdict and scenarios; the LLM narrates them.

Pipeline: fact sheets (market and/or token) -> deterministic verdict + scenarios -> LLM JSON report
over the fact list -> numeric guard drops statements whose numbers are not backed by cited facts
-> markdown + legacy fields for older clients. Without a usable LLM answer a deterministic report
is built from the same facts, so the user never gets an empty answer.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx
from dotenv import find_dotenv, load_dotenv
from pydantic import ValidationError

from src.knowledge.knowledge_hub import KnowledgeHub
from src.services.binance_intel_service import BinanceIntelService
from src.services.market_analysis import prompt_builder
from src.services.market_analysis.fact_sheet import build_market_fact_sheet, build_token_fact_sheet
from src.services.market_analysis.messages import msg
from src.services.market_analysis.report_renderer import deterministic_report, filter_report, to_markdown
from src.services.market_analysis.report_schema import Report
from src.services.market_analysis.scenarios import build_scenarios, scenario_prices
from src.services.market_analysis.scoring import score_verdict
from src.services.onchain_macro_service import OnChainMacroService
from src.services.social_sentiment_service import SocialSentimentService

load_dotenv(find_dotenv())
logger = logging.getLogger(__name__)

COMMON_SYMBOLS = [
    "BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "AVAX", "SUI", "NEAR",
    "LINK", "PEPE", "SHIB", "DOT", "LTC", "APT", "UNI", "RENDER", "FET", "TAO",
    "WIF", "INJ", "TIA", "SEI", "OP", "ARB", "AAVE", "TON", "FTM", "KAS", "ZEC",
]

SUPPORTED_LANGUAGES: Dict[str, str] = {
    "en": "English",
    "ja": "Japanese",
    "vi": "Vietnamese",
    "zh-CN": "Simplified Chinese",
    "ko": "Korean",
    "de": "German",
    "es": "Spanish",
    "ar": "Arabic",
}

VALID_MODES = ("dual", "market_only", "quant_only")
LLM_MAX_TOKENS = 8000
LLM_TEMPERATURE = 0.3
LLM_TIMEOUT_SECONDS = 45.0
KNOWLEDGE_TIMEOUT_SECONDS = 8.0
# gemini-3.5-flash is deprecated and auto-redirected; use gemini-3.6-flash directly.
GEMINI_DEFAULT_MODEL = "gemini-3.6-flash"


def normalize_lang(lang: Optional[str]) -> str:
    """Normalize language code to supported locales (default: en)."""
    if not lang:
        return "en"
    raw = lang.strip().lower()
    for prefix, code in (("ja", "ja"), ("vi", "vi"), ("zh", "zh-CN"), ("ko", "ko"), ("de", "de"), ("es", "es"), ("ar", "ar")):
        if raw.startswith(prefix):
            return code
    return "en"


def extract_symbol_from_query(query: str) -> Optional[str]:
    """Detect if the query refers to a specific crypto token or general market."""
    clean = query.upper()
    m_pair = re.search(r"\b([A-Z0-9]{2,10})[/_\-]?(USDT|BUSD|USDC)\b", clean)
    if m_pair:
        return f"{m_pair.group(1)}USDT"
    for token in COMMON_SYMBOLS:
        if re.search(rf"\b{token}\b", clean):
            return f"{token}USDT"
    m_token = re.search(r"(?:CON|COIN|TOKEN|MÃ|SYMBOL|CẶP)\s+([A-Z0-9]{2,8})", clean)
    if m_token:
        sym = m_token.group(1)
        return sym if sym.endswith("USDT") else f"{sym}USDT"
    return None


def _reid(sheet: Dict[str, Any], letter: str) -> Dict[str, Any]:
    """Copy of a fact sheet with ids prefixed by `letter` so two sheets can be cited side by side."""
    out = dict(sheet)
    out["facts"] = [{**f, "id": letter + f["id"][1:]} for f in sheet["facts"]]
    return out


class MarketAISynthesisService:
    """Market & token analysis grounded in a deterministic fact sheet."""

    def __init__(self) -> None:
        self.gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.deepseek_key = os.getenv("DEEPSEEK_API_KEY", "").strip()

    # ------------------------------------------------------------------ retrieval context
    def _retrieve_quant_grounding(self, fact_sheet: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Pick quant-literature principles that fit the current state (oversold, trending, crowded...)."""
        terms: List[str] = []
        facts = {f["key"]: f["value"] for f in (fact_sheet or {}).get("facts", [])}
        rsi_4h = facts.get("tf.4h.rsi")
        if isinstance(rsi_4h, (int, float)):
            terms += ["oversold", "mean reversion", "support"] if rsi_4h < 42 else ["overbought", "momentum", "trend following"] if rsi_4h > 58 else []
        regime = facts.get("tf.1d.regime")
        terms += ["trend following", "breakout", "moving average"] if regime == "trending_up" else \
                 ["downtrend", "breakdown", "liquidity sweep"] if regime == "trending_down" else ["market regime", "efficiency ratio", "range"]
        funding = facts.get("deriv.funding_now_pct")
        if isinstance(funding, (int, float)):
            terms += ["short squeeze", "negative funding"] if funding < -0.01 else ["long squeeze", "overheated funding"] if funding > 0.03 else []
        terms += ["ATR", "stop loss", "Kelly criterion", "position sizing", "risk management"]
        try:
            return KnowledgeHub.retrieve_principles_for_state(" ".join(terms), max_pillars=2)
        except Exception as e:
            logger.warning("Quant grounding retrieval failed: %s", e)
            return []

    async def _knowledge_citations(self, query: str) -> List[Dict[str, Any]]:
        try:
            from src.services.embedding_service import embedding_service
            # Runs in parallel with the ~5-8s fact sheet, so a generous timeout costs no latency.
            return await asyncio.wait_for(
                embedding_service.search_similar_chunks(query=query, top_k=4, min_similarity=0.20),
                timeout=KNOWLEDGE_TIMEOUT_SECONDS,
            )
        except Exception as e:
            logger.warning("Knowledge base retrieval failed: %r", e)
            return []

    # ------------------------------------------------------------------ LLM
    async def _deepseek_json(self, system: str, user: str) -> str:
        key = self.deepseek_key or os.getenv("DEEPSEEK_API_KEY", "").strip()
        if not key or key.startswith("sk-your"):
            raise RuntimeError("DeepSeek key not configured")
        base_url = (os.getenv("DEEPSEEK_BASE_URL", "")).rstrip("/")
        if base_url:
            if base_url.endswith("/v1"):
                url = f"{base_url}/chat/completions"
            elif base_url.endswith("/chat/completions"):
                url = base_url
            else:
                url = f"{base_url}/v1/chat/completions" if ("127.0.0.1" in base_url or "localhost" in base_url) else f"{base_url}/chat/completions"
        else:
            url = "https://api.deepseek.com/chat/completions"

        payload = {
            "model": prompt_builder.market_model(),
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "temperature": LLM_TEMPERATURE,
            "max_tokens": LLM_MAX_TOKENS,
            "response_format": {"type": "json_object"},
        }
        if "deepseek.com" in url:
            payload["thinking"] = {"type": "disabled"}

        async with httpx.AsyncClient(timeout=LLM_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, headers={"Authorization": f"Bearer {key}"}, json=payload)
        resp.raise_for_status()
        choice = resp.json()["choices"][0]
        if choice.get("finish_reason") == "length":
            raise RuntimeError("DeepSeek output truncated at max_tokens")
        return choice["message"]["content"]

    async def _gemini_json(self, system: str, user: str) -> str:
        key = self.gemini_key or os.getenv("GEMINI_API_KEY", "").strip()
        if not key or len(key) <= 10 or key.startswith("your_"):
            raise RuntimeError("Gemini key not configured")
        model = os.getenv("GEMINI_MARKET_MODEL", "").strip() or GEMINI_DEFAULT_MODEL
        # Key goes in a header: a key in the query string ends up in exception messages and logs.
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        payload = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"parts": [{"text": user}]}],
            "generationConfig": {
                "temperature": LLM_TEMPERATURE,
                "maxOutputTokens": LLM_MAX_TOKENS,
                "responseMimeType": "application/json",
                "thinkingConfig": {"thinkingLevel": "minimal"},
            },
        }
        async with httpx.AsyncClient(timeout=LLM_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, headers={"x-goog-api-key": key}, json=payload)
        resp.raise_for_status()
        candidate = resp.json()["candidates"][0]
        if candidate.get("finishReason") == "MAX_TOKENS":
            raise RuntimeError("Gemini output truncated at maxOutputTokens")
        return "".join(part.get("text", "") for part in candidate["content"]["parts"] if not part.get("thought"))

    async def _call_llm_report(self, system: str, user: str) -> Tuple[Optional[Report], str]:
        """DeepSeek then Gemini; each gets one retry with the parse error when the JSON is invalid."""
        for engine, call in (("DEEPSEEK", self._deepseek_json), ("GEMINI", self._gemini_json)):
            prompt = user
            for _attempt in range(2):
                try:
                    raw = await call(system, prompt)
                except Exception as e:
                    logger.warning("%s call failed: %s", engine, e)
                    break
                try:
                    return Report.model_validate(json.loads(raw)), engine
                except (json.JSONDecodeError, ValidationError) as e:
                    logger.warning("%s returned an invalid report, retrying: %s", engine, str(e)[:200])
                    prompt = f"{user}\n\nYour previous answer was rejected: {str(e)[:500]}\nReturn valid JSON only."
        return None, "LOCAL_DETERMINISTIC_QUANT"

    # ------------------------------------------------------------------ legacy fields
    @staticmethod
    def _trade_setup(symbol: str, verdict: Dict[str, Any], scenarios: Dict[str, Any], price: Optional[float],
                     degraded: bool, lang: str) -> Optional[Dict[str, Any]]:
        bull, bear = scenarios.get("bull"), scenarios.get("bear")
        if verdict["verdict"] == "BULLISH" and bull:
            sc, bias = bull, "LONG"
        elif verdict["verdict"] == "BEARISH" and bear:
            sc, bias = bear, "SHORT"
        else:
            candidates = [s for s in (bull, bear) if s]
            if not candidates:
                return None
            sc = min(candidates, key=lambda s: abs(s["trigger"]["level"] - price)) if price else candidates[0]
            bias = "WAIT_BREAKOUT" if sc["direction"] == "bull" else "WAIT_BREAKDOWN"
        rr = sc["risk_reward"].get("tp2") or sc["risk_reward"].get("tp1")
        return {
            "symbol": symbol,
            "bias": bias,
            "action_gated": degraded or bias.startswith("WAIT"),
            "entry_zone": f"{sc['entry_zone'][0]} - {sc['entry_zone'][1]}",
            "tp1": sc["tp1"],
            "tp2": sc["tp2"],
            "tp3": sc["tp3"],
            "target_tp": sc["tp1"],
            "stop_loss": sc["stop_loss"],
            "risk_reward": f"1 : {rr}" if rr else None,
            "rationale": msg(lang, f"tpl.rationale_{sc['direction']}", trigger=sc["trigger"]["level"], sl=sc["stop_loss"]),
            "disclaimer": msg(lang, "disclaimer"),
        }

    @staticmethod
    def _integrity(overview: Dict[str, Any], tech: Optional[Dict[str, Any]], futures: Optional[Dict[str, Any]],
                   social: Dict[str, Any], onchain: Dict[str, Any], has_symbol: bool) -> Tuple[Dict[str, str], List[str]]:
        spot_bad = not overview or overview.get("data_integrity") == "DEGRADED" or (
            has_symbol and (not tech or tech.get("data_integrity") == "DEGRADED" or tech.get("status") == "error"))
        fut_bad = has_symbol and (not futures or futures.get("data_integrity") == "DEGRADED")
        integrity = {
            "overall": "DEGRADED" if spot_bad or fut_bad else "HEALTHY",
            "binance_spot": "DEGRADED" if spot_bad else "HEALTHY",
            "binance_futures": "DEGRADED" if fut_bad else "HEALTHY",
            "social_sentiment": (social or {}).get("data_integrity", "DEGRADED"),
            "onchain_macro": (onchain or {}).get("data_integrity", "DEGRADED"),
        }
        details = [name for name, state in integrity.items() if name != "overall" and state != "HEALTHY"]
        return integrity, details

    # ------------------------------------------------------------------ main entry
    async def analyze(self, query: str, symbol: Optional[str] = None, mode: str = "dual", lang: str = "en") -> Dict[str, Any]:
        """Run the grounded analysis for a market-wide or single-token question."""
        if mode not in VALID_MODES:
            raise ValueError(f"Unsupported mode: {mode}")
        started = time.perf_counter()
        norm_lang = normalize_lang(lang)
        extracted = symbol or extract_symbol_from_query(query)
        target = BinanceIntelService.clean_symbol(extracted) if extracted else None

        if mode == "quant_only" and not target:
            return {"status": "needs_symbol", "message_key": "analysis.needsSymbol", "query": query, "mode": mode,
                    "target_symbol": None, "verdict": "NEUTRAL", "confidence_score": 0, "ai_analysis_markdown": "",
                    "data_integrity": {"overall": "HEALTHY"}, "data_integrity_details": []}

        want_market = mode in ("dual", "market_only")
        want_token = target is not None and mode in ("dual", "quant_only")

        async def none() -> None:
            return None

        results = await asyncio.gather(
            build_market_fact_sheet() if want_market else none(),
            build_token_fact_sheet(target) if want_token else none(),
            BinanceIntelService.get_market_overview(),
            SocialSentimentService.get_social_sentiment(target),
            OnChainMacroService.get_onchain_and_macro(target),
            BinanceIntelService.get_futures_intel(target) if target else none(),
            BinanceIntelService.get_technical_metrics(target, interval="15m") if target else none(),
            self._knowledge_citations(query),
            return_exceptions=True,
        )
        market_sheet, token_sheet, overview, social, onchain, futures, tech, knowledge = [
            None if isinstance(r, Exception) else r for r in results
        ]
        for r in results:
            if isinstance(r, Exception):
                logger.warning("Analysis input failed: %s", r)
        fact_ms = int((time.perf_counter() - started) * 1000)

        sheets: Dict[str, Dict[str, Any]] = {}
        if market_sheet:
            sheets["market"] = _reid(market_sheet, "M")
        if token_sheet:
            sheets["token"] = _reid(token_sheet, "T")

        if "token" in sheets:
            verdict = score_verdict(sheets["token"])
            scenarios = build_scenarios(sheets["token"])
        elif "market" in sheets:
            # Market-wide questions take their direction from BTC's own structure.
            verdict = score_verdict(sheets["market"], prefix="btc.")
            scenarios = {"bull": None, "bear": None}
        else:
            verdict = {"verdict": "NEUTRAL", "score": 0.0, "confidence": 5.0, "components": [], "event_risk": None}
            scenarios = {"bull": None, "bear": None}

        grounding = await asyncio.to_thread(self._retrieve_quant_grounding, sheets.get("token") or sheets.get("market"))
        system, user = prompt_builder.build_messages(
            query, mode, SUPPORTED_LANGUAGES.get(norm_lang, "English"), sheets, verdict,
            scenarios if any(scenarios.values()) else None, knowledge or [], grounding,
        )
        llm_started = time.perf_counter()
        report, engine = await self._call_llm_report(system, user) if sheets else (None, "LOCAL_DETERMINISTIC_QUANT")
        llm_ms = int((time.perf_counter() - llm_started) * 1000)

        facts_by_id = {f["id"]: f for s in sheets.values() for f in s["facts"]}
        allowed = scenario_prices(scenarios) + [verdict["confidence"], verdict["score"]]
        allowed += [v for c in verdict["components"] for v in (c["value"], c["weight"])]
        if report is None:
            report = deterministic_report(sheets, verdict, norm_lang, target)
            engine = "LOCAL_DETERMINISTIC_QUANT"
        filtered = filter_report(report, facts_by_id, allowed)
        if not filtered["report"].sections:
            filtered = filter_report(deterministic_report(sheets, verdict, norm_lang, target), facts_by_id, allowed)
            engine = "LOCAL_DETERMINISTIC_QUANT"
        report = filtered["report"]

        integrity, details = self._integrity(overview or {}, tech, futures, social or {}, onchain or {}, bool(target))
        price = (tech or {}).get("current_price")
        trade_setup = self._trade_setup(target, verdict, scenarios, price, integrity["overall"] == "DEGRADED", norm_lang) if target else None
        markdown = to_markdown(report, verdict, scenarios, norm_lang, len(filtered["removed_bullets"]))

        return {
            "status": "ok",
            "query": query,
            "target_symbol": target,
            "mode": mode,
            "verdict": verdict["verdict"],
            "confidence_score": verdict["confidence"],
            "verdict_detail": verdict,
            "scenarios": scenarios,
            "report": report.model_dump(),
            "fact_sheet": sheets,
            "quality": {
                "status": filtered["status"],
                "facts_count": len(facts_by_id),
                "bullet_count": filtered["bullet_count"],
                "removed_bullets": filtered["removed_bullets"],
                "unverified_numbers": filtered["tldr_unverified"],
                "llm_engine": engine,
                "latency_ms": {"fact_sheet": fact_ms, "llm": llm_ms, "total": int((time.perf_counter() - started) * 1000)},
            },
            "data_integrity": integrity,
            "data_integrity_details": details,
            "ai_engine": engine,
            "quant_grounding_citations": grounding,
            "knowledge_citations": knowledge or [],
            "market_regime": (overview or {}).get("market_sentiment"),
            "market_intel": {"overview": overview, "futures": futures},
            "technical_metrics": tech,
            "social_sentiment": social,
            "onchain_macro": onchain,
            "trade_setup": trade_setup,
            "ai_analysis_markdown": markdown,
        }
