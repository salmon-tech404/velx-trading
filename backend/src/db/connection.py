"""Database connection module for Veltrix Trading.

Supports Dual-Engine operations:
- Supabase PostgreSQL (when DATABASE_URL / DIRECT_URL is configured)
- SQLite (local fallback with WAL mode and foreign key enforcement)
"""

from __future__ import annotations

import logging
import os
import re
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator, Optional
import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2.pool import ThreadedConnectionPool

logger = logging.getLogger(__name__)

# Path to local SQLite fallback database
DB_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "vibe_trading.db"

_pg_pool: Optional[ThreadedConnectionPool] = None
_pool_lock = threading.Lock()
_use_postgres: Optional[bool] = None


def get_db_path() -> Path:
    """Return SQLite database file path, ensuring parent directory exists."""
    custom_path = os.getenv("SQLITE_DB_PATH")
    path = Path(custom_path) if custom_path else DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _postgres_required() -> bool:
    """Whether falling back to SQLite is forbidden (production multi-tenant setups)."""
    return os.getenv("DB_REQUIRE_POSTGRES", "").strip().lower() in ("1", "true", "yes")


def _get_postgres_url() -> Optional[str]:
    """Retrieve PostgreSQL connection string, respecting explicit disable flag."""
    if os.getenv("DB_ENGINE", "").lower() == "sqlite":
        if _postgres_required():
            raise RuntimeError("DB_ENGINE=sqlite conflicts with DB_REQUIRE_POSTGRES=true.")
        return None
    url = os.getenv("DATABASE_URL") or os.getenv("DIRECT_URL")
    if not url and _postgres_required():
        raise RuntimeError("DB_REQUIRE_POSTGRES=true but neither DATABASE_URL nor DIRECT_URL is set.")
    return url


def _init_postgres_pool() -> Optional[ThreadedConnectionPool]:
    """Initialize thread-safe PostgreSQL connection pool."""
    global _pg_pool, _use_postgres
    url = _get_postgres_url()
    if not url:
        _use_postgres = False
        return None

    with _pool_lock:
        if _pg_pool is not None:
            return _pg_pool
        try:
            # Create pool with 1 to 10 connections, statement timeout 8000ms, connect timeout 5s
            _pg_pool = ThreadedConnectionPool(
                1,
                10,
                url,
                connect_timeout=5,
                options="-c statement_timeout=8000",
            )
            _use_postgres = True
            logger.info("Connected to Supabase PostgreSQL connection pool with 8s statement_timeout guard.")
            return _pg_pool
        except Exception as exc:
            if _postgres_required():
                logger.critical("PostgreSQL is required but unreachable: %s", exc)
                raise RuntimeError(
                    "DB_REQUIRE_POSTGRES=true but the PostgreSQL pool could not be created. "
                    "Refusing to fall back to SQLite: serving accounts, trades and API keys "
                    "from a second database would silently diverge from production data."
                ) from exc
            # Loud on purpose: a silent downgrade means two databases drift apart.
            logger.error(
                "Failed to connect to PostgreSQL pool, FALLING BACK TO LOCAL SQLITE. "
                "Data written now will NOT reach Supabase. Set DB_REQUIRE_POSTGRES=true "
                "in production to make this fatal instead. Cause: %s",
                exc,
            )
            _use_postgres = False
            return None


class PostgresCompatCursor:
    """Wraps psycopg2 cursor to provide seamless compatibility with SQLite-style calls."""

    def __init__(self, raw_cursor):
        self._cur = raw_cursor

    def execute(self, sql: str, params: Optional[Any] = None):
        # Translate '?' placeholders to '%s'
        pg_sql = sql.replace("?", "%s")
        # Handle SQLite 'COLLATE NOCASE' syntax
        pg_sql = re.sub(r"=\s*%s\s+COLLATE\s+NOCASE", "ILIKE %s", pg_sql, flags=re.IGNORECASE)
        pg_sql = re.sub(r"COLLATE\s+NOCASE", "", pg_sql, flags=re.IGNORECASE)

        if params is not None:
            self._cur.execute(pg_sql, params)
        else:
            self._cur.execute(pg_sql)
        return self

    def executemany(self, sql: str, seq_of_parameters):
        pg_sql = sql.replace("?", "%s")
        self._cur.executemany(pg_sql, seq_of_parameters)
        return self

    def fetchone(self):
        return self._cur.fetchone()

    def fetchall(self):
        return self._cur.fetchall()

    def fetchmany(self, size=None):
        return self._cur.fetchmany(size)

    @property
    def rowcount(self):
        return self._cur.rowcount

    @property
    def description(self):
        return self._cur.description


class PostgresCompatConnection:
    """Wraps a psycopg2 connection to mimic sqlite3.Connection behavior."""

    def __init__(self, raw_conn):
        self._conn = raw_conn

    def execute(self, sql: str, params: Optional[Any] = None):
        cur = self._conn.cursor(cursor_factory=RealDictCursor)
        compat_cur = PostgresCompatCursor(cur)
        compat_cur.execute(sql, params)
        return compat_cur

    def executescript(self, script: str):
        with self._conn.cursor() as cur:
            cur.execute(script)
        return self

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        self._conn.close()


def create_sqlite_connection() -> sqlite3.Connection:
    """Create and configure a fresh SQLite connection."""
    conn = sqlite3.connect(
        str(get_db_path()),
        timeout=30.0,
        detect_types=sqlite3.PARSE_DECLTYPES | sqlite3.PARSE_COLNAMES,
        check_same_thread=False,
    )
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.execute("PRAGMA busy_timeout=10000;")
    return conn


def create_connection():
    """Create connection (alias used in scripts)."""
    if get_active_engine() == "postgres" and _pg_pool is not None:
        return PostgresCompatConnection(_pg_pool.getconn())
    return create_sqlite_connection()


def get_active_engine() -> str:
    """Return active database engine name ('postgres' | 'sqlite')."""
    global _use_postgres
    if _use_postgres is None:
        _init_postgres_pool()
    return "postgres" if _use_postgres else "sqlite"


@contextmanager
def get_db() -> Iterator[Any]:
    """Context manager for obtaining an active database connection.
    
    Automatically handles commit/rollback and yields a connection compatible
    with dict-like column access and .execute(sql, params) semantics.
    """
    global _use_postgres
    if _use_postgres is None:
        _init_postgres_pool()

    if _use_postgres and _pg_pool is not None:
        raw_conn = None
        try:
            raw_conn = _pg_pool.getconn()
            wrapped = PostgresCompatConnection(raw_conn)
            yield wrapped
            wrapped.commit()
        except Exception:
            if raw_conn:
                raw_conn.rollback()
            raise
        finally:
            if raw_conn and _pg_pool:
                _pg_pool.putconn(raw_conn)
    else:
        # Fallback to local SQLite
        conn = create_sqlite_connection()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
