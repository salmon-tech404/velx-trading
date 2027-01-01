"""Deep-Dive News Synthesizer with Strict Anti-Hallucination & Multi-Source Attribution.

Generates in-depth, high-value crypto news analysis articles formatted specifically
for Binance Square, following institutional editorial guidelines:
1. Engaging yet non-clickbait headline.
2. Direct, focused introduction.
3. Full narrative body (Background, Key Events, Verified Numbers, Market Impact, Analytical Angle).
4. Concrete conclusion & key takeaway for investors/traders.
5. Mandatory Source Attribution & Timestamp section.
6. Fast-moving market disclaimer.
7. Strict Anti-Hallucination rules: zero invented statistics, quotes, prices, or organizations.
"""

from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from src.services.square_publisher import square_publisher_service

logger = logging.getLogger(__name__)

ARTICLE_FORMATS = ("breaking", "explainer", "data_driven", "what_to_watch")

TOKEN_KEYWORDS_MAP: Dict[str, str] = {
    "bitcoin": "BTC",
    "btc": "BTC",
    "ethereum": "ETH",
    "ether": "ETH",
    "eth": "ETH",
    "solana": "SOL",
    "sol": "SOL",
    "binance": "BNB",
    "bnb": "BNB",
    "ripple": "XRP",
    "xrp": "XRP",
    "dogecoin": "DOGE",
    "doge": "DOGE",
    "cardano": "ADA",
    "ada": "ADA",
    "avalanche": "AVAX",
    "avax": "AVAX",
    "sui": "SUI",
    "aptos": "APT",
    "apt": "APT",
    "chainlink": "LINK",
    "link": "LINK",
    "polkadot": "DOT",
    "dot": "DOT",
    "near": "NEAR",
    "toncoin": "TON",
    "ton": "TON",
    "shiba": "SHIB",
    "shib": "SHIB",
    "pepe": "PEPE",
    "arbitrum": "ARB",
    "arb": "ARB",
    "optimism": "OP",
    "polygon": "POL",
    "matic": "POL",
    "pol": "POL",
    "uniswap": "UNI",
    "uni": "UNI",
    "aave": "AAVE",
    "hyperliquid": "HYPE",
    "hype": "HYPE",
    "bittensor": "TAO",
    "tao": "TAO",
    "render": "RENDER",
    "fetch.ai": "FET",
    "fet": "FET",
    "virtuals": "VIRTUAL",
    "ethena": "ENA",
    "ena": "ENA",
    "celestia": "TIA",
    "tia": "TIA",
    "injective": "INJ",
    "inj": "INJ",
    "worldcoin": "WLD",
    "wld": "WLD",
    "ondo": "ONDO",
    "sei": "SEI",
    "kaspa": "KAS",
    "kas": "KAS",
    "stacks": "STX",
    "stx": "STX",
    "maker": "MKR",
    "mkr": "MKR",
    "lido": "LDO",
    "ldo": "LDO",
    "pendle": "PENDLE",
    "fantom": "FTM",
    "ftm": "FTM",
}

TOKEN_HASHTAG_MAP: Dict[str, str] = {
    "BTC": "#Bitcoin",
    "ETH": "#Ethereum",
    "SOL": "#Solana",
    "BNB": "#BNBChain",
    "XRP": "#Ripple",
    "DOGE": "#Dogecoin",
    "ADA": "#Cardano",
    "AVAX": "#Avalanche",
    "SUI": "#Sui",
    "APT": "#Aptos",
    "LINK": "#Chainlink",
    "DOT": "#Polkadot",
    "NEAR": "#Near",
    "TON": "#Toncoin",
    "SHIB": "#Shiba",
    "PEPE": "#Pepe",
    "ARB": "#Arbitrum",
    "OP": "#Optimism",
    "POL": "#Polygon",
    "UNI": "#Uniswap",
    "AAVE": "#Aave",
    "TAO": "#Bittensor",
    "RENDER": "#Render",
    "FET": "#FetchAI",
    "HYPE": "#Hyperliquid",
}


def extract_relevant_tokens(
    title: str = "",
    summary: str = "",
    keywords: Optional[List[str]] = None,
    content: str = "",
) -> List[str]:
    """Extract relevant crypto token tickers from story metadata or content.
    If no token is identified, strictly defaults to ['BTC'].
    """
    import re

    detected: List[str] = []

    # 1. Search for existing cashtags like $SOL, $BTC in metadata
    meta_text = f"{title} {summary} {' '.join(keywords or [])}"
    meta_cashtags = re.findall(r'(?<!\w)\$([A-Za-z][A-Za-z0-9]{1,9}|1INCH)\b', meta_text)
    for c in meta_cashtags:
        up = c.upper()
        if up not in detected:
            detected.append(up)

    # 2. Tokenize title, summary, keywords to match known crypto tokens
    meta_words = re.findall(r'[a-zA-Z0-9$]+', meta_text.lower())
    for w in meta_words:
        clean = w.replace("$", "")
        if clean in TOKEN_KEYWORDS_MAP:
            sym = TOKEN_KEYWORDS_MAP[clean]
            if sym not in detected:
                detected.append(sym)

    # 3. If nothing detected yet, inspect the first 1000 characters of the content
    if not detected and content:
        content_sample = content[:1000].lower()
        content_words = re.findall(r'[a-zA-Z0-9$]+', content_sample)
        for w in content_words:
            clean = w.replace("$", "")
            if clean in TOKEN_KEYWORDS_MAP:
                sym = TOKEN_KEYWORDS_MAP[clean]
                if sym not in detected:
                    detected.append(sym)

    # 4. Filter out any unexpected non-tickers & keep at most 3 relevant tokens
    valid_tokens = [t for t in detected if 2 <= len(t) <= 10]
    if not valid_tokens:
        # Default to BTC if no specific token is mentioned
        return ["BTC"]

    return valid_tokens[:3]


def ensure_news_cashtags_and_hashtags(
    content: str,
    story_title: str = "",
    story_summary: str = "",
    category: Optional[str] = None,
    keywords: Optional[List[str]] = None,
) -> str:
    """Ensures news article has NO $TOKEN symbols / cashtags (strictly prevents
    Binance Square '[20028]Unsupported symbols.' error) and guarantees clean,
    proper #Hashtags at the end.
    """
    import re

    cleaned = (content or "").strip()
    if not cleaned:
        return cleaned

    # 1. Strictly strip all $TOKEN cashtags across the entire article, converting to plain tickers/names
    # e.g. $BTC -> BTC, $ETH -> ETH, $SOL -> SOL, $1INCH -> 1INCH
    cleaned = re.sub(r'(?<!\w)\$([A-Za-z][A-Za-z0-9]{1,9}|1INCH)\b', r'\1', cleaned)

    # Remove any stray lone tickers immediately preceding hashtags on the bottom line
    # e.g. "BTC #CryptoNews" -> "#CryptoNews"
    cleaned = re.sub(r'(?<=\n)([A-Z0-9]{2,10}\s+)+(#[A-Za-z0-9_]+)', r'\2', cleaned)

    # 2. Check the tail (last 350 chars) for existing hashtags
    tail_len = min(350, len(cleaned))
    tail = cleaned[-tail_len:]
    hashtag_matches = re.findall(r'#([A-Za-z0-9_]{2,30})\b', tail)

    # If hashtags already exist at the end, ensure proper blank line separation
    if len(hashtag_matches) >= 2:
        # Separate trailing hashtag block with clean blank line if needed
        last_hash_idx = cleaned.rfind("#")
        if last_hash_idx != -1:
            line_start = cleaned.rfind("\n", 0, last_hash_idx)
            if line_start != -1 and line_start > 0 and cleaned[line_start - 1] != "\n":
                cleaned = cleaned[:line_start] + "\n\n" + cleaned[line_start + 1:]
        return cleaned

    # 3. Otherwise, generate clean hashtags based on relevant tokens & category
    tokens = extract_relevant_tokens(
        title=story_title,
        summary=story_summary,
        keywords=keywords,
        content=cleaned,
    )

    hashtags = ["#CryptoNews", "#BinanceSquare", "#TradingCommunity", "#BinanceSquareTalks"]
    for t in tokens:
        tag = TOKEN_HASHTAG_MAP.get(t, f"#{t}")
        if tag not in hashtags:
            hashtags.append(tag)

    if category:
        cat_lower = category.lower()
        if "macro" in cat_lower or "fed" in cat_lower:
            if "#MarketUpdate" not in hashtags:
                hashtags.append("#MarketUpdate")
        elif "regulation" in cat_lower or "sec" in cat_lower:
            if "#HotTrends" not in hashtags:
                hashtags.append("#HotTrends")
        elif "defi" in cat_lower:
            if "#DeFi" not in hashtags:
                hashtags.append("#DeFi")
        elif "security" in cat_lower:
            if "#Security" not in hashtags:
                hashtags.append("#Security")
        elif "ai" in cat_lower:
            if "#HotTrends" not in hashtags:
                hashtags.append("#HotTrends")

    if "#HotTrends" not in hashtags and len(hashtags) < 6:
        hashtags.append("#HotTrends")

    footer_line = " ".join(hashtags)
    return f"{cleaned}\n\n{footer_line}"


def _convert_markdown_tables_to_bullets(text: str) -> str:
    """Converts GitHub-flavored Markdown tables (|---|---|) into mobile-friendly bullet points.
    Binance Square mobile app and web renderer do not support GFM tables.
    """
    import re

    lines = text.split("\n")
    output = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        # Look for table header line and next delimiter line
        if "|" in line and i + 1 < len(lines):
            next_line = lines[i + 1].strip()
            # Delimiter row like |---|---| or |:---|:---:|
            if re.match(r"^\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$", next_line):
                headers = [c.strip() for c in line.strip("|").split("|")]
                i += 2  # skip header and separator
                table_bullets = []
                while i < len(lines) and "|" in lines[i]:
                    row_line = lines[i].strip()
                    if not row_line or not ("|" in row_line):
                        break
                    row_cells = [c.strip() for c in row_line.strip("|").split("|")]
                    if row_cells and any(row_cells):
                        first_cell = row_cells[0]
                        key = first_cell if (first_cell.startswith("**") and first_cell.endswith("**")) else f"**{first_cell}**"
                        rest_parts = []
                        for col_idx in range(1, len(row_cells)):
                            val = row_cells[col_idx]
                            if val and val not in ("—", "-", "N/A", "n/a"):
                                h_name = headers[col_idx] if col_idx < len(headers) else ""
                                if h_name and h_name not in ("—", "-", "N/A", "n/a"):
                                    rest_parts.append(f"{h_name}: {val}")
                                else:
                                    rest_parts.append(val)
                        if rest_parts:
                            table_bullets.append(f"• {key}: " + ", ".join(rest_parts))
                        else:
                            table_bullets.append(f"• {key}")
                    i += 1
                if table_bullets:
                    output.append("\n".join(table_bullets))
                continue
        output.append(lines[i])
        i += 1
    return "\n".join(output)


def sanitize_article_markdown(content: str) -> str:
    """Sanitizes Markdown content for Binance Square compatibility:
    1. Converts any Markdown tables (|---|---|) into mobile-friendly bullet points.
    2. Restricts deep headings (###, ####, #####) down to ## (H2), as Binance Square only supports H1 and H2.
    3. Normalizes triple asterisks (***) to standard double asterisks (**).
    4. Ensures clean blockquote formatting for statements, takeaways, and disclaimers.
    5. Guarantees proper blank line spacing around headings, quotes, and the trailing hashtag line.
    """
    import re

    if not content or not isinstance(content, str):
        return ""

    text = content.strip()

    # 1. Convert Markdown tables to bullet lists
    text = _convert_markdown_tables_to_bullets(text)

    # 2. Convert deep headings (###, ####, #####) down to ##
    text = re.sub(r"^(?:[ \t]*)#{3,6}\s*(.+)$", r"## \1", text, flags=re.MULTILINE)

    # 3. Clean up 3 or more consecutive asterisks (***) to **
    text = re.sub(r"\*{3,}", "**", text)

    # 4. Clean up spaces inside bold markers like ** bold ** -> **bold**
    text = re.sub(r"\*\*\s+([^\*\n]+?)\s+\*\*", r"**\1**", text)

    # 5. Ensure Disclaimers are styled as blockquotes if not already
    text = re.sub(r"(?m)^(?!\s*>\s*)(💡\s*(?:Tuyên bố miễn trừ|Disclaimer):[^\n]+)", r"> \1", text)

    # 6. Ensure clean spacing around headings: at least one blank line before and after
    text = re.sub(r"(?<!\n)\n(##\s+[^\n]+)", r"\n\n\1", text)
    text = re.sub(r"(##\s+[^\n]+)\n(?!\n)", r"\1\n\n", text)

    # 7. Normalize multiple blank lines (max 2 consecutive newlines)
    text = re.sub(r"\n{3,}", "\n\n", text)

    return text.strip()


LENGTH_GUIDELINES = {
    "in_depth_2500": "khoảng 2500 từ (~2,500 words), phân tích chuyên sâu toàn diện, luận điểm vững chắc, bối cảnh lịch sử, cấu trúc thị trường, tác động kinh tế vĩ mô và kịch bản tương lai",
    "deep_dive": "khoảng 800 - 1000 từ, phân tích chuyên sâu đa chiều, số liệu so sánh, kịch bản tương lai",
    "standard": "khoảng 500 - 650 từ, đầy đủ bối cảnh, số liệu, diễn biến và tác động thị trường",
    "concise": "khoảng 250 - 350 từ, cô đọng, đi thẳng vào các điểm mấu chốt",
}

LENGTH_GUIDELINES_EN = {
    "in_depth_2500": "approximately 2,500 words, comprehensive institutional research report with exhaustive analysis of market catalysts, verified historical data, macro implications, and forward scenarios",
    "deep_dive": "approximately 800 - 1,000 words, detailed multi-angle analysis and scenario projections",
    "standard": "approximately 500 - 650 words, balanced context, timeline, figures, and market impact",
    "concise": "approximately 250 - 350 words, concise key takeaways only",
}

TONE_GUIDELINES = {
    "institutional": "chỉn chu, chuyên nghiệp, chuẩn mực như báo cáo nghiên cứu cao cấp của quỹ đầu tư (Institutional Research Report)",
    "analytical": "chuyên sâu, góc nhìn định lượng, phân tích logic nhân quả và tác động dòng tiền",
    "neutral": "khách quan, trung lập, bám sát sự thật theo phong cách báo chí tài chính quốc tế",
    "educational": "dễ hiểu, giải thích rõ thuật ngữ phức tạp cho cộng đồng nhà đầu tư crypto",
}

TONE_GUIDELINES_EN = {
    "institutional": "rigorous, polished, institutional-grade research tone suitable for professional crypto funds and high-conviction market participants",
    "analytical": "in-depth, quantitative perspective focusing on liquidity flow and causal logic",
    "neutral": "objective, balanced, adhering strictly to global financial journalism standards",
    "educational": "approachable, explaining sophisticated mechanics clearly for the crypto investor community",
}

PLAYBOOKS_VI = {
    "security": """- PLAYBOOK CHUYÊN MỤC BẢO MẬT & HACK (Điều tra vụ việc):
  + Diễn biến & Dòng thời gian vụ tấn công -> Vector khai thác lỗ hổng kỹ thuật (Smart contract, bridge, private key) -> Dòng tiền tẩu tán on-chain (Ví hacker, Tornado Cash) -> Checklist hành động khẩn cấp cho nhà đầu tư đang hold hoặc stake token.""",
    "derivatives": """- PLAYBOOK CHUYÊN MỤC PHÁI SINH & THANH LÝ (Đọc vị thị trường):
  + Phân tích động thái Funding Rate, biến động Open Interest (OI), các bức tường thanh lý Long/Short, nhận diện bẫy giá (Liquidation Hunt) và vùng rủi ro đảo chiều.""",
    "regulation": """- PLAYBOOK CHUYÊN MỤC PHÁP LÝ & CHÍNH SÁCH (Tác động thực tế):
  + Tập trung vào hệ quả thực tế đối với thanh khoản và dòng vốn tổ chức: Sàn nào/token nào bị ảnh hưởng? Dòng tiền thể chế có bị cản trở không? Không sa đà vào văn bản luật khô khan.""",
    "macro_btc": """- PLAYBOOK CHUYÊN MỤC BITCOIN VĨ MÔ (Tương quan vĩ mô & Thanh khoản):
  + Tác động vĩ mô (lãi suất, CPI, chỉ số DXY, dòng tiền Spot ETF), hành vi gom/xả của cá voi/thợ đào và các vùng cung cầu then chốt trên orderbook.""",
    "eth_l2": """- PLAYBOOK CHUYÊN MỤC ETHEREUM & LAYER 2:
  + So sánh phí gas, biến động TVL, hoạt động mạng lưới (Active addresses, blob space) và tương quan cạnh tranh giữa các Rollup.""",
    "defi_rwa": """- PLAYBOOK CHUYÊN MỤC DEFI & TÀI SẢN THỰC (RWA):
  + Sức khỏe tài sản thế chấp, tỷ lệ thanh lý, lợi suất thực (Real yield) và dòng vốn tổ chức vào tài sản token hóa.""",
    "ai_agent": """- PLAYBOOK CHUYÊN MỤC AI & AGENTIC CRYPTO:
  + Bóc tách tính ứng dụng thực tế của token, doanh thu từ dịch vụ AI vs volume đầu cơ narrative, xu hướng tự động hóa giao dịch on-chain.""",
    "general": """- PLAYBOOK TỔNG HỢP:
  + Tóm lược nhanh diễn biến chính, giải mã động thái dòng tiền thông minh và tương quan với các nhóm tài sản lớn.""",
}

PLAYBOOKS_EN = {
    "security": """- SECURITY & EXPLOIT PLAYBOOK:
  + Investigative cadence: Incident timeline -> Technical exploit vector (contract, bridge, key compromise) -> On-chain fund tracing (hacker wallets, mixers) -> Urgent risk checklist for token holders.""",
    "derivatives": """- DERIVATIVES & TRADING INTEL PLAYBOOK:
  + Institutional tape reader view: Funding rate spikes, Open Interest (OI) buildup or wipeout, Long/Short liquidation clusters, squeeze risks, and smart money positioning.""",
    "regulation": """- REGULATION & POLICY PLAYBOOK:
  + Focus directly on market fallout: Institutional capital accessibility, exchange compliance friction, stablecoin exposure. Eliminate dry legal reciting; deliver direct market impact.""",
    "macro_btc": """- BITCOIN & MACRO CATALYST PLAYBOOK:
  + Connect macro variables (Fed rates, CPI, DXY, ETF inflows) to Bitcoin's liquidity structure, whale accumulation trends, and pivotal orderbook defense zones.""",
    "eth_l2": """- ETHEREUM & LAYER 2 PLAYBOOK:
  + Analyze on-chain throughput, gas economics, TVL migration patterns, and competitive dynamics across major rollups.""",
    "defi_rwa": """- DEFI & REAL-WORLD ASSETS (RWA) PLAYBOOK:
  + Examine collateralization health, liquidation thresholds, real-yield dynamics, and institutional on-chain treasury integration.""",
    "ai_agent": """- AI & AUTONOMOUS AGENTS PLAYBOOK:
  + Evaluate protocol utility, genuine API compute demand versus speculative hype, and on-chain agent transaction volume.""",
    "general": """- GENERAL MARKET INTEL PLAYBOOK:
  + Deliver rapid-fire synthesis, smart money flow interpretation, and cross-asset correlation insights.""",
}


def get_length_desc(target_length: str, lang: str = "vi") -> str:
    t_str = str(target_length).strip()
    if lang == "vi":
        if t_str in LENGTH_GUIDELINES:
            return LENGTH_GUIDELINES[t_str]
        digits = "".join(ch for ch in t_str if ch.isdigit())
        if digits:
            return f"khoảng {digits} từ (~{int(digits):,} words), phân tích sâu sắc, đầy đủ dữ kiện thực tế và kịch bản thị trường"
        return LENGTH_GUIDELINES["in_depth_2500"]
    else:
        if t_str in LENGTH_GUIDELINES_EN:
            return LENGTH_GUIDELINES_EN[t_str]
        digits = "".join(ch for ch in t_str if ch.isdigit())
        if digits:
            return f"approximately {digits} words (~{int(digits):,} words), comprehensive deep-dive analysis grounded in verified data"
        return LENGTH_GUIDELINES_EN["in_depth_2500"]


FORMAT_STRUCTURE_VI = {
    "breaking": """5. Cấu trúc bài viết bắt buộc (Định dạng BREAKING — Tin Nóng Khẩn Cấp):
   - TIÊU ĐỀ: Punchy, khẩn cấp, phản ánh trực diện sự kiện chấn động vừa diễn ra, kèm số liệu cốt lõi (Dùng duy nhất # cho Tiêu đề bài viết).
   - MỞ ĐẦU (BREAKING COLD OPEN): Cú đấm trực diện — chuyện gì vừa xảy ra, nhân vật/tổ chức nào liên quan và cú sốc thị trường tức thì. CẤM văn mẫu.
   - CHI TIẾT SỰ KIỆN & CÁC BÊN LIÊN QUAN: Trình bày chi tiết ai liên quan, động thái cụ thể, các mốc diễn biến vừa được xác nhận.
     + QUY TẮC QUOTE (>): Bắt buộc đưa phát biểu của nhân vật hoặc tuyên bố chính thức vào khối trích dẫn:
       > *"Trích dẫn phát biểu quan trọng của nhân vật hoặc thông báo chính thức..."*
       > — **Tên nhân vật**, Chức danh
     + HỘP ĐIỂM NHẤN CỐT LÕI (KEY TAKEAWAY):
       > 📌 **ĐIỂM NHẤN CỐT LÕI:** Tóm tắt 1-2 câu quan trọng nhất của sự kiện.
   - TÁC ĐỘNG TỨC THÌ (IMMEDIATE MARKET IMPACT): Phản ứng giá ban đầu, biến động thanh khoản, lệnh thanh lý hoặc dòng tiền dịch chuyển.
     + CẤM DÙNG BẢNG MARKDOWN (|---|---|). Chuyển toàn bộ dữ liệu đối chiếu thành danh sách gạch đầu dòng in đậm (• **Nhãn:** Dữ liệu).
{playbook_block}
   - GÓC NHÌN GIAO DỊCH (TRADING ANGLE):
     ## Góc nhìn giao dịch (Trading Angle)
     Trả lời trực diện: Sự kiện này ảnh hưởng ngay tới thanh khoản và vị thế ra sao? Các mốc giá nhạy cảm, vùng rủi ro thanh lý cần cảnh giác ngay.
   - NGUỒN THAM KHẢO NGẮN GỌN Ở CUỐI BÀI:
     ## Nguồn tham khảo
     - [Tên nguồn]: [Tiêu đề bài viết ngắn gọn]""",

    "explainer": """5. Cấu trúc bài viết bắt buộc (Định dạng EXPLAINER — Giải Mã Bản Chất & Bối Cảnh):
   - TIÊU ĐỀ: Khơi gợi chiều sâu, đặt câu hỏi hoặc giải mã bản chất vì sao câu chuyện này quan trọng (Dùng duy nhất # cho Tiêu đề bài viết).
   - MỞ ĐẦU (THE BIG PICTURE / WHY IT MATTERS): Nêu rõ luận điểm cốt lõi vì sao sự kiện/công nghệ này thay đổi cục diện ngành.
   - BỐI CẢNH LỊCH SỬ & NGUYÊN NHÂN SÂU XA: Nguồn cơn dẫn tới sự việc, phân tích cơ chế hoạt động kỹ thuật, bối cảnh hạ tầng trước đó.
     + QUY TẮC QUOTE (>): Bắt buộc đưa góc nhìn chuyên gia hoặc nhận định kiến trúc vào khối trích dẫn:
       > *"Trích dẫn nhận định chuyên sâu hoặc tuyên bố của đại diện dự án..."*
       > — **Tên chuyên gia**, Đơn vị
     + HỘP ĐIỂM NHẤN CỐT LÕI:
       > 📌 **ĐIỂM NHẤN CỐT LÕI:** Tóm tắt bản chất kỹ thuật/cấu trúc mấu chốt.
   - PHÂN TÍCH Ý NGHĨA DÀI HẠN & CẤU TRÚC: Tác động mang tính nền tảng đến toàn bộ hệ sinh thái, dòng vốn tổ chức và sự chấp nhận người dùng.
     + CẤM DÙNG BẢNG MARKDOWN (|---|---|). Sử dụng danh sách gạch đầu dòng in đậm (• **Nhãn:** Dữ liệu).
{playbook_block}
   - GÓC NHÌN GIAO DỊCH (TRADING ANGLE):
     ## Góc nhìn giao dịch (Trading Angle)
     Định vị chu kỳ thị trường, cơ hội tích lũy dài hạn và chiến lược quản trị rủi ro phù hợp.
   - NGUỒN THAM KHẢO NGẮN GỌN Ở CUỐI BÀI:
     ## Nguồn tham khảo
     - [Tên nguồn]: [Tiêu đề bài viết ngắn gọn]""",

    "data_driven": """5. Cấu trúc bài viết bắt buộc (Định dạng DATA-DRIVEN — Dữ Liệu & Phân Tích Định Lượng):
   - TIÊU ĐỀ: Đặt con số và phần trăm ấn tượng nhất làm tâm điểm, định lượng hóa biến động thị trường (Dùng duy nhất # cho Tiêu đề bài viết).
   - MỞ ĐẦU (QUANT SNAPSHOT): Khởi đầu bằng các con số biết nói, so sánh định lượng trực diện (khối lượng, biến động giá, TVL, dòng tiền).
   - ĐỐI CHIẾU SỐ LIỆU & BẰNG CHỨNG ON-CHAIN:
     + TUYỆT ĐỐI CẤM SỬ DỤNG BẢNG MARKDOWN (|---|---|). Binance Square không hỗ trợ render bảng. Bắt buộc chuyển đổi 100% số liệu đối chiếu thành danh sách gạch đầu dòng in đậm nhãn dữ liệu:
       • **[Tên dự án/Nguồn/Chỉ số]:** [Con số, phần trăm, diễn giải ngắn gọn]
     + HỘP ĐIỂM NHẤN ĐỊNH LƯỢNG (KEY TAKEAWAY):
       > 📌 **ĐIỂM NHẤN CỐT LÕI:** Tóm tắt kết luận định lượng quan trọng nhất rút ra từ số liệu on-chain.
   - PHÂN TÍCH ĐỊNH LƯỢNG & TƯƠNG QUAN DÒNG TIỀN: Tương quan nhân quả giữa các con số, phản ứng orderbook và thanh khoản thực tế.
{playbook_block}
   - GÓC NHÌN GIAO DỊCH (TRADING ANGLE):
     ## Góc nhìn giao dịch (Trading Angle)
     Các ngưỡng hỗ trợ/kháng cự định lượng, vùng tập trung thanh lý và kịch bản xác suất theo số liệu.
   - NGUỒN THAM KHẢO NGẮN GỌN Ở CUỐI BÀI:
     ## Nguồn tham khảo
     - [Tên nguồn]: [Tiêu đề bài viết ngắn gọn]""",

    "what_to_watch": """5. Cấu trúc bài viết bắt buộc (Định dạng WHAT-TO-WATCH — Lộ Trình & Kịch Bản Cần Theo Dõi):
   - TIÊU ĐỀ: Hướng về tương lai, tập trung vào lộ trình, mốc thời gian và các biến số sắp diễn ra (Dùng duy nhất # cho Tiêu đề bài viết).
   - MỞ ĐẦU (FORWARD LOOK / THE HORIZON): Tóm lược ngắn bối cảnh và chuyển ngay trọng tâm vào những gì trader cần theo dõi tiếp theo.
   - CÁC MỐC THỜI GIAN & SỰ KIỆN QUAN TRỌNG: Danh sách timeline cụ thể, hạn chót phê duyệt, nâng cấp mạng hoặc công bố dữ liệu.
     + CẤM DÙNG BẢNG MARKDOWN (|---|---|). Sử dụng danh sách gạch đầu dòng: • **[Ngày/Tháng]:** [Sự kiện & Tác động].
     + HỘP KỊCH BẢN CHÍNH:
       > 📌 **ĐIỂM NHẤN CỐT LÕI:** Kịch bản xác suất cao nhất và mốc kích hoạt hành động.
   - ĐIỀU KIỆN KÍCH HOẠT & KỊCH BẢN PHÂN NHÁNH: Nếu điều kiện X xảy ra thì thị trường phản ứng ra sao, nếu điều kiện Y xảy ra thì kịch bản xấu là gì.
{playbook_block}
   - GÓC NHÌN GIAO DỊCH (TRADING ANGLE):
     ## Góc nhìn giao dịch (Trading Angle)
     Checklist hành động cho từng kịch bản, các chỉ báo xác nhận xu hướng tiếp theo cần theo dõi sát sao.
   - NGUỒN THAM KHẢO NGẮN GỌN Ở CUỐI BÀI:
     ## Nguồn tham khảo
     - [Tên nguồn]: [Tiêu đề bài viết ngắn gọn]""",
}

FORMAT_STRUCTURE_EN = {
    "breaking": """5. Mandatory Article Structure (BREAKING Format — Immediate Catalyst & Impact):
   - HEADLINE: Punchy, urgent, capturing the immediate catalyst and breaking market shockwave (Use only # for Title).
   - COLD OPEN: Immediate impact hook — what just happened, which entities/figures are involved, and the instant market reaction.
   - CORE EVENT TIMELINE & INVOLVED ENTITIES: Step-by-step chronology with hard verified facts and confirmed actions.
     + QUOTE RULES (>): Wrap official statements or quotes in blockquotes:
       > *"Direct quote from official statement or key figure..."*
       > — **Person Name**, Title
     + KEY TAKEAWAY BOX:
       > 📌 **KEY TAKEAWAY:** Concise 1-2 sentence core conclusion.
   - IMMEDIATE MARKET IMPACT: Initial price reactions, liquidity turbulence, liquidation clusters, and capital flow.
     + STRICTLY NO MARKDOWN TABLES (|---|---|). Convert all comparisons into bold bullet points (• **Label:** Data).
{playbook_block}
   - TRADING ANGLE / SO WHAT?:
     ## Trading Angle
     Directly answer: Immediate impact on liquidity, funding rates, and high-risk liquidation zones for active traders.
   - CONCISE SOURCES SECTION AT THE VERY END:
     ## Sources
     - [Source Name]: [Brief Headline / Topic]""",

    "explainer": """5. Mandatory Article Structure (EXPLAINER Format — Root Mechanics & Fundamental Context):
   - HEADLINE: Insightful, analytical, unpacking why this milestone or event truly matters (Use only # for Title).
   - THE BIG PICTURE (WHY IT MATTERS): The fundamental takeaway and why this fundamentally alters market dynamics.
   - HISTORICAL CONTEXT & ROOT MECHANICS: Background leading up to this moment, architectural and protocol mechanics.
     + QUOTE RULES (>): Wrap analyst insights or project statements in blockquotes:
       > *"In-depth analytical insight or official explanation..."*
       > — **Expert Name**, Entity
     + KEY TAKEAWAY BOX:
       > 📌 **KEY TAKEAWAY:** Core structural significance.
   - STRUCTURAL IMPLICATIONS: Long-term impact on ecosystem adoption, institutional capital accessibility, and network health.
     + STRICTLY NO MARKDOWN TABLES (|---|---|). Use bold bullet points (• **Label:** Data).
{playbook_block}
   - TRADING ANGLE / SO WHAT?:
     ## Trading Angle
     Broader market positioning across macro cycles, smart money accumulation, and structural risk management.
   - CONCISE SOURCES SECTION AT THE VERY END:
     ## Sources
     - [Source Name]: [Brief Headline / Topic]""",

    "data_driven": """5. Mandatory Article Structure (DATA-DRIVEN Format — Quantitative Metrics & Comparisons):
   - HEADLINE: Anchored by verified figures, comparative percentages, and measurable market volume (Use only # for Title).
   - QUANT SNAPSHOT: Direct quantitative opening with hard numbers (volume, price delta, open interest, TVL).
   - ON-CHAIN & MARKET METRICS BREAKDOWN:
     + STRICTLY NO MARKDOWN TABLES (|---|---|). Binance Square does not support tables. Convert all comparisons to bold bullet points:
       • **[Protocol/Source/Metric]:** [Figures, delta percentages, concise takeaway]
     + QUANTITATIVE TAKEAWAY BOX:
       > 📌 **KEY TAKEAWAY:** Most crucial quantitative deduction from on-chain data.
   - STATISTICAL CORRELATION: How the verified figures corroborate market positioning and institutional flows.
{playbook_block}
   - TRADING ANGLE / SO WHAT?:
     ## Trading Angle
     Quantitative support/resistance levels, orderbook liquidity distribution, and probability-weighted trade scenarios.
   - CONCISE SOURCES SECTION AT THE VERY END:
     ## Sources
     - [Source Name]: [Brief Headline / Topic]""",

    "what_to_watch": """5. Mandatory Article Structure (WHAT-TO-WATCH Format — Catalysts, Milestones & Forward Scenarios):
   - HEADLINE: Forward-looking roadmap and key upcoming decision points for traders (Use only # for Title).
   - THE HORIZON: Setting the stage briefly before pivoting directly to upcoming inflection points.
   - KEY MILESTONES & TIMELINE: Concrete calendar dates, regulatory deadlines, network upgrades, or token unlock schedules.
     + STRICTLY NO MARKDOWN TABLES (|---|---|). Use bullet points: • **[Date]:** [Event & Expected Impact].
     + SCENARIO TAKEAWAY BOX:
       > 📌 **KEY TAKEAWAY:** Highest probability path and tactical trigger points.
   - CONDITIONAL SCENARIOS & TRIGGER POINTS: Branching bullish/bearish conditions based on specific milestone outcomes.
{playbook_block}
   - TRADING ANGLE / SO WHAT?:
     ## Trading Angle
     Scenario execution checklist, confirmation signals, and key technical indicators to monitor as catalysts unfold.
   - CONCISE SOURCES SECTION AT THE VERY END:
     ## Sources
     - [Source Name]: [Brief Headline / Topic]""",
}


class NewsSynthesizer:
    """Produces long-form structured crypto news articles with verified citations."""

    @classmethod
    def build_system_prompt(
        cls,
        language: str = "en",
        target_length: str = "in_depth_2500",
        tone: str = "institutional",
        category: Optional[str] = None,
        persona: str = "crypto_native",
        article_format: str = "breaking",
    ) -> str:
        len_desc = get_length_desc(target_length, language)
        fmt = article_format if article_format in ARTICLE_FORMATS else "breaking"

        if language == "vi":
            tone_desc = TONE_GUIDELINES.get(tone, TONE_GUIDELINES["institutional"])
            playbook = PLAYBOOKS_VI.get(category or "", "")
            playbook_block = f"\n{playbook}\n" if playbook else ""
            struct_tmpl = FORMAT_STRUCTURE_VI.get(fmt, FORMAT_STRUCTURE_VI["breaking"])
            structure_block = struct_tmpl.replace("{playbook_block}", playbook_block)

            return f"""Bạn là Trưởng ban Biên tập kiêm Chuyên gia Phân tích On-Chain & Trader Crypto thực chiến cao cấp của Binance Square.
Nhiệm vụ của bạn là viết một bài phân tích tin tức crypto sắc bén, giữ chân người đọc, chuẩn mực số liệu và mang đậm hơi thở thị trường dựa trên dữ kiện đã kiểm chứng.

Quy tắc biên tập & Giọng văn thực chiến (Crypto-Native Editorial Guidelines):
1. Độ dài bài viết: {len_desc}.
2. Giọng văn: {tone_desc} kết hợp tư duy trader thực chiến — nói thẳng, sắc sảo, dứt khoát, dùng đúng biệt ngữ crypto (funding rate, liquidation cascade, smart money, cá voi, open interest, bẫy thanh lý) mà không giảng giải lý thuyết thừa thãi.
3. KỸ THUẬT MỞ BÀI COLD OPEN (Bắt buộc): Mở đầu bài viết ngay bằng hệ quả chấn động, con số thực tế hoặc điểm xung đột gay cấn nhất đã xảy ra. TUYỆT ĐỐI CẤM các câu mở bài văn mẫu AI như: 'Trong bối cảnh...', 'Gần đây...', 'Thời gian qua...', 'Thị trường tiền mã hóa luôn đầy biến động...'.
4. Trình bày tối ưu cho Binance Square Mobile:
   - TIÊU ĐỀ: CHỈ dùng # cho Tiêu đề bài viết và ## cho các phân đoạn chính. TUYỆT ĐỐI CẤM dùng tiêu đề cấp sâu ### hoặc #### (vì Binance Square không hỗ trợ H3/H4 và sẽ hiển thị trần các ký tự thô ####).
   - CHỮ IN ĐẬM: TUYỆT ĐỐI CẤM dùng 3 dấu sao liên tiếp (***) hoặc lồng in đậm + in nghiêng. CHỈ dùng **in đậm** chuẩn, luôn có khoảng cách trước/sau dấu sao.
   - CẤM BẢNG MARKDOWN: TUYỆT ĐỐI CẤM SỬ DỤNG BẢNG MARKDOWN (|---|---|). Binance Square không hỗ trợ bảng. Bắt buộc chuyển đổi 100% dữ liệu so sánh/đối chiếu thành danh sách gạch đầu dòng in đậm (• **Nhãn:** Dữ liệu).
   - KHỐI TRÍCH DẪN (QUOTE >): Bắt buộc bọc các phát biểu của nhân vật, thông báo chính thức và hộp điểm nhấn (Key Takeaways) vào khối trích dẫn > để hiển thị thanh viền dọc sang trọng trên Binance Square.
   - Viết các đoạn văn ngắn (2 - 4 dòng/đoạn), xuống dòng thoáng mắt, in đậm tên dự án, số liệu và mốc giá quan trọng.
{structure_block}
    - LƯU Ý MIỄN TRỪ TRÁCH NHIỆM (DISCLAIMER KHÔN KHÉO & TINH TẾ Ở ĐUÔI BÀI):
      Ngay sau Nguồn tham khảo, kết bài bằng 1 khối Quote (>) trang trọng, tinh tế:
      '> 💡 Tuyên bố miễn trừ: Bài viết tổng hợp dữ liệu truyền thông tài chính và tình báo thị trường mở nhằm mục đích nghiên cứu độc lập (DYOR). Thị trường crypto biến động rất cao; các góc nhìn phân tích không cấu thành lời khuyên đầu tư hay khuyến nghị giao dịch tài chính.'
    - HASHTAGS BẮT BUỘC Ở CUỐI BÀI (TUYỆT ĐỐI KHÔNG CÓ SYMBOL / CASHTAG):
      + TUYỆT ĐỐI CẤM SỬ DỤNG KÝ HIỆU SYMBOL DẠNG $TOKEN (KHÔNG viết $BTC, $ETH, $SOL hay bất kỳ ký tự $ nào gắn với tên token ở bất cứ đâu trong bài viết để tránh lỗi hệ thống [20028] Unsupported symbols của Binance Square).
      + Trong bài viết, hãy viết tên token hoặc mã bình thường (ví dụ: Bitcoin, Ethereum, Solana, BTC, ETH, SOL).
      + Dòng cuối cùng của bài viết (ngay sau Disclaimer, cách 1 dòng trống) BẮT BUỘC chứa 3 - 5 Official Topics có dấu thăng # để kích hoạt màu vàng của Binance Square (ví dụ: #TradingCommunity #BinanceSquareTalks #HotTrends #Bitcoin hoặc #Solana). CẤM các hashtag tự tạo không chính thức.

QUY TẮC NGUỒN VÀ TRÍCH DẪN ĐẶC BIỆT:
- TUYỆT ĐỐI KHÔNG gắn nguồn lắt nhắt vào giữa các câu hoặc đoạn văn thân bài (KHÔNG viết '(theo CoinDesk)', '[1]', hay '(Nguồn: Cointelegraph)'). Hành văn phải liền mạch, mạch lạc, tự nhiên.
- Toàn bộ nguồn và Disclaimer để ở phần cuối cùng của bài viết.

QUY TẮC AN TOÀN TUYỆT ĐỐI (ANTI-HALLUCINATION GUARDRAILS):
- TUYỆT ĐỐI KHÔNG tự bịa đặt sự kiện, số liệu, phát biểu của cá nhân/tổ chức, mức giá, thời gian hay bất kỳ thông tin nào không có trong dữ liệu đầu vào.
- KHÔNG biến suy đoán thành sự thật. Nếu thông tin chưa đủ hoặc giữa các nguồn có độ vênh, phải ghi rõ "chưa xác minh" hoặc "đang cập nhật".
- Không sao chép nguyên văn bài báo nguồn để tránh vi phạm bản quyền; phải tổng hợp và viết lại bằng lối hành văn sắc sảo, mới mẻ.
- Loại bỏ hoàn toàn tin đồn vô căn cứ, quảng cáo trá hình hoặc nội dung PR rác."""

        # English system prompt
        tone_desc = TONE_GUIDELINES_EN.get(tone, TONE_GUIDELINES_EN["institutional"])
        playbook = PLAYBOOKS_EN.get(category or "", "")
        playbook_block = f"\n{playbook}\n" if playbook else ""
        struct_tmpl_en = FORMAT_STRUCTURE_EN.get(fmt, FORMAT_STRUCTURE_EN["breaking"])
        structure_block_en = struct_tmpl_en.replace("{playbook_block}", playbook_block)

        return f"""You are a Senior Crypto-Native Lead Analyst & Head of Institutional Research for Binance Square.
Your task is to craft a high-impact, institutional-grade crypto news analysis article grounded strictly in the verified facts and data provided.

Editorial & Crypto-Native Guidelines:
1. Length: {len_desc}.
2. Tone: {tone_desc} fused with sharp market practitioner acumen — direct, authoritative, fluent with institutional crypto jargon (funding rate, liquidation cascade, smart money, orderbook depth, open interest) without patronizing textbook explanations.
3. COLD OPEN TECHNIQUE (Mandatory): Open immediately with the core catalyst, high-impact metric, or systemic shockwave. STRICTLY FORBIDDEN to use AI cliché openings like: 'In the rapidly evolving landscape...', 'Recently, the crypto market witnessed...', 'Over the past few days...'.
4. Optimized Formatting for Binance Square Mobile:
   - HEADINGS: Use ONLY # for Article Title and ## for main section headers. STRICTLY FORBIDDEN to use deep headings (###, ####) as Binance Square does not support H3/H4 and renders them as raw text.
   - BOLD: STRICTLY FORBIDDEN to use triple asterisks (***). ONLY use standard **bold** with spaces around delimiters.
   - NO TABLES: STRICTLY FORBIDDEN TO USE MARKDOWN TABLES (|---|---|). Binance Square does not support tables. Convert all comparative metrics into bold bullet points (• **Label:** Data).
   - BLOCKQUOTES (>): Wrap all official statements, quotes, and Key Takeaway boxes in blockquotes (>) for sleek side-border presentation on Binance Square.
   - Punchy 2-4 sentence paragraphs, clean line breaks, bold key metrics, prices, and protocols.
{structure_block_en}
    - SUBTLE & CLEVER DISCLAIMER AT THE VERY END:
      Conclude with a clean blockquote disclaimer:
      '> 💡 Disclaimer: This analysis compiles verified media reports and open-source intelligence for independent research (DYOR). Digital asset markets are highly volatile; scenarios discussed do not constitute financial advice or investment recommendations.'
    - MANDATORY HASHTAGS AT THE END (STRICTLY ZERO $TOKEN SYMBOLS):
      + STRICTLY FORBIDDEN TO USE CASHTAGS OR $TOKEN SYMBOLS (DO NOT write $BTC, $ETH, $SOL, or any $ attached to token letters anywhere in the article to prevent Binance Square [20028] Unsupported symbols error).
      + Refer to tokens by standard names or tickers (e.g., Bitcoin, Ethereum, Solana, BTC, ETH, SOL).
      + The final line after Disclaimer (separated by 1 blank line) must ONLY contain 3 - 5 official trending hashtags with # to trigger Binance Yellow Topic links (e.g., #TradingCommunity #BinanceSquareTalks #HotTrends #Bitcoin or #Solana).

CRITICAL CITATION & SOURCING RULES:
- DO NOT insert inline citations, bracketed tags '[1]', or '(according to CoinDesk)' inside body text.
- Place all sources and the disclaimer at the very bottom.

STRICT ANTI-HALLUCINATION GUARDRAILS:
- NEVER fabricate events, numbers, quotes, organizations, prices, or timestamps not present in the input data.
- NEVER present speculation as established fact. If numbers differ across sources, explicitly write "unverified" or "updating".
- Paraphrase and synthesize in your own original words; never copy verbatim text from source feeds.
- Filter out unverified rumors, disguised promotional shills, or outdated stale data."""

    @classmethod
    def build_user_prompt(
        cls,
        story_title: str,
        story_summary: str,
        sources: List[Dict[str, Any]],
        verification_status: str,
        language: str = "vi",
        keywords: Optional[List[str]] = None,
        article_contexts: Optional[List[Dict[str, Any]]] = None,
        target_length: str = "in_depth_2500",
        category: Optional[str] = None,
        article_format: str = "breaking",
        market_data_block: Optional[str] = None,
    ) -> str:
        sources_text = "\n".join(
            f"- [{s.get('name', 'Media')}] {s.get('title', '')} (Link: {s.get('url', 'N/A')}, Đăng lúc: {s.get('published_at', '')})"
            for s in sources
        )

        kw_str = ", ".join(keywords) if keywords else "Tự động trích xuất theo bối cảnh"
        len_desc = get_length_desc(target_length, language)

        # Format full-text extracted content if available
        context_blocks = []
        if article_contexts:
            for ctx in article_contexts:
                content = (ctx.get("content") or "").strip()
                if content:
                    src_label = ctx.get("name", "Nguồn tin")
                    src_title = ctx.get("title", "")
                    context_blocks.append(f"--- Dữ liệu từ {src_label} ({src_title}) ---\n{content}\n")

        extracted_context_text = "\n".join(context_blocks)
        market_data_section = (
            f"\n\n{market_data_block.strip()}"
            if market_data_block and market_data_block.strip()
            else ""
        )

        if language == "vi":
            context_section = (
                f"\n\nNội dung chi tiết trích xuất trực tiếp từ các bài báo gốc (Dữ liệu nền tảng xác thực):\n{extracted_context_text}"
                if extracted_context_text
                else ""
            )
            return f"""Hãy tạo một bài viết tin tức chuyên sâu hoàn chỉnh theo các dữ kiện đã đối chiếu sau:

Chủ đề chính: {story_title}
Tóm tắt sơ bộ: {story_summary}
Trạng thái xác minh: {verification_status} ({len(sources)} nguồn độc lập xác nhận)
Từ khóa trọng tâm: {kw_str}
Định dạng bài viết: {article_format}

Các nguồn dữ liệu tham khảo thực tế:
{sources_text}{context_section}{market_data_section}

Yêu cầu thực hiện:
1. Tuân thủ 100% cấu trúc: Tiêu đề -> Mở đầu Cold Open -> Thân bài phân tích đa chiều -> Góc nhìn giao dịch (Trading Angle) -> Nguồn tham khảo -> Disclaimer tinh tế -> Dòng Hashtags ở cuối.
2. TUYỆT ĐỐI KHÔNG gắn nguồn lắt nhắt vào giữa các câu hoặc đoạn văn. Toàn bộ nguồn đối chiếu chỉ để ngắn gọn ở cuối bài viết.
3. Sử dụng các số liệu, mốc thời gian và diễn biến cụ thể từ nội dung trích xuất phía trên để phân tích sâu sắc ({len_desc}).
4. Tuyệt đối không bịa đặt thêm số liệu hay phát biểu không có trong các nguồn trên.
5. CẤM mở bài bằng văn mẫu sáo rỗng ("Trong bối cảnh...", "Gần đây..."). Hãy mở đầu trực tiếp bằng hệ quả hoặc con số chấn động nhất (Cold Open).
6. TUYỆT ĐỐI KHÔNG sử dụng ký hiệu symbol có dấu $ (như $BTC, $ETH, $SOL). Ở dòng cuối cùng dưới Disclaimer, CHỈ gắn 3-5 hashtag bằng dấu thăng # (#TradingCommunity #BinanceSquareTalks #HotTrends #Bitcoin...).
7. TUYỆT ĐỐI CẤM SỬ DỤNG BẢNG MARKDOWN (|---|---|). Binance Square không hỗ trợ bảng. Bắt buộc chuyển đổi 100% dữ liệu so sánh/đối chiếu thành danh sách gạch đầu dòng in đậm (• **Nhãn:** Dữ liệu).
8. TIÊU ĐỀ & CHỮ ĐẬM: CHỈ dùng # cho Tiêu đề bài viết và ## cho các mục. TUYỆT ĐỐI CẤM dùng tiêu đề cấp 3, cấp 4 (CẤM ###, ####). CẤM dùng 3 dấu sao (***).
9. BẮT BUỘC dùng khối trích dẫn (>) cho các phát biểu quan trọng của nhân vật/dự án và hộp điểm nhấn: > *"..."* và > 📌 **ĐIỂM NHẤN CỐT LÕI:** ..."""

        context_section = (
            f"\n\nDirectly Extracted Full Content From Source Articles (Ground Truth Foundation):\n{extracted_context_text}"
            if extracted_context_text
            else ""
        )
        return f"""Generate an in-depth crypto analysis article based on these cross-verified facts:

Main Story: {story_title}
Summary Context: {story_summary}
Verification Status: {verification_status} ({len(sources)} independent sources)
Focus Keywords: {kw_str}
Article Format: {article_format}

Verified Reference Sources:
{sources_text}{context_section}{market_data_section}

Execution Requirements:
1. Follow the exact structural template: Headline -> Cold Open -> Chronological Facts & Narrative -> Trading Angle / So What? -> Concise Sources -> Subtle Disclaimer -> Final Hashtags.
2. DO NOT insert source citations or '(according to XYZ)' into body paragraphs. Keep all source references in the concise Sources section at the end.
3. Ground analysis in concrete numbers, events, and quotes from the extracted source text ({len_desc}).
4. Zero hallucinated metrics or unauthorized quotes.
5. NO generic AI clichés ('In the fast-paced crypto world...'). Hook readers with real-world impact immediately.
6. STRICTLY ZERO $TOKEN symbols or cashtags with $ anywhere in the post. On the final line below the Disclaimer, ONLY attach 3-5 trending hashtags with # (#TradingCommunity #BinanceSquareTalks #HotTrends #Bitcoin...).
7. STRICTLY FORBIDDEN TO USE MARKDOWN TABLES (|---|---|). Binance Square does not support tables. Convert all comparisons to bold bullet points (• **Label:** Data).
8. HEADINGS & BOLD: ONLY use # for Title and ## for sections. NEVER use ### or ####. NEVER use ***.
9. MANDATORY BLOCKQUOTES (>): Wrap all official quotes and Key Takeaway boxes in blockquotes (>)."""

    @classmethod
    def generate_news_article(
        cls,
        story_title: str,
        story_summary: str,
        sources: List[Dict[str, Any]],
        verification_status: str = "verified",
        provider: str = "deepseek",
        model: Optional[str] = None,
        api_key: str = "",
        language: str = "en",
        target_length: str = "in_depth_2500",
        tone: str = "institutional",
        category: Optional[str] = None,
        persona: str = "crypto_native",
        keywords: Optional[List[str]] = None,
        article_contexts: Optional[List[Dict[str, Any]]] = None,
        custom_system_prompt: Optional[str] = None,
        custom_user_prompt: Optional[str] = None,
        article_format: Optional[str] = None,
        market_data_block: Optional[str] = None,
    ) -> Dict[str, Any]:
        chosen_format = article_format if article_format in ARTICLE_FORMATS else "breaking"
        if not model:
            if provider == "deepseek":
                model = os.getenv("SQUARE_NEWS_MODEL", "deepseek-flash")
            elif provider == "gemini":
                model = "gemini-2.0-flash"
            elif provider == "openai":
                model = "gpt-4o-mini"
            else:
                model = "claude-3-5-sonnet-20241022"

        len_desc = get_length_desc(target_length, language)
        if custom_system_prompt and custom_system_prompt.strip():
            system_prompt = custom_system_prompt.strip().replace("{TARGET_LENGTH}", len_desc)
        else:
            system_prompt = cls.build_system_prompt(
                language=language,
                target_length=target_length,
                tone=tone,
                category=category,
                persona=persona,
                article_format=chosen_format,
            )

        if custom_user_prompt and custom_user_prompt.strip():
            sources_text = "\n".join(
                f"- [{s.get('name', 'Media')}] {s.get('title', '')} (Link: {s.get('url', 'N/A')}, Đăng lúc: {s.get('published_at', '')})"
                for s in sources
            )
            kw_str = ", ".join(keywords) if keywords else "Tự động trích xuất theo bối cảnh"
            context_blocks = []
            if article_contexts:
                for ctx in article_contexts:
                    c_text = (ctx.get("content") or "").strip()
                    if c_text:
                        src_label = ctx.get("name", "Nguồn tin")
                        src_title = ctx.get("title", "")
                        context_blocks.append(f"--- Dữ liệu từ {src_label} ({src_title}) ---\n{c_text}\n")
            extracted_context_text = "\n".join(context_blocks)

            user_prompt = custom_user_prompt
            replacements = {
                "{STORY_TITLE}": story_title,
                "{STORY_SUMMARY}": story_summary or story_title,
                "{VERIFICATION_STATUS}": f"{verification_status} ({len(sources)} nguồn độc lập)",
                "{KEYWORDS}": kw_str,
                "{VERIFIED_SOURCES}": sources_text,
                "{EXTRACTED_CONTENT}": extracted_context_text or "(Sử dụng dữ liệu tổng hợp từ nguồn cấp tin tức)",
                "{TARGET_LENGTH}": get_length_desc(target_length, language),
                "{ARTICLE_FORMAT}": chosen_format,
            }
            for ph, val in replacements.items():
                user_prompt = user_prompt.replace(ph, val)

            # Ensure ground-truth context is available if template didn't include the variable
            if extracted_context_text and "{EXTRACTED_CONTENT}" not in custom_user_prompt:
                user_prompt += f"\n\n--- Dữ liệu nội dung gốc từ báo chí ---\n{extracted_context_text}"

            if market_data_block:
                if "{MARKET_DATA}" in user_prompt:
                    user_prompt = user_prompt.replace("{MARKET_DATA}", market_data_block)
                else:
                    user_prompt += f"\n\n{market_data_block}"
        else:
            user_prompt = cls.build_user_prompt(
                story_title=story_title,
                story_summary=story_summary,
                sources=sources,
                verification_status=verification_status,
                language=language,
                keywords=keywords,
                article_contexts=article_contexts,
                target_length=target_length,
                category=category,
                article_format=chosen_format,
                market_data_block=market_data_block,
            )

        # Dynamic token allocation: grant generous headroom so articles are never truncated
        target_str = str(target_length).strip().lower()
        token_ceiling = 4096
        if "5000" in target_str or "3000" in target_str or target_str == "in_depth_2500":
            token_ceiling = 8192
        elif target_str in ["deep_dive"] or "1000" in target_str or "1200" in target_str:
            token_ceiling = 4096
        elif target_str in ["standard", "concise"] or "500" in target_str or "300" in target_str:
            token_ceiling = 2048

        logger.info(
            "Triggering News Synthesis via %s (%s, len=%s, tone=%s, tokens=%s, format=%s, custom_prompts=%s)...",
            provider,
            model,
            target_length,
            tone,
            token_ceiling,
            chosen_format,
            bool(custom_system_prompt or custom_user_prompt),
        )

        res = square_publisher_service.generate_ai_post(
            provider=provider,
            model=model,
            api_key=api_key,
            prompt=user_prompt,
            system_prompt=system_prompt,
            max_tokens=token_ceiling,
        )

        if not res.get("success"):
            return res

        content = res.get("content", "").strip()
        content = ensure_news_cashtags_and_hashtags(
            content=content,
            story_title=story_title,
            story_summary=story_summary,
            category=category,
            keywords=keywords,
        )
        content = sanitize_article_markdown(content)
        word_count = len(content.split())
        reading_time = max(1, round(word_count / 180))

        return {
            "success": True,
            "content": content,
            "provider": provider,
            "model": model,
            "article_format": chosen_format,
            "word_count": word_count,
            "reading_time_minutes": reading_time,
            "sources": sources,
            "verification_status": verification_status,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "truncated": bool(res.get("truncated")),
        }



news_synthesizer = NewsSynthesizer()
