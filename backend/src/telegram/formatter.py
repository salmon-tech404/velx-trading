"""Telegram Message Formatter for Vibe-Trading.

Provides ultra-concise, clean HTML formatting with interactive Inline Keyboards.
"""

from __future__ import annotations

import html
import re
from datetime import datetime
from typing import Any, Dict, List, Optional

from telegram import InlineKeyboardButton, InlineKeyboardMarkup


def _clean_display_symbol(sym: str) -> str:
    """Return clean ticker like SOMI instead of SOMIUSDT."""
    s = sym.strip().upper()
    if s.endswith("USDT") and len(s) > 4:
        return s[:-4]
    return s


def _format_price(price: float) -> str:
    """Format price with appropriate crypto decimal precision."""
    if price >= 1000:
        return f"{price:,.2f}"
    elif price >= 1:
        return f"{price:,.3f}".rstrip('0').rstrip('.') if f"{price:,.3f}".endswith('.000') else f"{price:,.4f}"
    elif price >= 0.001:
        return f"{price:,.4f}"
    elif price >= 0.00001:
        return f"{price:,.6f}"
    else:
        return f"{price:,.8f}"


def format_quick_price(symbol: str, tech: Dict[str, Any], futures: Optional[Dict[str, Any]] = None) -> str:
    """Format instant quick price check (3-5 lines)."""
    curr_price = float(tech.get("current_price", 0))
    pct = float(tech.get("price_change_pct", 0))
    pct_sign = "+" if pct > 0 else ""
    icon = "🟢" if pct > 0 else ("🔴" if pct < 0 else "⚪")

    rsi = tech.get("rsi", "N/A")
    trend = tech.get("trend_structure", "N/A")
    key_levels = tech.get("key_levels", {})
    support = key_levels.get("support", 0)
    resistance = key_levels.get("resistance", 0)

    display_sym = _clean_display_symbol(symbol)
    lines = [
        f"{icon} <b>{html.escape(display_sym)}</b> : <code>${_format_price(curr_price)}</code> (<b>{pct_sign}{pct:.2f}%</b>)",
        "━━━━━━━━━━━━━━━━━━━━━",
        f"• <b>RSI (15m):</b> <code>{rsi}</code> ({html.escape(str(trend))})",
        f"• <b>Cản:</b> Hỗ trợ <code>${_format_price(support)}</code>  |  Kháng cự <code>${_format_price(resistance)}</code>",
    ]

    if futures and futures.get("funding_rate_pct") is not None:
        fr = futures.get("funding_rate_pct", 0)
        fr_sign = "+" if fr > 0 else ""
        top_long = (futures.get("top_traders") or {}).get("long_ratio")
        top_long_text = f"{top_long}%" if top_long is not None else "N/A"
        lines.append(f"• <b>Funding:</b> <code>{fr_sign}{fr:.4f}%</code> (Top Long: <code>{top_long_text}</code>)")

    now_str = datetime.now().strftime("%H:%M:%S")
    lines.append(f"\n⏱ <i>Binance Live • Cập nhật lúc {now_str}</i>")

    return "\n".join(lines)


def extract_analysis_sections(ai_text: str) -> Dict[str, List[str]]:
    """Extract bullet points for Part 1, Part 2, and Part 3 from AI analysis markdown."""
    sections: Dict[str, List[str]] = {"part1": [], "part2": [], "part3": []}
    current_part = None
    for line in ai_text.splitlines():
        line = line.strip()
        if "Phần 1:" in line:
            current_part = "part1"
        elif "Phần 2:" in line:
            current_part = "part2"
        elif "Phần 3:" in line:
            current_part = "part3"
        elif line.startswith("Note:") or not line:
            continue
        elif current_part and (line.startswith("-") or line.startswith("•")):
            cleaned = line.lstrip("-•* ").strip()
            if cleaned:
                sections[current_part].append(cleaned)
    return sections


def format_compact_analysis(data: Dict[str, Any]) -> str:
    """Format full analysis into a comprehensive, high-value Telegram Card."""
    raw_symbol = data.get("target_symbol") or "TOKEN"
    display_sym = _clean_display_symbol(raw_symbol)
    verdict = data.get("verdict", "NEUTRAL")
    confidence = data.get("confidence_score", 50)
    regime = data.get("market_regime", "Neutral")

    verdict_icon = "🟢" if verdict == "BULLISH" else ("🔴" if verdict == "BEARISH" else "🟡")

    tech = data.get("technical_metrics") or {}
    curr_price = float(tech.get("current_price", 0))
    pct = float(tech.get("price_change_pct", 0))
    pct_sign = "+" if pct > 0 else ""
    rsi = tech.get("rsi", "N/A")

    key_levels = tech.get("key_levels") or {}
    support = key_levels.get("support", 0)
    resistance = key_levels.get("resistance", 0)

    # Derivatives / Futures
    futures = (data.get("market_intel") or {}).get("futures") or {}
    fr = futures.get("funding_rate_pct")
    fr_text = f"{'+' if fr > 0 else ''}{fr:.4f}%" if fr is not None else "N/A"
    top_long = (futures.get("top_traders") or {}).get("long_ratio")
    top_long_text = f"{top_long}%" if top_long is not None else "N/A"

    # Social Sentiment / Binance Square
    social = data.get("social_sentiment") or {}
    bull_pct = social.get("bullish_pct")
    bull_text = f"{bull_pct}% Bull" if bull_pct is not None else "N/A"
    fomo = social.get("fomo_status") or "N/A"

    lines = [
        f"{verdict_icon} <b>{html.escape(display_sym)} / USDT</b> : <code>${_format_price(curr_price)}</code> (<b>{pct_sign}{pct:.2f}%</b>)",
        f"📊 <b>Khuyến nghị:</b> <code>{verdict}</code> (Độ tin cậy: <b>{confidence}%</b>)",
        f"🌐 <i>Trạng thái: {html.escape(str(regime))}</i>",
        "━━━━━━━━━━━━━━━━━━━━━",
        f"• <b>RSI (14, 15m):</b> <code>{rsi}</code> (Sideways / Mean-Reverting)",
        f"• <b>Hỗ trợ / Kháng cự:</b> <code>${_format_price(support)}</code>  |  <code>${_format_price(resistance)}</code>",
        f"• <b>Funding Rate:</b> <code>{fr_text}</code> (Top Long: <code>{top_long_text}</code>)",
        f"• <b>Binance Announcements:</b> <code>{bull_text}</code> ({html.escape(str(fomo))})",
    ]

    # On-chain / Macro
    onchain = data.get("onchain_macro")
    if onchain and isinstance(onchain, dict):
        flow_status = onchain.get("onchain_flow_status") or "N/A"
        chain_tvl = onchain.get("chain_tvl_billion_usd")
        tvl_text = f"${chain_tvl:.2f}B" if chain_tvl is not None else "N/A"
        lines.append(f"• <b>Dòng tiền On-chain:</b> <code>{html.escape(flow_status)}</code> ({tvl_text})")

    # Trade Setup Plan
    trade_setup = data.get("trade_setup")
    if trade_setup and isinstance(trade_setup, dict):
        bias = trade_setup.get("bias", "WAIT_BREAKOUT")
        entry = trade_setup.get("entry_zone", "N/A")
        tp1 = trade_setup.get("tp1") or trade_setup.get("target_tp")
        tp2 = trade_setup.get("tp2")
        tp3 = trade_setup.get("tp3")
        sl = trade_setup.get("stop_loss")
        rr = trade_setup.get("risk_reward", "1 : 2.5")

        tp_str = f"${_format_price(float(tp1))}" if tp1 else "N/A"
        if tp2:
            tp_str += f" | ${_format_price(float(tp2))}"
        if tp3:
            tp_str += f" | ${_format_price(float(tp3))}"
        sl_str = f"${_format_price(float(sl))}" if sl else "N/A"

        lines.extend([
            f"\n🎯 <b>KẾ HOẠCH GIAO DỊCH ({html.escape(str(bias))}):</b>",
            f"  ▸ <b>Vùng vào lệnh:</b> <code>{html.escape(str(entry))}</code>",
            f"  ▸ <b>Chốt lời (TP):</b> <code>{tp_str}</code>",
            f"  ▸ <b>Dừng lỗ (SL):</b> <code>{sl_str}</code>  (R:R: <b>{html.escape(str(rr))}</b>)",
        ])

    # 3 Key AI Breakdown Insights
    ai_raw = data.get("ai_analysis_markdown", "")
    sections = extract_analysis_sections(ai_raw)

    lines.append("\n🧠 <b>LUẬN ĐIỂM CHIẾN LƯỢC:</b>")
    if sections["part1"]:
        lines.append(f"1️⃣ <b>Xu hướng:</b> {html.escape(sections['part1'][0])}")
    if sections["part2"]:
        lines.append(f"2️⃣ <b>Phái sinh & Cá voi:</b> {html.escape(sections['part2'][0])}")
    if sections["part3"]:
        lines.append(f"3️⃣ <b>Kế hoạch hành động:</b> {html.escape(sections['part3'][0])}")

    now_str = datetime.now().strftime("%H:%M:%S")
    lines.append(f"\n⏱ <i>Binance Live • Cập nhật lúc {now_str}</i>")

    return "\n".join(lines)


def format_detailed_analysis(data: Dict[str, Any]) -> str:
    """Format full analysis breakdown for users who click [Đọc chi tiết]."""
    symbol = data.get("target_symbol") or "TOKEN"
    ai_text = data.get("ai_analysis_markdown", "Không có dữ liệu chi tiết.")

    # Convert simple markdown headers to HTML for Telegram
    formatted = html.escape(ai_text)
    # Highlight section headers
    formatted = re.sub(r"(Phần\s+\d+:[^\n]+)", r"<b>\1</b>", formatted)
    # Highlight notes
    formatted = re.sub(r"(Note:[^\n]+)", r"<i>\1</i>", formatted)

    header = f"📊 <b>PHÂN TÍCH CHUYÊN SÂU: {html.escape(symbol)}</b>\n━━━━━━━━━━━━━━━━━━━━━\n"
    return header + formatted


def build_analysis_keyboard(symbol: str) -> InlineKeyboardMarkup:
    """Build compact interactive inline keyboard."""
    clean_sym = symbol.strip().upper()
    chart_url = f"https://www.binance.com/en/trade/{clean_sym}_USDT"
    if clean_sym.endswith("USDT"):
        chart_url = f"https://www.binance.com/en/trade/{clean_sym}"

    keyboard = [
        [
            InlineKeyboardButton("🔄 Cập nhật giá", callback_data=f"refresh:{clean_sym}"),
            InlineKeyboardButton("📖 Đọc chi tiết", callback_data=f"detail:{clean_sym}"),
        ],
        [
            InlineKeyboardButton("📈 Mở Binance Chart", url=chart_url),
        ],
    ]
    return InlineKeyboardMarkup(keyboard)
