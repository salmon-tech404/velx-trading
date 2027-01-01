"""High-performance in-memory TTL cache with thread-safe operations."""

from __future__ import annotations

import functools
import logging
import threading
import time
from typing import Any, Callable, Dict, Optional, Tuple

logger = logging.getLogger(__name__)


class TTLCache:
    """Thread-safe in-memory cache with time-to-live expiration."""

    def __init__(self, default_ttl_seconds: float = 60.0, max_size: int = 1000):
        self.default_ttl = default_ttl_seconds
        self.max_size = max_size
        self._store: Dict[str, Tuple[float, Any]] = {}
        self._lock = threading.RLock()

    def get(self, key: str) -> Optional[Any]:
        """Retrieve value if exists and not expired."""
        with self._lock:
            entry = self._store.get(key)
            if not entry:
                return None
            expiry, value = entry
            if time.time() > expiry:
                del self._store[key]
                return None
            return value

    def set(self, key: str, value: Any, ttl_seconds: Optional[float] = None) -> None:
        """Store value with explicit or default TTL."""
        ttl = ttl_seconds if ttl_seconds is not None else self.default_ttl
        expiry = time.time() + ttl
        with self._lock:
            if len(self._store) >= self.max_size:
                self._evict_expired_or_oldest()
            self._store[key] = (expiry, value)

    def delete(self, key: str) -> bool:
        """Invalidate a specific cache key."""
        with self._lock:
            if key in self._store:
                del self._store[key]
                return True
            return False

    def delete_pattern(self, prefix: str) -> int:
        """Invalidate all keys matching a prefix."""
        with self._lock:
            to_delete = [k for k in self._store if k.startswith(prefix)]
            for k in to_delete:
                del self._store[k]
            return len(to_delete)

    def clear(self) -> None:
        """Clear all cached entries."""
        with self._lock:
            self._store.clear()

    def _evict_expired_or_oldest(self) -> None:
        """Remove expired keys or oldest entry when full."""
        now = time.time()
        expired = [k for k, (exp, _) in self._store.items() if now > exp]
        if expired:
            for k in expired:
                del self._store[k]
            return
        if self._store:
            keys_to_remove = list(self._store.keys())[: max(1, len(self._store) // 10)]
            for k in keys_to_remove:
                del self._store[k]


# Global instance for shared backend caching
db_cache = TTLCache(default_ttl_seconds=30.0, max_size=2000)


def ttl_cached(ttl_seconds: float = 30.0, key_prefix: str = ""):
    """Decorator to cache function results with TTL."""
    def decorator(func: Callable):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            arg_key = f"{func.__name__}:{args}:{sorted(kwargs.items())}"
            cache_key = f"{key_prefix}:{arg_key}" if key_prefix else arg_key
            cached_val = db_cache.get(cache_key)
            if cached_val is not None:
                return cached_val
            res = func(*args, **kwargs)
            if res is not None:
                db_cache.set(cache_key, res, ttl_seconds=ttl_seconds)
            return res
        return wrapper
    return decorator
