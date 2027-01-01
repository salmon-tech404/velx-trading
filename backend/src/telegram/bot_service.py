"""Main Telegram Bot Service for Vibe-Trading.

Provides real-time token price checks, quant metrics, and compact AI analysis
with user_id whitelist access control.
"""

from __future__ import annotations

import asyncio
import html
import logging
import os
import re
import sys
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

from dotenv import load_dotenv
from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import (
    Application,
    ApplicationBuilder,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

# Configure encoding & path
if sys.platform == "win32":
    for _s in ("stdout", "stderr"):
        _r = getattr(getattr(sys, _s, None), "reconfigure", None)
        if callable(_r):
            _r(encoding="utf-8", errors="replace")

# Ensure agent directory is on PYTHONPATH
agent_dir = Path(__file__).resolve().parents[2]
if str(agent_dir) not in sys.path:
    sys.path.insert(0, str(agent_dir))

# Load .env files
root_env = Path(__file__).resolve().parents[3] / ".env"
agent_env = Path(__file__).resolve().parents[2] / ".env"
if root_env.exists():
    load_dotenv(root_env, override=False)
if agent_env.exists():
    load_dotenv(agent_env, override=False)

from src.services.binance_intel_service import BinanceIntelService
from src.services.market_ai_service import MarketAISynthesisService
from src.telegram.auth import is_user_authorized, restricted
from src.telegram.formatter import (
    build_analysis_keyboard,
    format_compact_analysis,
    format_detailed_analysis,
    format_quick_price,
)
from src.config.paths import get_runs_dir, get_sessions_dir
from src.session.events import EventBus
from src.session.models import AttemptStatus, Session
from src.session.service import SessionBusyError, SessionService
from src.session.store import SessionStore

# Logging: Mute noisy HTTP polling and library logs
logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.WARNING,
)
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)
logging.getLogger("telegram").setLevel(logging.WARNING)
logging.getLogger("telegram.ext").setLevel(logging.WARNING)
logging.getLogger("telegram.bot").setLevel(logging.WARNING)
logging.getLogger("aiohttp").setLevel(logging.WARNING)
logging.getLogger("aiohttp.access").setLevel(logging.WARNING)

logger = logging.getLogger("telegram.bot")

# In-memory cache for analysis results (symbol -> (timestamp, data))
_ANALYSIS_CACHE: Dict[str, Dict[str, Any]] = {}
_synthesis_service = MarketAISynthesisService()

# General-purpose reasoning agent (AgentLoop, tool-calling) wired to Telegram
# free-text questions that aren't a plain symbol lookup — see SessionService.
_session_service = SessionService(
    store=SessionStore(base_dir=get_sessions_dir()),
    event_bus=EventBus(),
    runs_dir=get_runs_dir(),
)
_TERMINAL_ATTEMPT_STATUSES = {AttemptStatus.COMPLETED, AttemptStatus.FAILED, AttemptStatus.CANCELLED}
_AGENT_POLL_INTERVAL_SEC = 1.5
_AGENT_POLL_MAX_ATTEMPTS = 60  # ~90s ceiling before telling the user to retry

# Restrict the Telegram agent to exactly these tools. The full auto-discovered
# registry also contains a generic multi-broker connector family
# (trading_orders/trading_positions/trading_account/... in
# src/tools/trading_connector_tool.py, defaulting to an Interactive Brokers
# paper-trading connector) whose names/descriptions read as close synonyms of
# our tools below. Left unfiltered, the LLM can pick the wrong same-named tool
# (observed: "how many open orders" answered via the IBKR connector instead of
# trading_get_open_trades). Whitelisting removes the ambiguity outright instead
# of hoping better wording steers the model away from it.
_TELEGRAM_TOOL_WHITELIST = [
    "trading_get_open_trades",
    "trading_get_trade_history",
    "trading_get_decision_snapshot",
    "trading_get_account_snapshot",
    "trading_get_technical_metrics",
    "trading_get_risk_status",
    "web_search",
]


def _telegram_session_id(chat_id: int) -> str:
    """Deterministic session id so a Telegram chat's history maps 1:1 to an AgentLoop session."""
    return f"telegram-{chat_id}"


def _extract_symbol_from_text(text: str) -> Optional[str]:
    """Extract coin ticker from natural language query or shorthand."""
    clean = text.strip()
    # 1. $SYMBOL format ($BTC, $SOMI)
    m = re.match(r"^\$([a-zA-Z0-9]{2,10})$", clean)
    if m:
        return m.group(1).upper()

    # 2. Standalone ticker (e.g., SOMI, BTC, ETH)
    if re.match(r"^[a-zA-Z]{2,10}$", clean) and not clean.lower() in {"help", "start", "ping", "info", "menu"}:
        return clean.upper()

    # 3. Patterns like "Phân tích SOMI", "Check BTC", "Giá ETH"
    m = re.search(r"(?:phân tích|xem|check|giá|soi|token|coin)\s+([a-zA-Z0-9]{2,10})", clean, re.IGNORECASE)
    if m:
        return m.group(1).upper()

    # 4. Patterns like "SOMI thế nào", "BTC sao rồi"
    m = re.search(r"([a-zA-Z0-9]{2,10})\s+(?:thế nào|sao rồi|đi đâu|vào được|ổn không)", clean, re.IGNORECASE)
    if m:
        return m.group(1).upper()

    return None


# ---------------------------------------------------------------------------
# Handlers
# ---------------------------------------------------------------------------

@restricted
async def cmd_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle /start and /help commands."""
    user = update.effective_user
    user_name = user.first_name if user else "Trader"
    user_id = user.id if user else "N/A"

    msg = (
        f"👋 Xin chào <b>{html.escape(user_name)}</b>!\n"
        f"Chào mừng bạn đến với <b>Veltrix Trading Assistant</b>.\n\n"
        f"🆔 <b>Telegram ID của bạn:</b> <code>{user_id}</code> (✅ Đã xác thực)\n\n"
        f"<b>Cách tra cứu thông tin token:</b>\n"
        f"• Gõ <code>/p &lt;mã_token&gt;</code> (vd: <code>/p SOMI</code>, <code>/p BTC</code>)\n"
        f"• Gõ <code>/ai &lt;mã_token&gt;</code> (vd: <code>/ai ETH</code>)\n"
        f"• Hoặc chỉ cần gõ trực tiếp: <code>SOMI</code>, <code>$BTC</code>, <code>Phân tích NEAR</code>\n\n"
        f"📌 <i>Bot sẽ trả về đầy đủ: Giá Live, RSI, Cản Hỗ trợ/Kháng cự, Funding, Tâm lý Binance Square, Dòng tiền On-chain, Kế hoạch Entry/TP/SL và 3 Luận điểm AI chuyên sâu!</i>"
    )
    if update.effective_message:
        await update.effective_message.reply_text(msg, parse_mode=ParseMode.HTML)


@restricted
async def cmd_price(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle /p or /price <symbol> command by delivering comprehensive trading card."""
    if not update.effective_message:
        return

    args = context.args or []
    if not args:
        await update.effective_message.reply_text(
            "⚠️ Vui lòng nhập mã token sau lệnh. Ví dụ: <code>/p SOMI</code> hoặc <code>/p BTC</code>",
            parse_mode=ParseMode.HTML,
        )
        return

    raw_symbol = args[0].strip().upper()
    await _execute_analysis(update, raw_symbol)


@restricted
async def cmd_ai_analysis(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle /ai <symbol> command with ultra-compact summary card."""
    if not update.effective_message:
        return

    args = context.args or []
    if not args:
        await update.effective_message.reply_text(
            "⚠️ Vui lòng nhập mã token sau lệnh. Ví dụ: <code>/ai SOMI</code> hoặc <code>/ai BTC</code>",
            parse_mode=ParseMode.HTML,
        )
        return

    raw_symbol = args[0].strip().upper()
    await _execute_analysis(update, raw_symbol)


async def _execute_analysis(update: Update, raw_symbol: str) -> None:
    """Execute AI analysis and reply with compact card."""
    if not update.effective_message:
        return

    clean_sym = BinanceIntelService.clean_symbol(raw_symbol)

    # Send status notification
    status_msg = await update.effective_message.reply_text(
        f"⏳ Đang thu thập chỉ số & phân tích chiến lược cho <b>{html.escape(raw_symbol)}</b>...",
        parse_mode=ParseMode.HTML,
    )

    try:
        data = await _synthesis_service.analyze(
            query=f"Phân tích token {raw_symbol}",
            symbol=clean_sym,
            mode="dual",
            lang="vi",
        )

        # Cache for callbacks
        _ANALYSIS_CACHE[clean_sym] = data

        text = format_compact_analysis(data)
        keyboard = build_analysis_keyboard(clean_sym)

        await status_msg.edit_text(
            text,
            parse_mode=ParseMode.HTML,
            reply_markup=keyboard,
        )

    except Exception as e:
        logger.error(f"Failed to analyze {clean_sym}: {e}", exc_info=True)
        await status_msg.edit_text(
            f"❌ Không thể phân tích <b>{html.escape(raw_symbol)}</b>: {html.escape(str(e))}",
            parse_mode=ParseMode.HTML,
        )


@restricted
async def handle_callback_query(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle inline button clicks (Refresh, Full Details)."""
    query = update.callback_query
    if not query or not query.data:
        return

    data = query.data
    if data.startswith("refresh:"):
        clean_sym = data.split(":", 1)[1]
        await query.answer("🔄 Đang cập nhật giá mới nhất...")

        try:
            tech = await BinanceIntelService.get_technical_metrics(clean_sym)
            if clean_sym in _ANALYSIS_CACHE:
                cached_data = _ANALYSIS_CACHE[clean_sym]
                cached_data["technical_metrics"] = tech
                new_text = format_compact_analysis(cached_data)
                keyboard = build_analysis_keyboard(clean_sym)
                if query.message:
                    await query.message.edit_text(
                        new_text,
                        parse_mode=ParseMode.HTML,
                        reply_markup=keyboard,
                    )
            else:
                futures = await BinanceIntelService.get_futures_intel(clean_sym)
                new_text = format_quick_price(clean_sym, tech, futures)
                if query.message:
                    await query.message.edit_text(new_text, parse_mode=ParseMode.HTML)
        except Exception as e:
            logger.warning(f"Failed to refresh {clean_sym}: {e}")

    elif data.startswith("detail:"):
        clean_sym = data.split(":", 1)[1]
        await query.answer("📖 Đang tải phân tích chuyên sâu...")

        analysis_data = _ANALYSIS_CACHE.get(clean_sym)
        if not analysis_data:
            analysis_data = await _synthesis_service.analyze(
                query=f"Phân tích token {clean_sym}",
                symbol=clean_sym,
                mode="dual",
                lang="vi",
            )
            _ANALYSIS_CACHE[clean_sym] = analysis_data

        detail_text = format_detailed_analysis(analysis_data)
        if query.message:
            await query.message.reply_text(detail_text, parse_mode=ParseMode.HTML)


@restricted
async def handle_natural_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle free-text queries: bare tickers use the fast price-card path;
    anything else (questions, analysis requests) is routed to the general
    reasoning agent (AgentLoop via SessionService)."""
    if not update.effective_message or not update.effective_message.text:
        return

    text = update.effective_message.text.strip()
    detected_symbol = _extract_symbol_from_text(text)

    if detected_symbol:
        await _execute_analysis(update, detected_symbol)
    else:
        await _run_agent_query(update, text)


async def _run_agent_query(update: Update, text: str) -> None:
    """Route a free-text question through the general reasoning agent.

    Reuses SessionService exactly like the web UI does, keyed by a Telegram
    chat id so the conversation carries multi-turn memory. Grounding against
    fabricated numbers/trade rationale is enforced inside AgentLoop itself
    (GroundingLedger) — this function only has to surface the result.
    """
    if not update.effective_message or not update.effective_chat:
        return

    chat_id = update.effective_chat.id
    session_id = _telegram_session_id(chat_id)

    status_msg = await update.effective_message.reply_text(
        "🧠 Đang suy luận & tra cứu dữ liệu hệ thống..."
    )

    try:
        if _session_service.get_session(session_id) is None:
            session = Session(session_id=session_id, title=f"Telegram chat {chat_id}", config={})
            _session_service.store.create_session(session)

        send_result = await _session_service.send_message(
            session_id, text, tool_whitelist=_TELEGRAM_TOOL_WHITELIST
        )
        attempt_id = send_result.get("attempt_id")
        if not attempt_id:
            await status_msg.edit_text("⚠️ Không thể xử lý yêu cầu này ngay bây giờ, vui lòng thử lại.")
            return

        attempt = None
        for _ in range(_AGENT_POLL_MAX_ATTEMPTS):
            await asyncio.sleep(_AGENT_POLL_INTERVAL_SEC)
            attempt = _session_service.store.get_attempt(session_id, attempt_id)
            if attempt and attempt.status in _TERMINAL_ATTEMPT_STATUSES:
                break

        if attempt is None or attempt.status not in _TERMINAL_ATTEMPT_STATUSES:
            await status_msg.edit_text(
                "⏳ Câu hỏi đang xử lý lâu hơn dự kiến. Vui lòng hỏi lại sau ít phút."
            )
            return

        if attempt.status == AttemptStatus.COMPLETED:
            reply = attempt.summary or "Không có nội dung trả lời."
        elif attempt.status == AttemptStatus.CANCELLED:
            reply = "Yêu cầu đã bị huỷ."
        else:
            reply = f"❌ Lỗi xử lý: {attempt.error or 'không rõ nguyên nhân'}"

        # Telegram's hard cap is 4096 chars per message.
        await status_msg.edit_text(reply[:4000])

    except SessionBusyError:
        await status_msg.edit_text("⏳ Đang xử lý câu hỏi trước đó trong đoạn chat này, vui lòng đợi rồi hỏi lại.")
    except Exception as e:
        logger.error(f"Agent query failed for chat {chat_id}: {e}", exc_info=True)
        await status_msg.edit_text(f"❌ Lỗi hệ thống: {html.escape(str(e))}")


async def telegram_error_handler(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Bắt và in ra console khi mất kết nối mạng hoặc timeout Telegram API."""
    err = context.error
    if not err:
        return

    err_str = str(err)
    if any(k in err_str.lower() for k in ["network", "timeout", "timed out", "connect", "connection", "reset", "closed", "httpx", "retry"]):
        print(f"\n🔴 [Telegram DISCONNECT] Mất kết nối hoặc gián đoạn mạng Telegram API: {err}", flush=True)
    else:
        print(f"\n⚠️ [Telegram ERROR] Lỗi hệ thống: {err}", flush=True)


# ---------------------------------------------------------------------------
# Bot Application Builder & Runner
# ---------------------------------------------------------------------------

def create_bot_app() -> Application:
    """Create and configure Telegram Application instance."""
    token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    if not token or token.startswith("your_"):
        raise ValueError("TELEGRAM_BOT_TOKEN is not configured in .env!")

    app = ApplicationBuilder().token(token).build()

    # Register error handler for network disconnects
    app.add_error_handler(telegram_error_handler)

    # Commands
    app.add_handler(CommandHandler(["start", "help"], cmd_start))
    app.add_handler(CommandHandler(["p", "price"], cmd_price))
    app.add_handler(CommandHandler(["ai", "check", "analyze"], cmd_ai_analysis))

    # Inline Keyboards
    app.add_handler(CallbackQueryHandler(handle_callback_query))

    # Natural Language Text
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_natural_text))

    return app


async def start_health_server(port: int = 8002) -> Optional[Any]:
    """Lightweight HTTP server for DevPulse port health-checking."""
    try:
        from aiohttp import web

        async def handle_health(request: web.Request) -> web.Response:
            username = os.getenv("TELEGRAM_BOT_USERNAME", "").strip().lstrip("@")
            link = f"<p>Telegram: <a style='color:#38bdf8;' href='https://t.me/{username}' target='_blank'>@{username}</a></p>" if username else ""
            html = (
                "<html><body style='font-family:sans-serif;background:#0f172a;color:#f8fafc;padding:30px;'>"
                "<h2>🤖 Velx Trading Telegram Bot</h2>"
                "<p style='color:#22c55e;'>🟢 Status: <b>ONLINE & POLLING 24/7</b></p>"
                f"{link}"
                "</body></html>"
            )
            return web.Response(text=html, content_type="text/html")

        server_app = web.Application()
        server_app.router.add_get("/", handle_health)
        server_app.router.add_get("/health", handle_health)
        runner = web.AppRunner(server_app)
        await runner.setup()
        site = web.TCPSite(runner, "127.0.0.1", port)
        await site.start()
        logger.info(f"DevPulse health server listening on http://127.0.0.1:{port}")
        return runner
    except Exception as e:
        logger.warning(f"Could not bind DevPulse health port {port}: {e}")
        return None


async def run_bot(port: int = 8002) -> None:
    """Async runner that keeps bot polling robustly and serves DevPulse healthcheck."""
    logger.info("Initializing Velx Trading Telegram Bot...")
    app = create_bot_app()

    await app.initialize()
    await app.start()
    await app.updater.start_polling(drop_pending_updates=True)

    # Start health server for DevPulse
    runner = await start_health_server(port)

    print("🚀 Velx Trading Telegram Bot đã khởi động và sẵn sàng nhận lệnh!", flush=True)

    try:
        stop_event = asyncio.Event()
        await stop_event.wait()
    except (KeyboardInterrupt, SystemExit):
        logger.info("Stopping bot gracefully...")
    finally:
        if runner:
            await runner.cleanup()
        if app.updater and app.updater.running:
            await app.updater.stop()
        await app.stop()
        await app.shutdown()


def main() -> None:
    """Entrypoint to run Telegram bot with optional --port for DevPulse."""
    import argparse
    parser = argparse.ArgumentParser(description="Velx Trading Telegram Bot")
    parser.add_argument("--port", type=int, default=8002, help="Health check port for DevPulse")
    args, _ = parser.parse_known_args()

    try:
        asyncio.run(run_bot(port=args.port))
    except Exception as e:
        logger.critical(f"Fatal error running Telegram Bot: {e}", exc_info=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
