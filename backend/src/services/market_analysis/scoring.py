"""Deterministic verdict and confidence from a fact sheet (no LLM, no network).

Each component is a value in [-1, 1] (positive = bullish) with the fact ids that justify it.
Components without data are dropped and the remaining weights are renormalised; missing data
and disagreement between components lower the confidence.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import numpy as np

from src.services.market_analysis import config
from src.services.market_analysis.facts import FactIndex


def _clip(x: float) -> float:
    return float(np.clip(x, -1.0, 1.0))


def _component(name: str, value: Optional[float], fx: FactIndex, *keys: str) -> Optional[Dict[str, Any]]:
    if value is None:
        return None
    return {"name": name, "value": round(value, 3), "weight": config.SCORE_WEIGHTS[name], "reason_fact_ids": fx.id_of(*keys)}


def _trend(fx: FactIndex) -> Optional[Dict[str, Any]]:
    bull, bear = fx.num("confluence.bull_count"), fx.num("confluence.bear_count")
    if bull is None or bear is None:
        return None
    total_tf = sum(1 for tf in ("15m", "1h", "4h", "1d") if fx.text(f"tf.{tf}.regime") is not None) or 1
    return _component("trend", _clip((bull - bear) / total_tf), fx, "confluence.bull_count", "confluence.bear_count")


def _momentum(fx: FactIndex) -> Optional[Dict[str, Any]]:
    parts: List[float] = []
    keys: List[str] = []
    for tf in ("4h", "1d"):
        r = fx.num(f"tf.{tf}.rsi")
        if r is not None:
            parts.append(_clip((r - 50.0) / config.RSI_SCALE))
            keys.append(f"tf.{tf}.rsi")
        m = fx.num(f"tf.{tf}.macd_hist")
        if m is not None:
            parts.append(float(np.sign(m)))
            keys.append(f"tf.{tf}.macd_hist")
    return _component("momentum", float(np.mean(parts)), fx, *keys) if parts else None


def _price_direction(fx: FactIndex) -> Optional[float]:
    change = fx.num("price.change_24h_pct")
    if change is not None:
        return float(np.sign(change))
    close, e20 = fx.num("tf.1d.close"), fx.num("tf.1d.ema20")
    if close is None or e20 is None:
        return None
    return float(np.sign(close - e20))


def _derivatives(fx: FactIndex) -> Optional[Dict[str, Any]]:
    parts: List[float] = []
    keys: List[str] = []
    now, avg = fx.num("deriv.funding_now_pct"), fx.num("deriv.funding_avg7d_pct")
    if now is not None and avg is not None:
        # Funding well above its own 7d mean = crowded longs = contrarian bearish.
        parts.append(_clip(-(now - avg) / config.FUNDING_SCALE_PCT))
        keys += ["deriv.funding_now_pct", "deriv.funding_avg7d_pct"]
    oi, direction = fx.num("deriv.oi_change_24h_pct"), _price_direction(fx)
    if oi is not None and direction is not None:
        # Rising OI confirms the current price direction; falling OI weakens it.
        parts.append(_clip(oi / config.OI_SCALE_PCT) * direction)
        keys += ["deriv.oi_change_24h_pct", "price.change_24h_pct", "tf.1d.close", "tf.1d.ema20"]
    return _component("derivatives", float(np.mean(parts)), fx, *keys) if parts else None


def _positioning(fx: FactIndex) -> Optional[Dict[str, Any]]:
    top = fx.num("deriv.top_trader_long_ratio")
    if top is None:
        return None
    return _component("positioning", _clip((top - 50.0) / config.POSITIONING_SCALE_PCT), fx, "deriv.top_trader_long_ratio")


def _analog(fx: FactIndex) -> Optional[Dict[str, Any]]:
    pos = fx.num("analog.1d.h3d.pct_positive")
    if pos is None:
        return None
    return _component("analog", _clip((pos - 50.0) / config.ANALOG_SCALE_PCT), fx, "analog.1d.n", "analog.1d.h3d.pct_positive")


def _high_impact_event_soon(fx: FactIndex) -> Optional[Dict[str, Any]]:
    ref = datetime.fromisoformat(fx.generated_at.replace("Z", "+00:00")) if fx.generated_at else datetime.now(timezone.utc)
    for fact in fx.with_prefix("event.macro."):
        when = fact.get("scheduled_at")
        if not when or fact.get("impact_level") != "high":
            continue
        hours = (datetime.fromisoformat(str(when).replace("Z", "+00:00")) - ref).total_seconds() / 3600.0
        if 0 <= hours <= config.EVENT_RISK_WINDOW_HOURS:
            return fact
    return None


def score_verdict(fact_sheet: Dict[str, Any], prefix: str = "") -> Dict[str, Any]:
    """BULLISH / BEARISH / NEUTRAL with a 0-100 confidence and the components behind it."""
    fx = FactIndex(fact_sheet, prefix)
    components = [c for c in (_trend(fx), _momentum(fx), _derivatives(fx), _positioning(fx), _analog(fx)) if c]
    if not components:
        return {"verdict": "NEUTRAL", "score": 0.0, "confidence": config.CONFIDENCE_MIN, "components": [], "event_risk": None}

    total_w = sum(c["weight"] for c in components)
    score = sum(c["value"] * c["weight"] for c in components) / total_w
    verdict = "BULLISH" if score >= config.VERDICT_THRESHOLD else "BEARISH" if score <= -config.VERDICT_THRESHOLD else "NEUTRAL"

    strength = min(1.0, abs(score) / config.CONFIDENCE_FULL_SCORE)
    confidence = config.CONFIDENCE_BASE + config.CONFIDENCE_SPAN * strength
    signed = [c for c in components if c["value"] != 0]
    if signed and score != 0:
        agree = sum(1 for c in signed if np.sign(c["value"]) == np.sign(score)) / len(signed)
        confidence *= 0.6 + 0.4 * agree
    coverage = total_w / sum(config.SCORE_WEIGHTS.values())
    confidence *= 0.5 + 0.5 * coverage
    confidence -= min(config.CONFIDENCE_MISSING_PENALTY * len(fx.missing), config.CONFIDENCE_MISSING_PENALTY_CAP)
    event = _high_impact_event_soon(fx)
    if event:
        confidence -= config.CONFIDENCE_EVENT_PENALTY
    confidence = float(np.clip(confidence, config.CONFIDENCE_MIN, config.CONFIDENCE_MAX))

    return {
        "verdict": verdict,
        "score": round(score, 3),
        "confidence": round(confidence, 1),
        "components": components,
        "event_risk": {"fact_id": event["id"], "name": event["value"], "scheduled_at": event.get("scheduled_at")} if event else None,
    }
