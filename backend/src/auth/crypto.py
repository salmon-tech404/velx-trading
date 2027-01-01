"""Cryptographic helpers for passwords and sensitive API key encryption.

- Passwords: hashed using bcrypt with salt.
- Binance API Keys / Secrets: encrypted at rest using Fernet (AES-128-CBC + HMAC-SHA256).
"""

from __future__ import annotations

import base64
import hashlib
import os
from typing import Optional
import bcrypt
from cryptography.fernet import Fernet

from src.auth.secret_store import resolve_secret

# Master encryption key: API_ENCRYPTION_KEY, or a key derived from SECRET_KEY if only that is set.
_SECRET_KEY = os.getenv("SECRET_KEY", "")
if _SECRET_KEY and not os.getenv("API_ENCRYPTION_KEY"):
    _ENV_ENCRYPTION_KEY = base64.urlsafe_b64encode(hashlib.sha256(_SECRET_KEY.encode("utf-8")).digest()).decode("utf-8")
else:
    _ENV_ENCRYPTION_KEY = resolve_secret("API_ENCRYPTION_KEY", lambda: Fernet.generate_key().decode("utf-8"))

_fernet = Fernet(_ENV_ENCRYPTION_KEY.encode("utf-8"))


def hash_password(password: str) -> str:
    """Hash a plaintext password with bcrypt (cost factor 12)."""
    pwd_bytes = password.encode("utf-8")
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(pwd_bytes, salt).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def encrypt_secret(plain_text: str) -> str:
    """Encrypt sensitive string (such as Binance API Secret) using Fernet."""
    if not plain_text:
        return ""
    encrypted = _fernet.encrypt(plain_text.encode("utf-8"))
    return encrypted.decode("utf-8")


def decrypt_secret(encrypted_text: str) -> str:
    """Decrypt Fernet-encrypted string."""
    if not encrypted_text:
        return ""
    try:
        decrypted = _fernet.decrypt(encrypted_text.encode("utf-8"))
        return decrypted.decode("utf-8")
    except Exception:
        return ""


def mask_key(key: Optional[str]) -> str:
    """Mask an API key for safe client presentation (e.g. abcd****wxyz)."""
    if not key:
        return ""
    if len(key) <= 8:
        return "****"
    return f"{key[:4]}****{key[-4:]}"
