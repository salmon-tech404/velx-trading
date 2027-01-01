"""Resolve signing/encryption secrets and first-run admin credentials.

No default secret or password ships in source: a value published in the repository
would let anyone forge admin tokens or decrypt stored exchange keys.
"""

from __future__ import annotations

import os
import secrets
import sys
from pathlib import Path
from typing import Callable, Tuple

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
SECRETS_DIR = BACKEND_DIR / "data" / ".secrets"

# Callers read secrets at import time, possibly before the app loads .env.
load_dotenv(BACKEND_DIR / ".env")


def _uses_shared_database() -> bool:
    """True when encrypted rows and sessions live in a database other hosts can share."""
    if os.getenv("DB_ENGINE", "").strip().lower() == "sqlite":
        return False
    if os.getenv("DB_REQUIRE_POSTGRES", "").strip().lower() in ("1", "true", "yes"):
        return True
    return bool(os.getenv("DATABASE_URL") or os.getenv("DIRECT_URL"))


def resolve_secret(env_name: str, generate: Callable[[], str]) -> str:
    """Return the secret from the environment, or a per-machine generated one.

    With a shared PostgreSQL database the variable is mandatory: a key generated on one
    machine could not read data written by another.
    """
    value = os.getenv(env_name, "").strip()
    if value:
        return value

    if _uses_shared_database():
        raise RuntimeError(
            f"{env_name} is not set. Generate a value and add it to backend/.env "
            "(see the Security section of backend/.env.example)."
        )

    path = SECRETS_DIR / env_name.lower()
    SECRETS_DIR.mkdir(parents=True, exist_ok=True)
    try:
        with open(path, "x", encoding="utf-8") as f:
            f.write(generate())
        os.chmod(path, 0o600)
    except FileExistsError:
        pass
    return path.read_text(encoding="utf-8").strip()


def initial_admin_credentials() -> Tuple[str, str]:
    """Return (email, password) for the administrator created on first run.

    Without ADMIN_PASSWORD a random password is generated and shown once on stderr.
    """
    email = os.getenv("ADMIN_EMAIL", "").strip().lower() or "admin@example.com"
    password = os.getenv("ADMIN_PASSWORD", "").strip()
    if not password:
        password = secrets.token_urlsafe(16)
        print(
            f"\n[setup] Administrator account created: {email}\n"
            f"[setup] Password (shown only once, change it after login): {password}\n",
            file=sys.stderr,
            flush=True,
        )
    return email, password
