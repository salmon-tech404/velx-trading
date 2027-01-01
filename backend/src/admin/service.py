"""Admin management, configuration audit, and quantitative trade analytics service."""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from src.db.connection import get_db
from src.core.cache import db_cache

logger = logging.getLogger(__name__)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class AdminService:
    # -----------------------------------------------------------------------
    # 1. User Management
    # -----------------------------------------------------------------------
    @staticmethod
    def list_users(search: Optional[str] = None, limit: int = 50, offset: int = 0) -> Dict[str, Any]:
        # Bound limits to prevent memory exhaustion
        safe_limit = min(max(1, limit), 100)
        safe_offset = max(0, offset)

        with get_db() as conn:
            where_clause = ""
            params: List[Any] = []
            if search:
                where_clause = " WHERE u.email LIKE ?"
                params.append(f"%{search}%")

            count_query = f"SELECT COUNT(*) as total FROM users u{where_clause}"
            total = conn.execute(count_query, tuple(params)).fetchone()["total"]

            # Single aggregated query eliminating N+1 DB round-trips
            query = f"""
                SELECT u.id, u.email, u.role, u.is_active, u.email_verified, u.created_at, u.last_login_at,
                       COUNT(t.id) as trade_count,
                       COALESCE(SUM(t.pnl), 0) as total_pnl
                FROM users u
                LEFT JOIN trades t ON t.user_id = u.id
                {where_clause}
                GROUP BY u.id, u.email, u.role, u.is_active, u.email_verified, u.created_at, u.last_login_at
                ORDER BY u.created_at DESC
                LIMIT ? OFFSET ?
            """
            params.extend([safe_limit, safe_offset])
            rows = conn.execute(query, tuple(params)).fetchall()
            users = []
            for r in rows:
                udict = dict(r)
                udict["total_pnl"] = round(float(udict.get("total_pnl") or 0.0), 2)
                users.append(udict)

            return {"total": total, "users": users}

    @staticmethod
    def get_user_detail(user_id: str) -> Optional[Dict[str, Any]]:
        with get_db() as conn:
            user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            if not user_row:
                return None
            user = dict(user_row)
            user.pop("password_hash", None)

            # Custom configs
            cfg_rows = conn.execute("SELECT category, key, value FROM user_config WHERE user_id = ?", (user_id,)).fetchall()
            configs: Dict[str, Dict[str, Any]] = {}
            for c in cfg_rows:
                cat = c["category"]
                if cat not in configs:
                    configs[cat] = {}
                try:
                    configs[cat][c["key"]] = json.loads(c["value"])
                except Exception:
                    configs[cat][c["key"]] = c["value"]
            user["custom_configs"] = configs

            # Active Sessions count
            sessions_count = conn.execute(
                "SELECT COUNT(*) as count FROM refresh_tokens WHERE user_id = ? AND revoked_at IS NULL",
                (user_id,),
            ).fetchone()["count"]
            user["active_sessions"] = sessions_count

            # Recent Audit Logs
            logs = conn.execute(
                "SELECT event_type, ip_address, user_agent, details, created_at FROM auth_audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10",
                (user_id,),
            ).fetchall()
            user["recent_audit_logs"] = [dict(l) for l in logs]

            # Notes
            notes = conn.execute(
                """
                SELECT n.id, n.note, n.created_at, n.updated_at, u.email as admin_email
                FROM admin_user_notes n
                JOIN users u ON n.admin_id = u.id
                WHERE n.user_id = ? ORDER BY n.created_at DESC
                """,
                (user_id,),
            ).fetchall()
            user["notes"] = [dict(n) for n in notes]

            return user

    @staticmethod
    def set_user_status(user_id: str, is_active: bool) -> None:
        with get_db() as conn:
            conn.execute("UPDATE users SET is_active = ? WHERE id = ?", (1 if is_active else 0, user_id))
            if not is_active:
                # Force revoke tokens when disabled
                conn.execute("UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ?", (utc_now(), user_id))

    @staticmethod
    def set_user_role(user_id: str, role: str) -> None:
        if role not in ("user", "admin"):
            raise ValueError("Role phải là 'user' hoặc 'admin'.")
        with get_db() as conn:
            conn.execute("UPDATE users SET role = ? WHERE id = ?", (role, user_id))

    @staticmethod
    def force_logout(user_id: str) -> int:
        now_str = utc_now()
        with get_db() as conn:
            cur = conn.execute(
                "UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL",
                (now_str, user_id),
            )
            return cur.rowcount

    @staticmethod
    def add_user_note(user_id: str, admin_id: str, note: str) -> Dict[str, Any]:
        note_id = str(uuid.uuid4())
        now_str = utc_now()
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO admin_user_notes (id, user_id, admin_id, note, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (note_id, user_id, admin_id, note.strip(), now_str, now_str),
            )
        return {"id": note_id, "note": note.strip(), "created_at": now_str}

    @staticmethod
    def get_user_notes(user_id: str) -> List[Dict[str, Any]]:
        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT n.id, n.note, n.created_at, n.updated_at, u.email as admin_email
                FROM admin_user_notes n
                JOIN users u ON n.admin_id = u.id
                WHERE n.user_id = ? ORDER BY n.created_at DESC
                """,
                (user_id,),
            ).fetchall()
            return [dict(r) for r in rows]

    # -----------------------------------------------------------------------
    # 2. System Defaults & Audit History
    # -----------------------------------------------------------------------
    @staticmethod
    def get_all_system_configs() -> Dict[str, Any]:
        cache_key = "admin:system_configs"
        cached = db_cache.get(cache_key)
        if cached is not None:
            return cached

        with get_db() as conn:
            rows = conn.execute(
                "SELECT id, category, key, value, value_type, min_val, max_val, description, updated_at FROM system_default_config ORDER BY category, key"
            ).fetchall()
            result: Dict[str, List[Dict[str, Any]]] = {}
            for r in rows:
                cat = r["category"]
                if cat not in result:
                    result[cat] = []
                item = dict(r)
                try:
                    item["value"] = json.loads(r["value"])
                except Exception:
                    pass
                result[cat].append(item)
            
            db_cache.set(cache_key, result, ttl_seconds=60.0)
            return result

    @staticmethod
    def update_system_configs(
        admin_id: str,
        category: str,
        configs: Dict[str, Any],
        reason: Optional[str] = "Admin manual update",
    ) -> Dict[str, Any]:
        now_str = utc_now()
        updated_keys = []

        with get_db() as conn:
            for key, new_val in configs.items():
                row = conn.execute(
                    "SELECT id, value, value_type, min_val, max_val FROM system_default_config WHERE category = ? AND key = ?",
                    (category, key),
                ).fetchone()

                if not row:
                    # Insert new key
                    val_type = "number" if isinstance(new_val, (int, float)) else "boolean" if isinstance(new_val, bool) else "string"
                    conn.execute(
                        """
                        INSERT INTO system_default_config (id, category, key, value, value_type, updated_by_admin_id, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (str(uuid.uuid4()), category, key, json.dumps(new_val), val_type, admin_id, now_str),
                    )
                    conn.execute(
                        """
                        INSERT INTO system_config_history (id, category, key, old_value, new_value, changed_by_admin_id, reason, created_at)
                        VALUES (?, ?, ?, NULL, ?, ?, ?, ?)
                        """,
                        (str(uuid.uuid4()), category, key, json.dumps(new_val), admin_id, reason, now_str),
                    )
                    updated_keys.append(key)
                else:
                    old_raw = row["value"]
                    new_raw = json.dumps(new_val)
                    if old_raw != new_raw:
                        # Validate min/max boundaries if set
                        if row["min_val"] is not None and isinstance(new_val, (int, float)) and new_val < row["min_val"]:
                            raise ValueError(f"Giá trị {key} không được nhỏ hơn {row['min_val']}")
                        if row["max_val"] is not None and isinstance(new_val, (int, float)) and new_val > row["max_val"]:
                            raise ValueError(f"Giá trị {key} không được lớn hơn {row['max_val']}")

                        conn.execute(
                            "UPDATE system_default_config SET value = ?, updated_by_admin_id = ?, updated_at = ? WHERE id = ?",
                            (new_raw, admin_id, now_str, row["id"]),
                        )
                        conn.execute(
                            """
                            INSERT INTO system_config_history (id, category, key, old_value, new_value, changed_by_admin_id, reason, created_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            (str(uuid.uuid4()), category, key, old_raw, new_raw, admin_id, reason, now_str),
                        )
                        updated_keys.append(key)

        # Invalidate cache so all readers see updated configuration immediately
        db_cache.delete("admin:system_configs")

        return {"success": True, "updated_keys": updated_keys, "count": len(updated_keys)}

    @staticmethod
    def get_config_history(limit: int = 50, category: Optional[str] = None) -> List[Dict[str, Any]]:
        with get_db() as conn:
            query = """
                SELECT h.id, h.category, h.key, h.old_value, h.new_value, h.reason, h.created_at, u.email as changed_by_email
                FROM system_config_history h
                LEFT JOIN users u ON h.changed_by_admin_id = u.id
            """
            params: List[Any] = []
            if category:
                query += " WHERE h.category = ?"
                params.append(category)

            query += " ORDER BY h.created_at DESC LIMIT ?"
            params.append(limit)

            rows = conn.execute(query, tuple(params)).fetchall()
            history = []
            for r in rows:
                item = dict(r)
                try:
                    item["old_value"] = json.loads(r["old_value"]) if r["old_value"] else None
                except Exception:
                    pass
                try:
                    item["new_value"] = json.loads(r["new_value"]) if r["new_value"] else None
                except Exception:
                    pass
                history.append(item)
            return history

    # -----------------------------------------------------------------------
    # 3. Quantitative Trading Analytics & Performance
    # -----------------------------------------------------------------------
    @staticmethod
    def get_overview_analytics() -> Dict[str, Any]:
        cache_key = "admin:overview_analytics"
        cached = db_cache.get(cache_key)
        if cached is not None:
            return cached

        with get_db() as conn:
            total_users = conn.execute("SELECT COUNT(*) as count FROM users").fetchone()["count"]
            active_users = conn.execute("SELECT COUNT(*) as count FROM users WHERE is_active = 1").fetchone()["count"]

            trade_stats = conn.execute(
                """
                SELECT
                    COUNT(*) as total_trades,
                    SUM(CASE WHEN pnl > 0 THEN 1 ELSE 0 END) as win_count,
                    SUM(CASE WHEN pnl < 0 THEN 1 ELSE 0 END) as loss_count,
                    COALESCE(SUM(pnl), 0) as total_pnl,
                    COALESCE(AVG(pnl), 0) as avg_pnl,
                    COALESCE(AVG(roi_pct), 0) as avg_roi
                FROM trades
                """
            ).fetchone()

            total_trades = trade_stats["total_trades"]
            win_count = trade_stats["win_count"] or 0
            loss_count = trade_stats["loss_count"] or 0
            win_rate = round((win_count / total_trades * 100), 1) if total_trades > 0 else 0.0

            result = {
                "total_users": total_users,
                "active_users": active_users,
                "total_trades": total_trades,
                "win_count": win_count,
                "loss_count": loss_count,
                "win_rate": win_rate,
                "total_pnl": round(trade_stats["total_pnl"], 2),
                "avg_pnl": round(trade_stats["avg_pnl"], 2),
                "avg_roi": round(trade_stats["avg_roi"], 2),
            }
            db_cache.set(cache_key, result, ttl_seconds=15.0)
            return result

    @staticmethod
    def get_user_trade_analytics(user_id: Optional[str] = None) -> Dict[str, Any]:
        """Compute advanced quant metrics: equity curve, win/loss streak, drawdown, and recent trades."""
        with get_db() as conn:
            query = "SELECT * FROM trades"
            params: List[Any] = []
            if user_id:
                query += " WHERE user_id = ?"
                params.append(user_id)
            query += " ORDER BY opened_at ASC"

            rows = conn.execute(query, tuple(params)).fetchall()
            trades = [dict(r) for r in rows]

        if not trades:
            return {
                "total_trades": 0,
                "win_rate": 0.0,
                "total_pnl": 0.0,
                "max_drawdown": 0.0,
                "profit_factor": 0.0,
                "longest_win_streak": 0,
                "longest_loss_streak": 0,
                "equity_curve": [],
                "weekly_bars": [],
                "recent_trades": [],
            }

        # Calculations
        cum_pnl = 0.0
        peak = 0.0
        max_dd = 0.0
        cur_win_streak = 0
        max_win_streak = 0
        cur_loss_streak = 0
        max_loss_streak = 0
        gross_profit = 0.0
        gross_loss = 0.0
        wins = 0
        losses = 0

        equity_curve = []
        weekly_buckets: Dict[str, Dict[str, Any]] = {}

        for t in trades:
            pnl = float(t.get("pnl") or 0.0)
            cum_pnl += pnl
            if cum_pnl > peak:
                peak = cum_pnl
            dd = peak - cum_pnl
            if dd > max_dd:
                max_dd = dd

            if pnl > 0:
                wins += 1
                gross_profit += pnl
                cur_win_streak += 1
                cur_loss_streak = 0
                if cur_win_streak > max_win_streak:
                    max_win_streak = cur_win_streak
            elif pnl < 0:
                losses += 1
                gross_loss += abs(pnl)
                cur_loss_streak += 1
                cur_win_streak = 0
                if cur_loss_streak > max_loss_streak:
                    max_loss_streak = cur_loss_streak

            # Date format
            opened_ms = t.get("opened_at") or 0
            dt = datetime.fromtimestamp(opened_ms / 1000.0, tz=timezone.utc)
            date_str = dt.strftime("%Y-%m-%d")
            week_str = f"W{dt.strftime('%W')}"

            equity_curve.append({
                "timestamp": opened_ms,
                "date": date_str,
                "pnl": round(pnl, 2),
                "cumulativePnl": round(cum_pnl, 2),
                "symbol": t.get("symbol", ""),
            })

            # Weekly bar aggregation
            if week_str not in weekly_buckets:
                weekly_buckets[week_str] = {"week": week_str, "wins": 0, "losses": 0, "netPnl": 0.0}
            if pnl > 0:
                weekly_buckets[week_str]["wins"] += 1
            elif pnl < 0:
                weekly_buckets[week_str]["losses"] += 1
            weekly_buckets[week_str]["netPnl"] = round(weekly_buckets[week_str]["netPnl"] + pnl, 2)

        total_count = len(trades)
        win_rate = round((wins / total_count) * 100, 1) if total_count > 0 else 0.0
        profit_factor = round(gross_profit / gross_loss, 2) if gross_loss > 0 else (99.0 if gross_profit > 0 else 0.0)

        return {
            "total_trades": total_count,
            "win_rate": win_rate,
            "win_count": wins,
            "loss_count": losses,
            "total_pnl": round(cum_pnl, 2),
            "max_drawdown": round(max_dd, 2),
            "profit_factor": profit_factor,
            "longest_win_streak": max_win_streak,
            "longest_loss_streak": max_loss_streak,
            "equity_curve": equity_curve[-60:],  # Recent 60 points for responsive chart
            "weekly_bars": list(weekly_buckets.values())[-8:],  # Recent 8 weeks
            "recent_trades": sorted(trades, key=lambda x: x.get("opened_at") or 0, reverse=True)[:50],
        }

    @staticmethod
    def get_leaderboard(limit: int = 20) -> List[Dict[str, Any]]:
        safe_limit = min(max(1, limit), 50)
        cache_key = f"admin:leaderboard:{safe_limit}"
        cached = db_cache.get(cache_key)
        if cached is not None:
            return cached

        with get_db() as conn:
            rows = conn.execute(
                """
                SELECT
                    u.id, u.email,
                    COUNT(t.id) as trade_count,
                    COALESCE(SUM(t.pnl), 0) as total_pnl,
                    COALESCE(AVG(t.roi_pct), 0) as avg_roi,
                    SUM(CASE WHEN t.pnl > 0 THEN 1 ELSE 0 END) as win_count
                FROM users u
                LEFT JOIN trades t ON u.id = t.user_id
                GROUP BY u.id
                ORDER BY total_pnl DESC
                LIMIT ?
                """,
                (safe_limit,),
            ).fetchall()

            leaderboard = []
            for idx, r in enumerate(rows):
                total_t = r["trade_count"]
                wins = r["win_count"]
                wr = round((wins / total_t * 100), 1) if total_t > 0 else 0.0
                leaderboard.append({
                    "rank": idx + 1,
                    "user_id": r["id"],
                    "email": r["email"],
                    "trade_count": total_t,
                    "total_pnl": round(r["total_pnl"], 2),
                    "avg_roi": round(r["avg_roi"], 2),
                    "win_rate": wr,
                })
            db_cache.set(cache_key, leaderboard, ttl_seconds=15.0)
            return leaderboard

    # -----------------------------------------------------------------------
    # 4. Security Audit Logs
    # -----------------------------------------------------------------------
    @staticmethod
    def get_audit_logs(
        email: Optional[str] = None,
        event_type: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Dict[str, Any]:
        with get_db() as conn:
            query = "SELECT id, user_id, email, event_type, ip_address, user_agent, details, created_at FROM auth_audit_logs"
            clauses = []
            params: List[Any] = []
            if email:
                clauses.append("email LIKE ?")
                params.append(f"%{email}%")
            if event_type:
                clauses.append("event_type = ?")
                params.append(event_type)

            if clauses:
                query += " WHERE " + " AND ".join(clauses)

            count_query = f"SELECT COUNT(*) as total FROM ({query})"
            total = conn.execute(count_query, tuple(params)).fetchone()["total"]

            query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
            params.extend([limit, offset])

            rows = conn.execute(query, tuple(params)).fetchall()
            logs = []
            for r in rows:
                item = dict(r)
                try:
                    item["details"] = json.loads(r["details"]) if r["details"] else {}
                except Exception:
                    pass
                logs.append(item)

            return {"total": total, "logs": logs}


admin_service = AdminService()
