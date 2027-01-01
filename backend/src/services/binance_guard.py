"""Binance Rate-Limit & IP-Ban Guard (Circuit Breaker).

Protects against Binance 418 (IP banned) and 429 (Too Many Requests).
When 418 or 429 is received:
- Immediately trips the circuit breaker for Retry-After seconds (default: 300s = 5 minutes).
- Prevents subsequent outbound calls from being sent to Binance, avoiding deeper IP bans.
- Allows services to return stale cache or fail fast with 503 instead of hanging or 500.
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
import time
from typing import Any, Dict, Mapping, Optional, Tuple

import httpx

logger = logging.getLogger(__name__)

DEFAULT_COOLDOWN_SECONDS = 300.0  # 5 minutes default per requirements

_cooldown_until: float = 0.0
_last_reason: str = ""
_last_status_code: int = 0


class BinanceRateLimitBlocked(RuntimeError):
    """Raised when an outbound Binance request is blocked by active cooldown."""

    def __init__(self, message: str, retry_after: float, status_code: int = 418):
        super().__init__(message)
        self.retry_after = retry_after
        self.status_code = status_code


def is_cooling_down() -> Tuple[bool, float, str]:
    """Check if Binance calls are currently paused due to 418/429.

    Returns:
        (is_cooling_down, remaining_seconds, reason_string)
    """
    global _cooldown_until, _last_reason
    now = time.time()
    if now < _cooldown_until:
        return True, _cooldown_until - now, _last_reason
    return False, 0.0, ""


def record_rate_limit(
    status_code: int,
    headers: Optional[Mapping[str, str]] = None,
    detail: str = "",
) -> float:
    """Record a 418 or 429 response, calculate cooldown, and trip the circuit breaker.

    Returns the cooldown duration in seconds.
    """
    global _cooldown_until, _last_reason, _last_status_code

    cooldown = DEFAULT_COOLDOWN_SECONDS
    if headers:
        retry_after_hdr = headers.get("retry-after") or headers.get("Retry-After")
        if retry_after_hdr:
            try:
                cooldown = max(5.0, float(retry_after_hdr))
            except (ValueError, TypeError):
                cooldown = DEFAULT_COOLDOWN_SECONDS

    now = time.time()
    # Prevent duplicate logging if already tripped just now (e.g. by hook + caller)
    already_cooling, remaining, _ = is_cooling_down()
    if already_cooling and remaining > (cooldown - 3.0):
        return remaining

    _cooldown_until = now + cooldown
    _last_status_code = status_code
    desc = "IP Banned (418)" if status_code == 418 else f"Rate Limited ({status_code})"
    if detail:
        clean_detail = detail.strip().replace("\n", " ")[:150]
        desc = f"{desc}: {clean_detail}"
    _last_reason = desc

    cooldown_until_iso = datetime.fromtimestamp(_cooldown_until, timezone.utc).isoformat()
    logger.critical(
        "BINANCE CIRCUIT BREAKER TRIPPED: %s. Pausing all Binance calls for %.0f seconds (until %s).",
        _last_reason,
        cooldown,
        cooldown_until_iso,
    )
    return cooldown


def check_binance_available() -> None:
    """Raise BinanceRateLimitBlocked if currently cooling down."""
    cooling, remaining, reason = is_cooling_down()
    if cooling:
        raise BinanceRateLimitBlocked(
            f"Binance calls paused ({reason}). Retry after {int(remaining)}s.",
            retry_after=remaining,
            status_code=_last_status_code or 418,
        )


def reset_cooldown() -> None:
    """Manual reset (primarily for tests)."""
    global _cooldown_until, _last_reason, _last_status_code
    _cooldown_until = 0.0
    _last_reason = ""
    _last_status_code = 0


# HTTPX event hooks
def hook_check_request(request: httpx.Request) -> None:
    host = request.url.host or ""
    if "binance" in host:
        check_binance_available()


async def async_hook_check_request(request: httpx.Request) -> None:
    hook_check_request(request)


def hook_handle_response(response: httpx.Response) -> None:
    if response.status_code in (418, 429):
        record_rate_limit(response.status_code, response.headers, response.text[:200])


async def async_hook_handle_response(response: httpx.Response) -> None:
    hook_handle_response(response)


def create_binance_client(timeout: float = 8.0, **kwargs: Any) -> httpx.Client:
    """Create an httpx.Client pre-configured with circuit-breaker rate-limit hooks."""
    return httpx.Client(
        timeout=timeout,
        event_hooks={
            "request": [hook_check_request],
            "response": [hook_handle_response],
        },
        **kwargs,
    )


def create_async_binance_client(timeout: float = 12.0, **kwargs: Any) -> httpx.AsyncClient:
    """Create an httpx.AsyncClient pre-configured with circuit-breaker rate-limit hooks."""
    return httpx.AsyncClient(
        timeout=timeout,
        event_hooks={
            "request": [async_hook_check_request],
            "response": [async_hook_handle_response],
        },
        **kwargs,
    )
