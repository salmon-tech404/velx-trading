"""Server-side Written Registry for Square News.

Tracks published and drafted news stories to prevent duplicate generation.
Stores article IDs, content hash (sha1), and optional embeddings with FIFO capacity (1000)
and atomic file persistence. Full article content is NEVER stored.
"""

from __future__ import annotations

import hashlib
import json
import logging
import math
import os
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.services.news_intelligence.news_config import (
    DUPLICATE_CONTENT_SIMILARITY,
    WRITTEN_REGISTRY_LIMIT,
    WRITTEN_SIMILARITY,
)

logger = logging.getLogger(__name__)

UTC = timezone.utc
DEFAULT_REGISTRY_PATH = Path(__file__).resolve().parents[3] / "data" / "news_written_registry.json"


def _cosine(v1: List[float], v2: List[float]) -> float:
    dot = sum(a * b for a, b in zip(v1, v2))
    norm1 = math.sqrt(sum(a * a for a in v1))
    norm2 = math.sqrt(sum(b * b for b in v2))
    if norm1 <= 0 or norm2 <= 0:
        return 0.0
    return dot / (norm1 * norm2)


def _parse_dt(s: str) -> datetime:
    if not s:
        return datetime(1970, 1, 1, tzinfo=UTC)
    s = s.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=UTC)
        return dt
    except Exception:
        return datetime(1970, 1, 1, tzinfo=UTC)


class WrittenRegistry:
    """Thread-safe, atomic JSON registry for previously generated articles."""

    def __init__(self, path: Optional[Path] = None, max_entries: int = WRITTEN_REGISTRY_LIMIT):
        self.path = Path(path) if path else DEFAULT_REGISTRY_PATH
        self.max_entries = max_entries
        self._lock = threading.Lock()
        self._entries: List[Dict[str, Any]] = []
        self._load()

    def _load(self) -> None:
        if not self.path.exists():
            return
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
            if isinstance(data, list):
                self._entries = data
        except Exception as exc:
            logger.warning("Failed loading written registry from %s: %s", self.path, exc)

    def _save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp_file = self.path.with_suffix(".tmp")
        try:
            tmp_file.write_text(json.dumps(self._entries, ensure_ascii=False, indent=2), encoding="utf-8")
            os.replace(tmp_file, self.path)
        except Exception as exc:
            logger.warning("Failed saving written registry to %s: %s", self.path, exc)
            if tmp_file.exists():
                try:
                    tmp_file.unlink()
                except Exception:
                    pass
            raise

    def record(
        self,
        story: Dict[str, Any],
        content: str,
        mode: str,
        symbol: Optional[str],
        article_format: str,
        embedding: Optional[List[float]] = None,
        now: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Record a generated story in the registry without storing full content."""
        content_hash = hashlib.sha1(content.encode("utf-8")).hexdigest()
        gen_time = (now or datetime.now(UTC)).isoformat()

        entry: Dict[str, Any] = {
            "story_id": story.get("id") or "",
            "article_ids": list(story.get("article_ids") or []),
            "title": story.get("title") or "",
            "mode": mode,
            "symbol": symbol,
            "article_format": article_format,
            "generated_at": gen_time,
            "content_hash": content_hash,
        }
        if embedding is not None:
            entry["content_embedding"] = embedding

        with self._lock:
            self._entries.append(entry)
            if len(self._entries) > self.max_entries:
                self._entries = self._entries[-self.max_entries :]
            self._save()

        return entry

    def find_match(
        self,
        story: Dict[str, Any],
        story_embedding: Optional[List[float]] = None,
        within_days: int = 30,
        now: Optional[datetime] = None,
    ) -> Optional[Dict[str, Any]]:
        """Find matching past entry by article_id overlap or embedding cosine."""
        current_time = now or datetime.now(UTC)
        cutoff = current_time - timedelta(days=within_days)
        target_aids = set(story.get("article_ids") or [])

        with self._lock:
            # Check most recent entries first
            for entry in reversed(self._entries):
                entry_dt = _parse_dt(entry.get("generated_at", ""))
                if entry_dt < cutoff:
                    continue

                entry_aids = set(entry.get("article_ids") or [])
                if target_aids and entry_aids and bool(target_aids.intersection(entry_aids)):
                    return entry

                if story_embedding is not None and entry.get("content_embedding"):
                    cos = _cosine(story_embedding, entry["content_embedding"])
                    if cos >= WRITTEN_SIMILARITY:
                        return entry

        return None

    def check_duplicate_risk(
        self,
        content_embedding: List[float],
        within_days: int = 30,
        now: Optional[datetime] = None,
    ) -> Optional[Dict[str, Any]]:
        """Check if newly generated content is too similar to any entry in past N days."""
        current_time = now or datetime.now(UTC)
        cutoff = current_time - timedelta(days=within_days)

        best_match = None
        best_cos = -1.0

        with self._lock:
            for entry in self._entries:
                entry_dt = _parse_dt(entry.get("generated_at", ""))
                if entry_dt < cutoff:
                    continue

                if entry.get("content_embedding"):
                    cos = _cosine(content_embedding, entry["content_embedding"])
                    if cos >= DUPLICATE_CONTENT_SIMILARITY and cos > best_cos:
                        best_cos = cos
                        best_match = entry

        if best_match is not None:
            return {
                "similar_title": best_match.get("title", ""),
                "similarity": round(float(best_cos), 3),
            }
        return None

    def recent(self, limit: int = 20) -> List[Dict[str, Any]]:
        """Return the most recent N written registry entries."""
        with self._lock:
            return list(reversed(self._entries[-limit:]))


written_registry = WrittenRegistry()
