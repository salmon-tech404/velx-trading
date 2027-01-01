"""Production-grade sliding-window rate limiter for FastAPI/Starlette.

Defends against:
- Brute-force password guessing on auth endpoints
- DoS / HTTP flood attacks
- Scraper bots hammering market and quant data endpoints
- Resource starvation
"""

from __future__ import annotations

import logging
import threading
import time
from collections import deque
from typing import Dict, Tuple
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

logger = logging.getLogger(__name__)

# Configuration: (max_requests, window_seconds, human_error_msg)
RATE_LIMIT_RULES: Dict[str, Tuple[int, int, str]] = {
    "auth": (
        15,  # 15 requests
        60,  # per 60 seconds
        "Bạn đã gửi quá nhiều yêu cầu xác thực. Vui lòng chờ trước khi thử lại.",
    ),
    "market": (
        120,  # 120 requests
        60,   # per 60 seconds
        "Bạn đang gửi yêu cầu dữ liệu quá nhanh. Vui lòng giảm tần suất truy cập.",
    ),
    "general": (
        200,  # 200 requests
        60,   # per 60 seconds
        "Hệ thống phát hiện tần suất truy cập bất thường. Vui lòng thử lại sau.",
    ),
}


class SlidingWindowRateLimiter:
    """Thread-safe sliding window rate limiter tracking client IP timestamps."""

    def __init__(self):
        # { rule_category: { client_ip: deque([timestamps]) } }
        self._buckets: Dict[str, Dict[str, deque]] = {
            "auth": {},
            "market": {},
            "general": {},
        }
        self._lock = threading.Lock()
        self._last_cleanup = time.time()

    def get_client_ip(self, request: Request) -> str:
        """Extract client IP, taking into account trusted proxy headers."""
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            # First IP in list is original client
            client_ip = forwarded.split(",")[0].strip()
            if client_ip:
                return client_ip
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip.strip()
        if request.client and request.client.host:
            return request.client.host
        return "127.0.0.1"

    def determine_rule_tier(self, path: str) -> str:
        """Map request path to corresponding protection tier."""
        p = path.lower()
        if p.startswith("/api/auth/"):
            # Sensitive auth routes
            return "auth"
        elif p.startswith("/api/futures/") or p.startswith("/api/radar/") or p.startswith("/api/live/"):
            # High-throughput market data
            return "market"
        elif p.startswith("/api/"):
            # All other API routes
            return "general"
        return "exempt"

    def is_allowed(self, client_ip: str, tier: str) -> Tuple[bool, int, int]:
        """Check if request is within allowed rate limit for given tier.

        Returns:
            (is_allowed: bool, remaining_requests: int, retry_after_seconds: int)
        """
        if tier not in RATE_LIMIT_RULES:
            return True, 999, 0

        max_reqs, window_sec, _ = RATE_LIMIT_RULES[tier]
        now = time.time()
        window_start = now - window_sec

        with self._lock:
            # Periodic cleanup every 5 minutes
            if now - self._last_cleanup > 300:
                self._purge_stale(now)
                self._last_cleanup = now

            bucket = self._buckets[tier]
            if client_ip not in bucket:
                bucket[client_ip] = deque()

            timestamps = bucket[client_ip]

            # Remove timestamps outside current sliding window
            while timestamps and timestamps[0] <= window_start:
                timestamps.popleft()

            if len(timestamps) >= max_reqs:
                # Rate limit exceeded
                oldest_in_window = timestamps[0]
                retry_after = max(1, int(oldest_in_window + window_sec - now))
                return False, 0, retry_after

            # Allow request and append current timestamp
            timestamps.append(now)
            remaining = max(0, max_reqs - len(timestamps))
            return True, remaining, 0

    def _purge_stale(self, now: float) -> None:
        """Purge empty or inactive IP buckets across all tiers."""
        for tier, rules in RATE_LIMIT_RULES.items():
            _, window_sec, _ = rules
            threshold = now - window_sec - 10
            bucket = self._buckets[tier]
            stale_ips = []
            for ip, ts_deque in bucket.items():
                while ts_deque and ts_deque[0] <= threshold:
                    ts_deque.popleft()
                if not ts_deque:
                    stale_ips.append(ip)
            for ip in stale_ips:
                del bucket[ip]


global_rate_limiter = SlidingWindowRateLimiter()


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Starlette middleware intercepting and throttling requests."""

    async def dispatch(self, request: Request, call_next) -> Response:
        path = request.url.path

        # Ignore static assets, docs and WebSocket handshakes
        if not path.startswith("/api/"):
            return await call_next(request)

        client_ip = global_rate_limiter.get_client_ip(request)

        # In automated test runs using TestClient without custom X-Forwarded-For, bypass rate limiting
        # unless explicitly testing rate limits (e.g. testing with header 'x-test-rate-limit': 'true')
        if client_ip == "testclient" and not request.headers.get("x-test-rate-limit"):
            return await call_next(request)

        tier = global_rate_limiter.determine_rule_tier(path)

        if tier != "exempt":
            allowed, remaining, retry_after = global_rate_limiter.is_allowed(client_ip, tier)
            if not allowed:
                _, _, error_msg = RATE_LIMIT_RULES[tier]
                logger.warning(
                    "Rate limit triggered for IP %s on path %s (tier: %s, retry_after: %ds)",
                    client_ip,
                    path,
                    tier,
                    retry_after,
                )
                headers = {
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(RATE_LIMIT_RULES[tier][0]),
                    "X-RateLimit-Remaining": "0",
                }
                return JSONResponse(
                    status_code=429,
                    content={
                        "success": False,
                        "detail": error_msg,
                        "retry_after": retry_after,
                    },
                    headers=headers,
                )

        response = await call_next(request)
        return response
