"""Macroeconomic indicator canonical catalog resolver.

Maps raw provider event titles and countries to standardized canonical keys,
Vietnamese localized names, indicator groups, and cryptocurrency market impact tiers.
"""

from __future__ import annotations

import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Tuple

_CATALOG_PATH = Path(__file__).parent / "indicator_catalog.json"
_CATALOG_DATA: Optional[Dict[str, Any]] = None
_EXACT_MAP: Dict[Tuple[str, str], Dict[str, Any]] = {}
_COMPILED_SPEECH_PATTERNS: List[Tuple[str, re.Pattern, Dict[str, Any]]] = []


def _load_catalog() -> None:
    global _CATALOG_DATA, _EXACT_MAP, _COMPILED_SPEECH_PATTERNS
    if _CATALOG_DATA is not None:
        return

    with open(_CATALOG_PATH, mode="r", encoding="utf-8") as f:
        _CATALOG_DATA = json.load(f)

    _EXACT_MAP = {}
    for entry in _CATALOG_DATA.get("entries", []):
        country = str(entry.get("country", "")).strip().upper()
        res_entry = {
            "canonical_key": entry["canonical_key"],
            "name_vi": entry["name_vi"],
            "group": entry["group"],
            "crypto_tier": entry["crypto_tier"],
        }
        for title in entry.get("titles", []):
            norm_title = " ".join(str(title).split()).lower()
            _EXACT_MAP[(country, norm_title)] = res_entry

    _COMPILED_SPEECH_PATTERNS = []
    for pat in _CATALOG_DATA.get("speech_patterns", []):
        country = str(pat.get("country", "")).strip().upper()
        regex_str = pat["regex"]
        compiled = re.compile(regex_str)
        _COMPILED_SPEECH_PATTERNS.append((country, compiled, pat))


def resolve_indicator(country: str, title: str) -> Optional[Dict[str, Any]]:
    """Resolve raw (country, title) into canonical indicator metadata.

    Returns:
        dict with keys: canonical_key, name_vi, group, crypto_tier; or None if not found.
    """
    _load_catalog()

    c = (country or "").strip().upper()
    raw_title = title or ""
    clean_title = " ".join(raw_title.split())
    norm_title = clean_title.lower()

    # 1. Exact match against catalog titles
    exact = _EXACT_MAP.get((c, norm_title))
    if exact is not None:
        return exact

    # 2. Sequential speech pattern matching
    for pat_country, regex, pat_data in _COMPILED_SPEECH_PATTERNS:
        if pat_country and pat_country != c:
            continue
        m = regex.match(clean_title)
        if m:
            matched_name = m.groupdict().get("name", "")
            template = pat_data.get("name_vi_template", "")
            name_vi = template.format(name=matched_name) if template else None
            return {
                "canonical_key": pat_data["canonical_key"],
                "name_vi": name_vi,
                "group": pat_data["group"],
                "crypto_tier": pat_data["crypto_tier"],
            }

    return None
