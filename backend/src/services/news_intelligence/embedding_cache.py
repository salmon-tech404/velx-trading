"""Persistent JSON embedding cache for news articles.

Stores {article_id: [float, ...]} with a FIFO capacity limit of 3000 items and atomic writes.
"""

from __future__ import annotations

import json
import logging
import os
import threading
from collections import OrderedDict
from pathlib import Path
from typing import Dict, List, Optional

from src.services.news_intelligence.news_config import EMBEDDING_CACHE_LIMIT

logger = logging.getLogger(__name__)

DEFAULT_CACHE_PATH = Path(__file__).resolve().parents[3] / "data" / "news_embedding_cache.json"


class NewsEmbeddingCache:
    """Thread-safe, atomic JSON cache for article embedding vectors."""

    def __init__(self, cache_path: Optional[Path] = None, max_entries: int = EMBEDDING_CACHE_LIMIT):
        self.path = cache_path or DEFAULT_CACHE_PATH
        self.max_entries = max_entries
        self._lock = threading.Lock()
        self._cache: OrderedDict[str, List[float]] = OrderedDict()
        self._load()

    def _load(self) -> None:
        if not self.path.exists():
            return
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                for k, v in data.items():
                    if isinstance(v, list):
                        self._cache[k] = v
        except Exception as exc:
            logger.warning("Failed loading news embedding cache from %s: %s", self.path, exc)

    def get(self, article_id: str) -> Optional[List[float]]:
        with self._lock:
            return self._cache.get(article_id)

    def get_many(self, article_ids: List[str]) -> Dict[str, List[float]]:
        with self._lock:
            return {aid: self._cache[aid] for aid in article_ids if aid in self._cache}

    def set(self, article_id: str, embedding: List[float]) -> None:
        with self._lock:
            self._cache[article_id] = embedding
            self._evict_if_needed()

    def set_many(self, items: Dict[str, List[float]]) -> None:
        with self._lock:
            for aid, vec in items.items():
                self._cache[aid] = vec
            self._evict_if_needed()

    def _evict_if_needed(self) -> None:
        while len(self._cache) > self.max_entries:
            self._cache.popitem(last=False)

    def save(self) -> None:
        with self._lock:
            self._evict_if_needed()
            data_to_save = dict(self._cache)

        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp_file = self.path.with_suffix(".tmp")
        try:
            tmp_file.write_text(json.dumps(data_to_save), encoding="utf-8")
            os.replace(tmp_file, self.path)
        except Exception as exc:
            logger.warning("Failed saving news embedding cache to %s: %s", self.path, exc)
            if tmp_file.exists():
                try:
                    tmp_file.unlink()
                except Exception:
                    pass


news_embedding_cache = NewsEmbeddingCache()
