"""Bull / bear trade scenarios computed from fact-sheet levels and ATR (the LLM never sets prices)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from src.services.market_analysis import config
from src.services.market_analysis.fact_sheet import round_price
from src.services.market_analysis.facts import FactIndex


def _targets(entry_edge: float, atr: float, candidates: List[float], direction: int) -> List[float]:
    """Three targets beyond the entry, nearest first.

    Structural levels (pivots, liquidation magnets) are preferred; ATR multiples fill the gaps so
    there are always three distinct targets even when structure is missing or far away.
    """
    def distance(level: float) -> float:
        return (level - entry_edge) * direction

    structural = [c for c in candidates if distance(c) >= config.TARGET_MIN_ATR * atr]
    fills = [entry_edge + direction * k * atr for k in config.TARGET_FILL_ATR]
    merged: List[float] = []
    for level in sorted(structural, key=distance) + sorted(fills, key=distance):
        if all(abs(level - kept) >= config.TARGET_MERGE_ATR * atr for kept in merged):
            merged.append(level)
    extra_k = config.TARGET_FILL_ATR[-1]
    while len(merged) < 3:
        extra_k += 1.5
        merged.append(entry_edge + direction * extra_k * atr)
    return sorted(merged, key=distance)[:3]


def _rr(entry_mid: float, stop: float, targets: List[float]) -> Dict[str, float]:
    risk = abs(entry_mid - stop)
    if risk <= 0:
        return {}
    return {f"tp{i}": round(abs(t - entry_mid) / risk, 2) for i, t in enumerate(targets, 1)}


def _scenario(fx: FactIndex, direction: int) -> Optional[Dict[str, Any]]:
    atr = fx.num("tf.4h.atr")
    trigger_key = "level.resistance.1" if direction > 0 else "level.support.1"
    trigger = fx.num(trigger_key)
    if atr is None or trigger is None or atr <= 0:
        return None
    zone = sorted([trigger, trigger + direction * config.ENTRY_ZONE_ATR * atr])
    stop = trigger - direction * config.STOP_ATR * atr
    # Opposite structural level is a tighter, still-valid stop when it sits between the ATR stop and the entry.
    opposite = fx.num("level.support.1" if direction > 0 else "level.resistance.1")
    if opposite is not None and (opposite - stop) * direction > 0 and (trigger - opposite) * direction > 0:
        stop = opposite
    side = "resistance" if direction > 0 else "support"
    liq_side = "above" if direction > 0 else "below"
    candidates = [v for v in (fx.num(f"level.{side}.2"), fx.num(f"liq.{liq_side}.1"), fx.num(f"liq.{liq_side}.2")) if v is not None]
    entry_edge = zone[1] if direction > 0 else zone[0]
    targets = _targets(entry_edge, atr, candidates, direction)
    entry_mid = (zone[0] + zone[1]) / 2
    used_keys = [trigger_key, "tf.4h.atr", f"level.{side}.2", f"liq.{liq_side}.1"]
    return {
        "direction": "bull" if direction > 0 else "bear",
        "trigger": {"type": "close_above" if direction > 0 else "close_below", "timeframe": "4h", "level": round_price(trigger)},
        "entry_zone": [round_price(zone[0]), round_price(zone[1])],
        "stop_loss": round_price(stop),
        "tp1": round_price(targets[0]),
        "tp2": round_price(targets[1]),
        "tp3": round_price(targets[2]),
        "risk_reward": _rr(entry_mid, stop, targets),
        "invalidation": {"type": "close_below" if direction > 0 else "close_above", "timeframe": "4h", "level": round_price(stop)},
        "fact_ids": fx.id_of(*used_keys),
    }


def build_scenarios(fact_sheet: Dict[str, Any], prefix: str = "") -> Dict[str, Optional[Dict[str, Any]]]:
    fx = FactIndex(fact_sheet, prefix)
    return {"bull": _scenario(fx, 1), "bear": _scenario(fx, -1)}


def scenario_prices(scenarios: Dict[str, Optional[Dict[str, Any]]]) -> List[float]:
    """Every price a scenario contains; the numeric guard accepts these in LLM text."""
    out: List[float] = []
    for sc in scenarios.values():
        if not sc:
            continue
        out += [sc["trigger"]["level"], *sc["entry_zone"], sc["stop_loss"], sc["tp1"], sc["tp2"], sc["tp3"]]
        out += list(sc["risk_reward"].values())
    return out
