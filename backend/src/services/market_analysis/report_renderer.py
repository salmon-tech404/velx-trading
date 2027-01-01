"""Deterministic report (when no LLM answer is usable), numeric filtering, and markdown rendering."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from src.services.market_analysis.facts import FactIndex
from src.services.market_analysis.messages import msg
from src.services.market_analysis.numeric_guard import verify_bullet
from src.services.market_analysis.report_schema import Bullet, Report, Section

LOW_QUALITY_REMOVED_SHARE = 0.30


def _b(text: str, *fact_ids: str) -> Bullet:
    return Bullet(text=text, fact_ids=[f for f in fact_ids if f])


def _id(fx: FactIndex, key: str) -> str:
    ids = fx.id_of(key)
    return ids[0] if ids else ""


def _tf_bullets(fx: FactIndex, lang: str, tfs=("15m", "1h", "4h", "1d")) -> List[Bullet]:
    out = []
    for tf in tfs:
        regime, r, a = fx.text(f"tf.{tf}.regime"), fx.num(f"tf.{tf}.rsi"), fx.num(f"tf.{tf}.adx")
        if regime is None or r is None or a is None:
            continue
        out.append(_b(msg(lang, "tpl.tf", tf=tf, regime=msg(lang, f"regime.{regime}"), rsi=r, adx=a),
                      _id(fx, f"tf.{tf}.regime"), _id(fx, f"tf.{tf}.rsi"), _id(fx, f"tf.{tf}.adx")))
    bull, bear = fx.num("confluence.bull_count"), fx.num("confluence.bear_count")
    if bull is not None and bear is not None:
        out.append(_b(msg(lang, "tpl.confluence", bull=int(bull), bear=int(bear)),
                      _id(fx, "confluence.bull_count"), _id(fx, "confluence.bear_count")))
    return out


def _level_bullets(fx: FactIndex, lang: str) -> List[Bullet]:
    out = []
    for side in ("support", "resistance"):
        for n in (1, 2):
            value, dist = fx.num(f"level.{side}.{n}"), fx.num(f"level.{side}.{n}.distance_pct")
            if value is None or dist is None:
                continue
            out.append(_b(msg(lang, f"tpl.{side}", n=n, value=value, dist=abs(dist) if side == "resistance" else dist),
                          _id(fx, f"level.{side}.{n}"), _id(fx, f"level.{side}.{n}.distance_pct")))
    for side in ("above", "below"):
        value, dist = fx.num(f"liq.{side}.1"), fx.num(f"liq.{side}.1.distance_pct")
        if value is not None and dist is not None:
            out.append(_b(msg(lang, "tpl.liq", side=msg(lang, f"side.{side}"), value=value, dist=dist), _id(fx, f"liq.{side}.1"), _id(fx, f"liq.{side}.1.distance_pct")))
    return out


def _deriv_bullets(fx: FactIndex, lang: str) -> List[Bullet]:
    out = []
    now, avg = fx.num("deriv.funding_now_pct"), fx.num("deriv.funding_avg7d_pct")
    if now is not None and avg is not None:
        out.append(_b(msg(lang, "tpl.funding", now=now, avg=avg), _id(fx, "deriv.funding_now_pct"), _id(fx, "deriv.funding_avg7d_pct")))
    d24, d7 = fx.num("deriv.oi_change_24h_pct"), fx.num("deriv.oi_change_7d_pct")
    if d24 is not None and d7 is not None:
        out.append(_b(msg(lang, "tpl.oi", d24=d24, d7=d7), _id(fx, "deriv.oi_change_24h_pct"), _id(fx, "deriv.oi_change_7d_pct")))
    top = fx.num("deriv.top_trader_long_ratio")
    if top is not None:
        out.append(_b(msg(lang, "tpl.top_trader", value=top), _id(fx, "deriv.top_trader_long_ratio")))
    return out


def _analog_bullets(fx: FactIndex, lang: str) -> List[Bullet]:
    n = fx.num("analog.1d.n")
    if n is None:
        return []
    pos, median = fx.num("analog.1d.h3d.pct_positive"), fx.num("analog.1d.h3d.median_pct")
    if pos is None or median is None:
        return [_b(msg(lang, "tpl.analog_insufficient", n=int(n)), _id(fx, "analog.1d.n"))]
    return [_b(msg(lang, "tpl.analog", n=int(n), pos=pos, median=median),
               _id(fx, "analog.1d.n"), _id(fx, "analog.1d.h3d.pct_positive"), _id(fx, "analog.1d.h3d.median_pct"))]


def _event_bullets(fx: FactIndex, lang: str) -> List[Bullet]:
    out = []
    for fact in fx.with_prefix("event.macro.") + fx.with_prefix("event.crypto."):
        out.append(_b(msg(lang, "tpl.event", name=fact.get("label") or fact["value"], when=fact.get("scheduled_at") or ""), fact["id"]))
    return out


def _market_bullets(fx: FactIndex, lang: str) -> List[Bullet]:
    out = []
    pct = fx.num("market.breadth.gainers_pct")
    if pct is not None:
        out.append(_b(msg(lang, "tpl.breadth", pct=pct), _id(fx, "market.breadth.gainers_pct")))
    fg = fx.num("market.fear_greed")
    if fg is not None:
        out.append(_b(msg(lang, "tpl.fear_greed", value=int(fg)), _id(fx, "market.fear_greed")))
    dom, change = fx.num("market.btc_dominance_pct"), fx.num("market.total_mcap_change_24h_pct")
    if dom is not None and change is not None:
        out.append(_b(msg(lang, "tpl.dominance", value=dom, change=change), _id(fx, "market.btc_dominance_pct"), _id(fx, "market.total_mcap_change_24h_pct")))
    return out


def _major_bullets(market_fx: FactIndex, lang: str) -> List[Bullet]:
    out = []
    for asset in ("btc", "eth"):
        regime, r = market_fx.text(f"{asset}.tf.1d.regime"), market_fx.num(f"{asset}.tf.1d.rsi")
        if regime is None or r is None:
            continue
        out.append(_b(msg(lang, "tpl.major", asset=asset.upper(), regime=msg(lang, f"regime.{regime}"), rsi=r),
                      _id(market_fx, f"{asset}.tf.1d.regime"), _id(market_fx, f"{asset}.tf.1d.rsi")))
    return out


def deterministic_report(sheets: Dict[str, Dict[str, Any]], verdict: Dict[str, Any], lang: str, symbol: Optional[str]) -> Report:
    """Report built only from fact values and message templates (every number is a fact)."""
    sections: List[Section] = []

    def add(key: str, bullets: List[Bullet]) -> None:
        if bullets:
            sections.append(Section(title=msg(lang, key), bullets=bullets))

    total_facts = sum(len(s.get("facts", [])) for s in sheets.values())
    if "market" in sheets:
        mfx = FactIndex(sheets["market"])
        add("section.market", _market_bullets(mfx, lang))
        add("section.majors", _major_bullets(mfx, lang))
    if "token" in sheets:
        tfx = FactIndex(sheets["token"])
        add("section.trend", _tf_bullets(tfx, lang))
        add("section.levels", _level_bullets(tfx, lang))
        add("section.derivatives", _deriv_bullets(tfx, lang))
        add("section.analogs", _analog_bullets(tfx, lang))
        add("section.events", _event_bullets(tfx, lang))
    elif "market" in sheets:
        add("section.events", _event_bullets(FactIndex(sheets["market"]), lang))
    if not sections:
        sections.append(Section(title=msg(lang, "heading.verdict"), bullets=[]))
    verdict_word = msg(lang, f"verdict.{verdict['verdict']}")
    if symbol:
        tldr = msg(lang, "tpl.tldr", symbol=symbol, verdict=verdict_word, confidence=verdict["confidence"], n=total_facts)
    else:
        tldr = msg(lang, "tpl.tldr_market", verdict=verdict_word, confidence=verdict["confidence"], n=total_facts)
    return Report(tldr=tldr, sections=sections)


def filter_report(report: Report, facts_by_id: Dict[str, Dict[str, Any]], allowed_extra: List[float]) -> Dict[str, Any]:
    """Drop bullets with numbers that are not backed by their cited facts; return report + quality."""
    removed: List[Dict[str, Any]] = []
    total = 0

    def keep(bullets: List[Bullet]) -> List[Bullet]:
        nonlocal total
        kept = []
        for b in bullets:
            total += 1
            cited = {fid: facts_by_id[fid] for fid in b.fact_ids if fid in facts_by_id}
            bad = verify_bullet(b.text, cited, allowed_extra)
            if bad:
                removed.append({"text": b.text, "unverified_numbers": bad})
            else:
                kept.append(b)
        return kept

    for section in report.sections:
        section.bullets = keep(section.bullets)
    report.sections = [s for s in report.sections if s.bullets]
    report.bull_case = keep(report.bull_case)
    report.bear_case = keep(report.bear_case)
    report.watch_next = keep(report.watch_next)
    report.risk_notes = keep(report.risk_notes)
    tldr_bad = verify_bullet(report.tldr, facts_by_id, allowed_extra)
    status = "low" if total and len(removed) / total > LOW_QUALITY_REMOVED_SHARE else "ok"
    return {"report": report, "removed_bullets": removed, "tldr_unverified": tldr_bad, "bullet_count": total, "status": status}


def to_markdown(report: Report, verdict: Dict[str, Any], scenarios: Optional[Dict[str, Any]], lang: str, removed: int = 0) -> str:
    lines = [f"### {msg(lang, 'heading.tldr')}", report.tldr, ""]
    lines.append(f"**{msg(lang, 'heading.verdict')}**: {msg(lang, 'verdict.' + verdict['verdict'])} ({verdict['confidence']}%)")
    lines.append("")
    for section in report.sections:
        lines.append(f"#### {section.title}")
        lines.extend(f"- {b.text}" for b in section.bullets)
        lines.append("")
    for key, bullets in (("heading.bull_case", report.bull_case), ("heading.bear_case", report.bear_case),
                         ("heading.watch_next", report.watch_next), ("heading.risk_notes", report.risk_notes)):
        if bullets:
            lines.append(f"#### {msg(lang, key)}")
            lines.extend(f"- {b.text}" for b in bullets)
            lines.append("")
    if scenarios and any(scenarios.values()):
        lines.append(f"#### {msg(lang, 'heading.scenarios')}")
        for direction in ("bull", "bear"):
            sc = scenarios.get(direction)
            if sc:
                lines.append("- " + msg(lang, f"tpl.scenario_{direction}", trigger=sc["trigger"]["level"], low=sc["entry_zone"][0],
                                         high=sc["entry_zone"][1], sl=sc["stop_loss"], tp1=sc["tp1"], tp2=sc["tp2"], tp3=sc["tp3"]))
        lines.append("")
    if removed:
        lines.append(f"_{msg(lang, 'tpl.removed', n=removed)}_")
    lines.append(f"_{msg(lang, 'disclaimer')}_")
    return "\n".join(lines)
