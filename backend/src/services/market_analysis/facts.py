"""Read-only access to a fact sheet by key (shared by scoring, scenarios, prompts and renderers)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional


class FactIndex:
    def __init__(self, fact_sheet: Dict[str, Any], prefix: str = "") -> None:
        self._by_key: Dict[str, Dict[str, Any]] = {}
        for fact in fact_sheet.get("facts", []):
            key = fact["key"]
            if prefix:
                if not key.startswith(prefix):
                    continue
                key = key[len(prefix):]
            self._by_key[key] = fact
        self.missing: List[str] = list(fact_sheet.get("missing", []))
        self.generated_at: Optional[str] = fact_sheet.get("generated_at")

    def num(self, key: str) -> Optional[float]:
        fact = self._by_key.get(key)
        if fact is None or isinstance(fact["value"], (str, bool)):
            return None
        return float(fact["value"])

    def text(self, key: str) -> Optional[str]:
        fact = self._by_key.get(key)
        return str(fact["value"]) if fact is not None else None

    def fact(self, key: str) -> Optional[Dict[str, Any]]:
        return self._by_key.get(key)

    def id_of(self, *keys: str) -> List[str]:
        return [self._by_key[k]["id"] for k in keys if k in self._by_key]

    def with_prefix(self, prefix: str) -> List[Dict[str, Any]]:
        return [f for k, f in self._by_key.items() if k.startswith(prefix)]
