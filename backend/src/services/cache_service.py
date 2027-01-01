"""In-memory thread-safe TTL cache for read-heavy configurations and metadata."""

from __future__ import annotations

import threading
import time
from typing import Any, Callable, Dict, Optional, Tuple


class InMemoryTTLCache:
    """Thread-safe in-memory cache with Time-To-Live (TTL)."""

    def __init__(self, default_ttl_seconds: float = 60.0):
        self._default_ttl = default_ttl_seconds
        self._cache: Dict[str, Tuple[Any, float]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> Optional[Any]:
        now = time.monotonic()
        with self._lock:
            item = self._cache.get(key)
            if item is None:
                return None
            val, expires_at = item
            if now > expires_at:
                del self._cache[key]
                return None
            return val

    def set(self, key: str, value: Any, ttl_seconds: Optional[float] = None) -> None:
        ttl = ttl_seconds if ttl_seconds is not None else self._default_ttl
        expires_at = time.monotonic() + ttl
        with self._lock:
            self._cache[key] = (value, expires_at)

    def delete(self, key: str) -> None:
        with self._lock:
            self._cache.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._cache.clear()

    def get_or_set(self, key: str, factory: Callable[[], Any], ttl_seconds: Optional[float] = None) -> Any:
        cached = self.get(key)
        if cached is not None:
            return cached
        val = factory()
        self.set(key, val, ttl_seconds)
        return val


# Global shared cache instances for read-heavy endpoints
config_cache = InMemoryTTLCache(default_ttl_seconds=30.0)
exchange_keys_cache = InMemoryTTLCache(default_ttl_seconds=30.0)
