"""Authentication & Access Control Module for Telegram Bot.

Enforces strict user_id whitelist authorization.
"""

from __future__ import annotations

import functools
import logging
import os
from pathlib import Path
from typing import Any, Callable, Coroutine, Set

from dotenv import load_dotenv
from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

logger = logging.getLogger("telegram.auth")

# Load environment from project root and agent/.env
root_env = Path(__file__).resolve().parents[3] / ".env"
agent_env = Path(__file__).resolve().parents[2] / ".env"
if root_env.exists():
    load_dotenv(root_env, override=False)
if agent_env.exists():
    load_dotenv(agent_env, override=False)


#: Category under which admins manage the whitelist from the web UI.
TELEGRAM_WHITELIST_CATEGORY = "telegram"


def _env_allowed_user_ids() -> Set[int]:
    """Parse allowed Telegram user IDs from environment variables."""
    raw = (
        os.getenv("TELEGRAM_ALLOWED_USERS")
        or os.getenv("TELEGRAM_ALLOWED_USER_IDS")
        or ""
    ).strip()

    if not raw:
        return set()

    allowed = set()
    for token in raw.split(","):
        token = token.strip()
        if not token:
            continue
        try:
            allowed.add(int(token))
        except ValueError:
            logger.warning(f"Invalid Telegram user_id in configuration: '{token}'")
    return allowed


def _db_allowed_user_ids() -> Set[int]:
    """Read the whitelist an admin manages from the web UI.

    Read on every check rather than cached: granting or revoking access from the
    admin panel must take effect without restarting the bot process.
    """
    try:
        from src.db.connection import get_db

        with get_db() as conn:
            rows = conn.execute(
                "SELECT key FROM system_default_config WHERE category = ?",
                (TELEGRAM_WHITELIST_CATEGORY,),
            ).fetchall()
    except Exception as exc:
        logger.warning("Could not read Telegram whitelist from database: %s", exc)
        return set()

    allowed = set()
    for row in rows:
        try:
            allowed.add(int(row["key"]))
        except (TypeError, ValueError):
            continue
    return allowed


def get_allowed_user_ids() -> Set[int]:
    """Union of the admin-managed whitelist and the .env bootstrap list."""
    return _db_allowed_user_ids() | _env_allowed_user_ids()


def is_user_authorized(user_id: int) -> bool:
    """Check if the given Telegram user_id is whitelisted."""
    allowed = get_allowed_user_ids()
    # If no IDs are specified, default to deny all for safety
    if not allowed:
        return False
    return user_id in allowed


def restricted(
    func: Callable[[Update, ContextTypes.DEFAULT_TYPE], Coroutine[Any, Any, Any]]
) -> Callable[[Update, ContextTypes.DEFAULT_TYPE], Coroutine[Any, Any, Any]]:
    """Decorator to enforce Telegram user_id authorization on handlers."""

    @functools.wraps(func)
    async def wrapper(update: Update, context: ContextTypes.DEFAULT_TYPE, *args: Any, **kwargs: Any) -> Any:
        user = update.effective_user
        if not user:
            return None

        # Trích xuất nội dung tin nhắn hoặc nút bấm người dùng vừa thao tác
        query_text = ""
        if update.effective_message and update.effective_message.text:
            query_text = update.effective_message.text
        elif update.callback_query and update.callback_query.data:
            query_text = f"Click: {update.callback_query.data}"

        username_str = f"@{user.username}" if user.username else "N/A"
        full_name_str = user.full_name or ""
        authorized = is_user_authorized(user.id)

        # In thông tin Access ra console đúng yêu cầu
        if authorized:
            print(f"[Telegram ACCESS] User ID: {user.id} | User Name: {username_str} ({full_name_str}) | Hỏi: {query_text}", flush=True)
        else:
            print(f"[Telegram ACCESS ⛔ TỪ CHỐI] User ID: {user.id} | User Name: {username_str} ({full_name_str}) | Hỏi: {query_text}", flush=True)

        if not authorized:
            # Handle callback query (button click)
            if update.callback_query:
                await update.callback_query.answer(
                    f"⛔ Bạn chưa được cấp quyền truy cập!\nID của bạn: {user.id}",
                    show_alert=True,
                )
                return None

            # Handle regular message
            if update.effective_message:
                denied_msg = (
                    "⛔ <b>Quyền truy cập bị từ chối!</b>\n\n"
                    "Tài khoản của bạn chưa được cấp quyền sử dụng <b>Velx Trading Bot</b>.\n\n"
                    f"🆔 <b>Telegram User ID:</b> <code>{user.id}</code>\n"
                    f"👤 <b>Username:</b> @{user.username or 'N/A'}\n\n"
                    "👉 <i>Vui lòng gửi Telegram User ID này cho Quản trị viên để thêm vào Whitelist.</i>"
                )
                await update.effective_message.reply_text(
                    denied_msg,
                    parse_mode=ParseMode.HTML,
                )
            return None

        return await func(update, context, *args, **kwargs)

    return wrapper
