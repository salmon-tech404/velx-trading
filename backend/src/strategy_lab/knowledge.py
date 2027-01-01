"""Knowledge repository manager for Strategy Lab strategies, indicators, and rulebooks."""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

# Default knowledge base paths relative to backend root
_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
_DEFAULT_KB_DIR = _BACKEND_DIR / "data" / "knowledge_base"
_DEFAULT_PROMPTS_DIR = _BACKEND_DIR / "data" / "prompts"


def get_knowledge_base_dir() -> Path:
    """Return configured knowledge base directory, falling back to data/knowledge_base."""
    configured = os.getenv("STRATEGY_LAB_KB_DIR", "").strip()
    if configured:
        p = Path(configured)
        if p.exists():
            return p
    return _DEFAULT_KB_DIR


def get_prompts_dir() -> Path:
    """Return configured prompts directory."""
    configured = os.getenv("STRATEGY_LAB_PROMPTS_DIR", "").strip()
    if configured:
        p = Path(configured)
        if p.exists():
            return p
    return _DEFAULT_PROMPTS_DIR


def list_strategies() -> List[Dict[str, Any]]:
    """Enumerate all available strategy definitions in the knowledge base."""
    kb_dir = get_knowledge_base_dir()
    if not kb_dir.exists():
        logger.warning("Knowledge base directory %s does not exist", kb_dir)
        return []

    strategies: List[Dict[str, Any]] = []
    for file_path in sorted(kb_dir.glob("STRAT-*.json")):
        try:
            with open(file_path, "r", encoding="utf-8-sig") as f:
                data = json.load(f)
                strategies.append({
                    "id": data.get("id", file_path.stem),
                    "name": data.get("name", file_path.stem),
                    "category": data.get("category", "General"),
                    "metadata": data.get("metadata", {}),
                    "file_name": file_path.name,
                })
        except Exception as exc:
            logger.warning("Failed to parse strategy file %s: %s", file_path, exc)

    return strategies


def get_strategy_knowledge(strategy_id: Optional[str] = None) -> Dict[str, Any]:
    """Retrieve full strategy rules, indicators, risk management, and post-mortem heuristics.

    Args:
        strategy_id: Strategy identifier e.g. 'STRAT-001', 'KAMA', or None for all.

    Returns:
        Dictionary containing matching strategy definitions and general rules.
    """
    kb_dir = get_knowledge_base_dir()
    if not kb_dir.exists():
        return {
            "version": "2026.09",
            "strategies": [],
            "general_rules": "No knowledge base directory found. Using default quant rules.",
            "note": "Empty knowledge base fallback",
        }

    matched_strategies: List[Dict[str, Any]] = []
    norm_query = (strategy_id or "").strip().lower()

    for file_path in sorted(kb_dir.glob("STRAT-*.json")):
        try:
            with open(file_path, "r", encoding="utf-8-sig") as f:
                strat_data = json.load(f)

            sid = strat_data.get("id", "").lower()
            sname = strat_data.get("name", "").lower()

            if not norm_query or norm_query == "all" or norm_query in sid or norm_query in sname:
                matched_strategies.append(strat_data)
        except Exception as exc:
            logger.warning("Failed to load strategy %s: %s", file_path, exc)

    # If specific strategy queried but not matched by ID, try fuzzy first match or return all
    if norm_query and not matched_strategies:
        all_strats = list_strategies()
        if all_strats:
            first_path = kb_dir / all_strats[0]["file_name"]
            try:
                with open(first_path, "r", encoding="utf-8-sig") as f:
                    matched_strategies.append(json.load(f))
            except Exception:
                pass

    # Read XML summary if present
    xml_content = ""
    xml_path = kb_dir / "trading_knowledge_base.xml"
    if xml_path.exists():
        try:
            with open(xml_path, "r", encoding="utf-8-sig") as f:
                xml_content = f.read(4000)  # load primary system definitions
        except Exception as exc:
            logger.warning("Failed to load trading_knowledge_base.xml: %s", exc)

    return {
        "version": "2026.09",
        "strategies": matched_strategies,
        "general_rules_xml_snippet": xml_content,
        "total_strategies": len(matched_strategies),
    }
