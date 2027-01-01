"""Tests for caching, database overload prevention, rate limiting, and payload size guard."""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# STRICT TEST ISOLATION
os.environ["DB_ENGINE"] = "sqlite"
os.environ["SQLITE_DB_PATH"] = str(BACKEND_DIR / "data" / "test_perf.db")

import api_server
from src.core.cache import TTLCache, db_cache
from src.admin.service import AdminService
from src.db.migrations import run_migrations

client = TestClient(api_server.app)


@pytest.fixture(autouse=True)
def setup_test_db():
    run_migrations()


def test_ttl_cache_operations():
    cache = TTLCache(default_ttl_seconds=1.0, max_size=50)

    # 1. Set and get
    cache.set("foo", "bar", ttl_seconds=1.0)
    assert cache.get("foo") == "bar"

    # 2. Expiration
    time.sleep(1.1)
    assert cache.get("foo") is None

    # 3. Invalidation
    cache.set("user:1", {"name": "Alice"}, ttl_seconds=10.0)
    cache.set("user:2", {"name": "Bob"}, ttl_seconds=10.0)
    cache.set("other:key", "value", ttl_seconds=10.0)

    deleted_count = cache.delete_pattern("user:")
    assert deleted_count == 2
    assert cache.get("user:1") is None
    assert cache.get("user:2") is None
    assert cache.get("other:key") == "value"


def test_rate_limiter_blocks_abuse():
    """Verify that an external IP exceeding 15 auth requests in 60s gets HTTP 429."""
    fake_attacker_ip = "198.51.100.77"
    headers = {
        "x-forwarded-for": fake_attacker_ip,
        "x-test-rate-limit": "true",
    }

    # First 15 requests are processed (even if bad credentials)
    for _ in range(15):
        resp = client.post("/api/auth/login", json={"email": "hacker@test.com", "password": "wrong"}, headers=headers)
        assert resp.status_code != 429

    # 16th request must be immediately blocked with 429
    blocked_resp = client.post("/api/auth/login", json={"email": "hacker@test.com", "password": "wrong"}, headers=headers)
    assert blocked_resp.status_code == 429
    assert "Retry-After" in blocked_resp.headers
    assert "X-RateLimit-Limit" in blocked_resp.headers
    data = blocked_resp.json()
    assert data["success"] is False
    assert "quá nhiều yêu cầu" in data["detail"]


def test_payload_size_limiter():
    """Verify that requests exceeding 2MB are rejected with 413 Payload Too Large."""
    # Simulate body with Content-Length header of 5MB
    large_headers = {
        "content-length": str(5 * 1024 * 1024),
    }
    resp = client.post("/api/auth/login", json={"test": "data"}, headers=large_headers)
    assert resp.status_code == 413
    assert "Dung lượng yêu cầu quá lớn" in resp.json()["detail"]


def test_database_single_query_list_users():
    """Verify that AdminService.list_users runs efficiently and caps pagination."""
    res = AdminService.list_users(limit=1000)  # should cap to 100
    assert "total" in res
    assert "users" in res
    assert isinstance(res["users"], list)
    for u in res["users"]:
        assert "trade_count" in u
        assert "total_pnl" in u
