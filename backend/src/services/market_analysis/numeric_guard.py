"""Reject LLM statements whose numbers do not come from the cited facts.

A bullet passes only if every number in its text matches the value of one of its cited facts
(or an allowed extra such as a scenario price), within 0.5% or the precision the text was
written with. Timeframes ("4h"), labels ("TP1", "EMA20"), indicator periods ("RSI(14)"),
years and small counts ("3 lần", "7 ngày") are not data claims and are skipped.
"""

from __future__ import annotations

import re
from typing import Any, Dict, Iterable, List, Tuple

_NUMBER = re.compile(
    r"(?<![A-Za-z0-9_])(?P<dollar>\$)?(?P<num>[-+−]?\d[\d.,]*\d|[-+−]?\d)"
    r"(?P<suffix>\s?[kKmMbB](?![A-Za-zÀ-ỹ]))?(?P<pct>\s?%)?"
)
_INDICATOR_BEFORE = re.compile(r"(RSI|EMA|SMA|MA|ATR|ADX|MACD|BB|ER)\s*\(?\s*$", re.IGNORECASE)
_MULTIPLIER = {"k": 1e3, "m": 1e6, "b": 1e9}
_DATE = re.compile(r"(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)")
_TIME = re.compile(r"(?<![\d:])(\d{1,2}):(\d{2})(?![\d:])")
_SMALL_COUNT_MAX = 31


def _interpretations(token: str) -> List[Tuple[float, int]]:
    """Possible (value, decimals) readings of a number written with '.' and/or ',' separators."""
    sign = -1.0 if token[0] in "-−" else 1.0
    body = token.lstrip("+-−")
    readings: List[Tuple[str, int]] = []
    if "," in body and "." in body:
        if body.rfind(".") > body.rfind(","):
            clean = body.replace(",", "")
        else:
            clean = body.replace(".", "").replace(",", ".")
        readings.append((clean, len(clean.split(".")[1]) if "." in clean else 0))
    elif "," in body or "." in body:
        sep = "," if "," in body else "."
        if re.fullmatch(rf"\d{{1,3}}(\{sep}\d{{3}})+", body):
            readings.append((body.replace(sep, ""), 0))
        if body.count(sep) == 1:
            dec = body.replace(sep, ".")
            readings.append((dec, len(dec.split(".")[1])))
    else:
        readings.append((body, 0))
    out = []
    for text, decimals in readings:
        try:
            out.append((sign * float(text), decimals))
        except ValueError:
            continue
    return out


def _is_label_or_count(text: str, match: re.Match) -> bool:
    end = match.end()
    if end < len(text) and re.match(r"[A-Za-zÀ-ỹ]", text[end]) and not match.group("suffix"):
        return True  # 4h, 7d, 2x
    if (match.group("suffix") or "").strip() == "m" and not match.group("dollar"):
        return True  # lower-case m is minutes ("15m"); millions are written "M"
    if match.group("dollar") or match.group("pct") or match.group("suffix"):
        return False
    raw = match.group("num")
    if _INDICATOR_BEFORE.search(text[: match.start()]):
        return True
    if re.fullmatch(r"\d+", raw):
        value = int(raw)
        if value <= _SMALL_COUNT_MAX or 1900 <= value <= 2100:
            return True
    if match.start() > 0 and text[match.start() - 1] == "/" or end < len(text) and text[end] == "/":
        return True  # dates like 8/10
    return False


def _matches(readings: List[Tuple[float, int]], multiplier: float, allowed: Iterable[float]) -> bool:
    allowed = list(allowed)
    for value, decimals in readings:
        candidate = abs(value * multiplier)
        for ref in allowed:
            ref_abs = abs(ref)
            tolerance = max(0.005 * ref_abs, 0.5 * (10 ** -decimals) * multiplier)
            if abs(candidate - ref_abs) <= tolerance:
                return True
    return False


def _unverified_datetimes(text: str, facts_by_id: Dict[str, Dict[str, Any]]) -> List[str]:
    """Dates (YYYY-MM-DD) and clock times (HH:MM) must come from a cited fact's timestamps."""
    stamps = " ".join(str(f.get(k) or "") for f in facts_by_id.values() for k in ("scheduled_at", "as_of", "value"))
    dates = {m.group(0) for m in _DATE.finditer(stamps)}
    times = {f"{int(m.group(1)):02d}:{m.group(2)}" for m in re.finditer(r"T(\d{2}):(\d{2})", stamps)}
    bad = [m.group(0) for m in _DATE.finditer(text) if m.group(0) not in dates]
    bad += [m.group(0) for m in _TIME.finditer(text) if f"{int(m.group(1)):02d}:{m.group(2)}" not in times]
    return bad


def verify_bullet(text: str, facts_by_id: Dict[str, Dict[str, Any]], allowed_extra: List[float]) -> List[str]:
    """Numbers, dates and times in `text` that match neither a cited fact nor an allowed extra."""
    allowed: List[float] = list(allowed_extra)
    for fact in facts_by_id.values():
        value = fact.get("value")
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            allowed.append(float(value))
        # Thresholds that are part of a fact's definition ("pairs up more than 5%") may be quoted.
        for m in _NUMBER.finditer(str(fact.get("label", ""))):
            allowed.extend(v for v, _ in _interpretations(m.group("num")))
    unverified: List[str] = _unverified_datetimes(text, facts_by_id)
    # Digits that belong to a date or time were judged above; do not re-check them as numbers.
    masked = _TIME.sub(lambda m: " " * len(m.group(0)), _DATE.sub(lambda m: " " * len(m.group(0)), text))
    for match in _NUMBER.finditer(masked):
        if _is_label_or_count(masked, match):
            continue
        suffix = (match.group("suffix") or "").strip().lower()
        readings = _interpretations(match.group("num").rstrip(".,"))
        if not readings or not _matches(readings, _MULTIPLIER.get(suffix, 1.0), allowed):
            unverified.append(match.group(0).strip())
    return unverified
