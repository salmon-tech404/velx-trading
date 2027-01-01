"""One prompt template for every language and mode. The LLM narrates; code supplies all numbers."""

from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Optional, Tuple

DEFAULT_MODEL = "deepseek-flash"

MODE_SECTIONS: Dict[str, Dict[bool, List[str]]] = {
    "dual": {
        True: ["market context", "multi-timeframe technicals", "derivatives and positioning", "levels, scenarios and historical analogs"],
        False: ["market breadth and sentiment", "BTC and ETH structure", "derivatives", "upcoming catalysts and risk"],
    },
    "market_only": {
        True: ["market breadth and sentiment", "BTC and ETH structure", "sector rotation and top movers", "upcoming catalysts and risk"],
        False: ["market breadth and sentiment", "BTC and ETH structure", "sector rotation and top movers", "upcoming catalysts and risk"],
    },
    "quant_only": {
        True: ["multi-timeframe technicals", "derivatives and positioning", "historical analogs", "levels and scenarios"],
    },
}

RULES = """Rules (mandatory):
1. Every number you write must come from the FACTS list (or VERDICT / SCENARIOS), written with a dot as decimal separator and no thousands separators, and the bullet must list the ids of those facts in "fact_ids". Large USD amounts may be shortened with K/M/B (e.g. 6.29B). Never write the fact ids themselves (like T41 or M05) in the text.
2. Never invent prices, entries, stops or targets. Scenario levels are given in SCENARIOS; refer to them, do not change them.
3. Explain WHY: connect facts (for example, rising open interest with falling price, or a timeframe disagreeing with another). Do not just restate values.
4. Point out conflicts between timeframes or between technicals and derivatives when they exist.
5. Historical analog statistics describe the past; say so, never present them as a forecast.
6. The verdict and confidence in VERDICT are computed by the quant engine. Explain them; do not override them.
7. Answer the user's actual question in "tldr" (2-3 sentences).
8. No emojis. Write the whole JSON content in {language}.
9. Return ONLY a JSON object with this shape:
{{"tldr": str, "sections": [{{"title": str, "bullets": [{{"text": str, "fact_ids": [str]}}]}}],
  "bull_case": [bullet], "bear_case": [bullet], "watch_next": [bullet], "risk_notes": [bullet]}}
   Use 3-6 sections with 2-6 bullets each."""


def market_model() -> str:
    return os.getenv("MARKET_AI_MODEL", "").strip() or DEFAULT_MODEL


def _fact_lines(sheet: Dict[str, Any]) -> List[str]:
    lines = []
    for f in sheet.get("facts", []):
        unit = f" {f['unit']}" if f.get("unit") else ""
        extra = f" (scheduled {f['scheduled_at']})" if f.get("scheduled_at") else ""
        lines.append(f"{f['id']} | {f['key']} | {f['label']} | {f['value']}{unit}{extra} | {f['source']}")
    return lines


def build_messages(
    query: str,
    mode: str,
    language_name: str,
    sheets: Dict[str, Dict[str, Any]],
    verdict: Dict[str, Any],
    scenarios: Optional[Dict[str, Any]],
    knowledge: Optional[List[Dict[str, Any]]] = None,
    grounding: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[str, str]:
    has_token = "token" in sheets
    sections = MODE_SECTIONS[mode][has_token]
    system = (
        "You are a senior crypto quantitative analyst writing for traders who pay for depth. "
        "You only use the data provided.\n" + RULES.format(language=language_name)
    )
    parts = [f'USER QUESTION: "{query}"', f"MODE: {mode}", "REQUIRED SECTIONS (in this order): " + "; ".join(sections)]
    for name, sheet in sheets.items():
        parts.append(f"FACTS ({name}, generated {sheet.get('generated_at')}):")
        parts.extend(_fact_lines(sheet))
        if sheet.get("missing"):
            parts.append(f"MISSING DATA ({name}): " + ", ".join(sheet["missing"]))
    parts.append("VERDICT: " + json.dumps(verdict, ensure_ascii=False))
    if scenarios:
        parts.append("SCENARIOS: " + json.dumps(scenarios, ensure_ascii=False))
    for g in grounding or []:
        parts.append(f"QUANT PRINCIPLE ({g.get('source', '')}): {g.get('title', '')} - " + "; ".join(g.get("principles", [])))
    for k in knowledge or []:
        snippet = " ".join(str(k.get("content", "")).split())[:300]
        parts.append(f"KNOWLEDGE BASE ({k.get('document_title') or k.get('document_filename')}): {snippet}")
    return system, "\n".join(parts)
