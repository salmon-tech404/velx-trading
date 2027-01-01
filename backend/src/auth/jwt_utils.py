"""JWT & session token generation and verification."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import jwt

from src.auth.secret_store import resolve_secret

# Secret key for signing JWT tokens
JWT_SECRET_KEY = resolve_secret("JWT_SECRET_KEY", lambda: secrets.token_urlsafe(48))
JWT_ALGORITHM = "HS256"

# Token lifespans: 4 hours for access token, 7 days for refresh token
ACCESS_TOKEN_EXPIRE_MINUTES = 240  # 4 hours (240 minutes)
REFRESH_TOKEN_EXPIRE_DAYS = 7     # 7 days


def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Create a short-lived signed JWT access token."""
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "iat": now})
    return jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decode and validate a JWT access token."""
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        return payload
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        return None


def generate_random_token(length: int = 48) -> str:
    """Generate a secure, high-entropy random URL-safe token."""
    return secrets.token_urlsafe(length)


def hash_token(raw_token: str) -> str:
    """Compute SHA-256 hex digest of a token for safe indexing in the database."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
