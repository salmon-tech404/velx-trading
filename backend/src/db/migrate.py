"""Professional Versioned Database Migration Engine for Veltrix Trading.

Features:
- Discovers and executes numbered .sql migration files in backend/migrations/
- Tracks applied migrations in the schema_migrations table
- Supports commands: 'up', 'status', 'new <name>'
- Compatible with Supabase PostgreSQL and SQLite fallback
"""

from __future__ import annotations

import argparse
import logging
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Set, Tuple
from dotenv import load_dotenv

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("migration_engine")

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
MIGRATIONS_DIR = BACKEND_DIR / "migrations"
DOTENV_PATH = BACKEND_DIR / ".env"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(DOTENV_PATH)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_db_connection():
    """Obtain direct database connection for running migrations."""
    from src.db.connection import get_active_engine
    engine = get_active_engine()
    if engine == "postgres":
        import psycopg2
        url = os.getenv("DIRECT_URL") or os.getenv("DATABASE_URL")
        return psycopg2.connect(url, connect_timeout=15)
    else:
        import sqlite3
        from src.db.connection import get_db_path
        conn = sqlite3.connect(str(get_db_path()), timeout=30.0)
        conn.row_factory = sqlite3.Row
        return conn


def ensure_migrations_table(conn) -> None:
    """Ensure the schema_migrations tracking table exists."""
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                applied_at TEXT NOT NULL
            );
            """
        )
    conn.commit()


def get_applied_migrations(conn) -> Dict[int, Dict[str, str]]:
    """Retrieve mapping of applied migration versions: {version: {'name': name, 'applied_at': applied_at}}."""
    ensure_migrations_table(conn)
    with conn.cursor() as cur:
        cur.execute("SELECT version, name, applied_at FROM schema_migrations ORDER BY version ASC;")
        rows = cur.fetchall()
        # Handle dict or tuple rows
        res = {}
        for r in rows:
            v = r[0] if isinstance(r, (tuple, list)) else r["version"]
            name = r[1] if isinstance(r, (tuple, list)) else r["name"]
            applied_at = r[2] if isinstance(r, (tuple, list)) else r["applied_at"]
            res[int(v)] = {"name": name, "applied_at": applied_at}
        return res


def get_migration_files() -> List[Tuple[int, str, Path]]:
    """List and sort all .sql migration files in backend/migrations/."""
    if not MIGRATIONS_DIR.exists():
        MIGRATIONS_DIR.mkdir(parents=True, exist_ok=True)
        return []

    files = []
    pattern = re.compile(r"^(\d+)_([a-zA-Z0-9_\-]+)\.sql$")
    for f in MIGRATIONS_DIR.glob("*.sql"):
        match = pattern.match(f.name)
        if match:
            version = int(match.group(1))
            name = match.group(2)
            files.append((version, name, f))

    return sorted(files, key=lambda x: x[0])


def apply_migration_file(conn, version: int, name: str, filepath: Path) -> None:
    """Execute a single migration file within a database transaction."""
    logger.info("Applying migration %04d: %s...", version, filepath.name)
    with open(filepath, "r", encoding="utf-8") as f:
        sql_content = f.read()

    with conn.cursor() as cur:
        cur.execute(sql_content)
        cur.execute(
            """
            INSERT INTO schema_migrations (version, name, applied_at)
            VALUES (%s, %s, %s)
            ON CONFLICT (version) DO UPDATE SET name = EXCLUDED.name, applied_at = EXCLUDED.applied_at;
            """,
            (version, filepath.name, utc_now()),
        )
    conn.commit()
    logger.info("✓ Applied migration %04d (%s) successfully.", version, filepath.name)


def run_migrations(conn = None) -> int:
    """Scan and apply all pending migrations."""
    close_when_done = False
    if conn is None:
        conn = get_db_connection()
        close_when_done = True

    try:
        ensure_migrations_table(conn)
        applied = get_applied_migrations(conn)
        files = get_migration_files()

        pending = [f for f in files if f[0] not in applied]
        if not pending:
            logger.info("Database is fully up to date. No pending migrations (Total: %d).", len(applied))
            return 0

        logger.info("Found %d pending migration(s) to apply.", len(pending))
        applied_count = 0
        for version, name, filepath in pending:
            apply_migration_file(conn, version, name, filepath)
            applied_count += 1

        logger.info("🚀 Successfully applied %d migration(s).", applied_count)
        return applied_count
    finally:
        if close_when_done:
            conn.close()


def show_status() -> None:
    """Display migration history and pending status."""
    conn = get_db_connection()
    try:
        ensure_migrations_table(conn)
        applied = get_applied_migrations(conn)
        files = get_migration_files()

        print("\n" + "=" * 75)
        print("📋 VELTRIX TRADING DATABASE MIGRATION STATUS")
        print("=" * 75)
        print(f" {'Ver':<6} | {'Migration File':<40} | {'Status':<10} | {'Applied At'}")
        print("-" * 75)

        for version, name, filepath in files:
            is_applied = version in applied
            if is_applied:
                status_str = "APPLIED"
                applied_date = applied[version]["applied_at"][:19].replace("T", " ")
            else:
                status_str = "PENDING"
                applied_date = "-"

            print(f" {version:04d}   | {filepath.name:<40} | {status_str:<10} | {applied_date}")

        print("=" * 75 + "\n")
    finally:
        conn.close()


def create_new_migration(name: str) -> Path:
    """Generate a new sequentially numbered migration file."""
    files = get_migration_files()
    next_ver = (files[-1][0] + 1) if files else 1
    slug = re.sub(r"[^a-zA-Z0-9_]+", "_", name.strip().lower())
    filename = f"{next_ver:04d}_{slug}.sql"
    filepath = MIGRATIONS_DIR / filename

    template = f"""-- ===========================================================================
-- Migration {next_ver:04d}: {name}
-- Created: {datetime.now().strftime("%Y-%m-%d %H:%M:%S")}
-- Description: Auto-generated migration file
-- ===========================================================================

-- Write your PostgreSQL DDL statements below:
-- Example:
-- ALTER TABLE users ADD COLUMN phone_number TEXT;
"""
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(template)

    logger.info("Created new migration file: %s", filepath)
    print(f"✓ Migration file created at: {filepath}")
    return filepath


def main():
    parser = argparse.ArgumentParser(description="Veltrix Trading Migration CLI")
    subparsers = parser.add_subparsers(dest="command")

    # up
    subparsers.add_parser("up", help="Apply all pending migrations")

    # status
    subparsers.add_parser("status", help="Show migration status")

    # new
    new_parser = subparsers.add_parser("new", help="Create a new migration file")
    new_parser.add_argument("name", type=str, help="Descriptive name for the migration")

    args = parser.parse_args()

    if args.command == "status":
        show_status()
    elif args.command == "new":
        create_new_migration(args.name)
    else:
        # Default action is 'up'
        run_migrations()


if __name__ == "__main__":
    main()
