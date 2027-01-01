"""Binance Crypto Calendar Provider Adapter.

Fetches and normalizes live crypto catalyst events from Binance Official Announcements API:
GET https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?type=1&pageNo=1&pageSize=50
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
import re
from typing import Any, Dict, List, Optional, Tuple
import requests

logger = logging.getLogger(__name__)

ALLOWED_CATALOG_IDS = {48, 161, 128, 49}

WHY_IT_MATTERS_BY_GROUP: Dict[str, Dict[str, str]] = {
    "token_listing": {
        "en": "New exchange listings expand asset liquidity and provide direct spot market access for broader market participants.",
        "vi": "Niêm yết mới mở rộng thanh khoản và mang lại khả năng tiếp cận thị trường giao ngay cho các nhà đầu tư.",
    },
    "delisting": {
        "en": "Token delistings reduce accessible liquidity and require holders to close positions or withdraw balances prior to deadline.",
        "vi": "Hủy niêm yết thu hẹp thanh khoản giao dịch và yêu cầu người nắm giữ tất toán vị thế hoặc rút tài sản trước hạn.",
    },
    "monitoring_tag": {
        "en": "Monitoring tags highlight assets with increased volatility or failing compliance standards subject to periodic review.",
        "vi": "Thẻ theo dõi cảnh báo các tài sản có biến động cao hoặc rủi ro tuân thủ, có thể bị hủy niêm yết nếu không cải thiện.",
    },
    "futures_listing": {
        "en": "Futures contract launches introduce leverage and short-selling mechanisms that alter directional liquidity and hedging.",
        "vi": "Niêm yết hợp đồng tương lai mang lại đòn bẩy và công cụ phòng hộ rủi ro, tác động trực tiếp tới cấu trúc vị thế.",
    },
    "airdrop": {
        "en": "Token airdrops and Launchpools distribute new token supply directly to eligible holders and stakers.",
        "vi": "Phân bổ airdrop và Launchpool phát hành nguồn cung token mới trực tiếp tới người nắm giữ và tham gia staking.",
    },
    "network_upgrade": {
        "en": "Network upgrades and hard forks require wallet suspensions and deposit/withdrawal pauses to maintain consensus integrity.",
        "vi": "Nâng cấp mạng lưới và hard fork tạm dừng cổng nạp rút để đảm bảo an toàn đồng thuận chuỗi khối.",
    },
    "tokenized_stock": {
        "en": "Tokenized equity instruments bridge traditional financial shares into digital market trading hours.",
        "vi": "Cổ phiếu token hóa kết nối chứng khoán truyền thống vào giao dịch kỹ thuật số.",
    },
    "exchange_news": {
        "en": "Official exchange operational announcements impact trading rules, fees, and service availability.",
        "vi": "Thông báo vận hành sàn giao dịch ảnh hưởng tới quy định khớp lệnh, biểu phí và tính sẵn sàng của dịch vụ.",
    },
}


def parse_event_datetime(title: str, release_dt: datetime) -> Tuple[datetime, str]:
    """Parse scheduled event datetime and date basis from announcement title.

    Priority order:
    1. '... at YYYY-MM-DD HH:MM (UTC)' -> exact time, 'event'
    2. 'on YYYY-MM-DD' -> 00:00 UTC, 'event'
    3. '(YYYY-MM-DD)' or ' - YYYY-MM-DD' at end of title -> 00:00 UTC, 'announcement'
    4. No date in title -> release_dt, 'announcement'
    """
    if release_dt.tzinfo is None:
        release_dt = release_dt.replace(tzinfo=timezone.utc)
    else:
        release_dt = release_dt.astimezone(timezone.utc)

    # 1. at YYYY-MM-DD HH:MM (UTC)
    m1 = re.search(r"\bat\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}):(\d{2})(?:\s*\(?UTC\)?)?", title, re.IGNORECASE)
    if m1:
        date_str, hour_str, min_str = m1.group(1), m1.group(2), m1.group(3)
        try:
            d = datetime.strptime(date_str, "%Y-%m-%d").date()
            dt = datetime(d.year, d.month, d.day, int(hour_str), int(min_str), tzinfo=timezone.utc)
            return dt, "event"
        except Exception:
            pass

    # 2. on YYYY-MM-DD
    m2 = re.search(r"\bon\s+(\d{4}-\d{2}-\d{2})", title, re.IGNORECASE)
    if m2:
        date_str = m2.group(1)
        try:
            d = datetime.strptime(date_str, "%Y-%m-%d").date()
            dt = datetime(d.year, d.month, d.day, 0, 0, 0, tzinfo=timezone.utc)
            return dt, "event"
        except Exception:
            pass

    # 3. (YYYY-MM-DD) or - YYYY-MM-DD at the end
    m3 = re.search(r"(?:\((\d{4}-\d{2}-\d{2})\)|\s*-\s*(\d{4}-\d{2}-\d{2}))\s*$", title)
    if m3:
        date_str = m3.group(1) or m3.group(2)
        try:
            d = datetime.strptime(date_str, "%Y-%m-%d").date()
            dt = datetime(d.year, d.month, d.day, 0, 0, 0, tzinfo=timezone.utc)
            return dt, "announcement"
        except Exception:
            pass

    # 4. Fallback to release_dt
    return release_dt, "announcement"


def classify_event(catalog_id: Any, title: str) -> Tuple[str, str]:
    """Classify into (group, impact_level). Checks delisting before listing."""
    lower_title = title.lower()

    # 1. Delisting check strictly precedes listing check
    if re.search(r"delist|removal of|will remove|cease support", lower_title):
        return "delisting", "medium"

    # 2. Monitoring tag
    if "monitoring tag" in lower_title:
        return "monitoring_tag", "medium"

    # 3. Tokenized stocks / bStocks
    if re.search(r"bstock|tokenized stock", lower_title):
        return "tokenized_stock", "low"

    # 4. Futures launch
    if re.search(r"futures will launch|futures will add", lower_title):
        return "futures_listing", "medium"

    # 5. Spot token listing
    if (re.search(r"will list|exchange adds", lower_title) and re.search(r"\([A-Z0-9]+\)", title)) or catalog_id == 48:
        return "token_listing", "high"

    # 6. Airdrop
    if catalog_id == 128 or re.search(r"airdrop|megadrop|launchpool", lower_title):
        return "airdrop", "medium"

    # 7. Network upgrade / hard fork
    if catalog_id == 157 or re.search(r"network upgrade|hard fork", lower_title):
        return "network_upgrade", "high"

    # 8. Operational / news
    return "exchange_news", "medium"


def extract_related_assets(title: str) -> List[str]:
    """Extract genuine ticker symbols from announcement title. Returns [] if none found."""
    found: List[str] = []

    def add(token: str) -> None:
        clean = token.replace("USDT", "").replace("BUSD", "").strip()
        if len(clean) >= 2 and clean.isupper() and clean not in found:
            found.append(clean)

    # 1. Parenthesized tokens. "Hyperliquid (HYPE)" -> HYPE. When the word before the bracket
    #    is upper case too, the shorter one is the ticker: "SLX (SLIMEX)" -> SLX,
    #    "REDDIT (RDDT)" -> RDDT.
    for m in re.finditer(r"(\S+)\s*\(([A-Z0-9]{2,10})\)", title):
        before, inner = m.group(1).strip(",&"), m.group(2)
        if re.fullmatch(r"[A-Z0-9]{2,10}", before) and len(before) < len(inner):
            add(before)
        else:
            add(inner)

    # 2. Ticker lists: 'to Include A & B', 'Will Delist A, B on ...', 'Will Remove A, B (date)'
    m_list = re.search(
        r"(?:to Include|Will Delist|Will Remove)\s+([A-Z0-9][A-Z0-9\s&,()]*?)(?:\s+on\b|\s+at\b|\s+from\b|\s*\(\d{4}-|$)",
        title,
    )
    if m_list:
        raw = re.sub(r"\([A-Z0-9]{2,10}\)", " ", m_list.group(1)).replace("&", " ").replace(",", " ")
        for tok in raw.split():
            if re.fullmatch(r"[A-Z0-9]{2,10}", tok):
                add(tok)

    return found


class BinanceCryptoProviderError(Exception):
    """Raised when Binance CMS Announcement API fails or returns unexpected format."""
    pass


class BinanceCryptoCalendarProvider:
    """Adapter for Binance's Official CMS Announcement endpoint."""

    _DEFAULT_ENDPOINT = "https://www.binance.com/bapi/composite/v1/public/cms/article/list/query"
    _DEFAULT_TIMEOUT_SECONDS = 9.0

    def __init__(
        self,
        endpoint: Optional[str] = None,
        timeout: float = _DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        self._endpoint = endpoint or self._DEFAULT_ENDPOINT
        self._timeout = timeout

    @property
    def is_configured(self) -> bool:
        """Binance public CMS announcement endpoint requires no API key."""
        return True

    def fetch_crypto_calendar(
        self,
        from_date: Optional[str] = None,
        to_date: Optional[str] = None,
        page_size: int = 50,
    ) -> List[Dict[str, Any]]:
        """Fetch and normalize crypto risk catalyst events from Binance CMS."""
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json, text/plain, */*",
        }

        params = {
            "type": "1",
            "pageNo": "1",
            "pageSize": str(page_size),
        }

        try:
            response = requests.get(
                self._endpoint,
                params=params,
                headers=headers,
                timeout=self._timeout,
            )
        except requests.Timeout as exc:
            raise BinanceCryptoProviderError(f"Binance Announcement API timed out: {exc}") from exc
        except requests.RequestException as exc:
            raise BinanceCryptoProviderError(f"Binance Announcement API network error: {exc}") from exc
        except Exception as exc:
            raise BinanceCryptoProviderError(f"Binance Announcement API unexpected error: {exc}") from exc

        if response.status_code != 200:
            raise BinanceCryptoProviderError(
                f"Binance Announcement API returned HTTP {response.status_code}: {response.text[:200]}"
            )

        try:
            payload = response.json()
        except Exception as exc:
            raise BinanceCryptoProviderError(f"Binance Announcement returned invalid JSON: {exc}") from exc

        data = payload.get("data") or {}
        catalogs = data.get("catalogs") or []
        if not isinstance(catalogs, list):
            return []

        now_utc = datetime.now(timezone.utc)
        synced_at = now_utc.isoformat()
        normalized_events: List[Dict[str, Any]] = []

        start_prefix = from_date[:10] if from_date else None
        end_prefix = to_date[:10] if to_date else None

        seen_template_keys: set[Tuple[str, str]] = set()

        for cat in catalogs:
            catalog_name = (cat.get("catalogName") or "").strip()
            catalog_id = cat.get("catalogId")
            articles = cat.get("articles") or []
            if not isinstance(articles, list):
                continue

            # Catalog filter: T06.1
            # Keep 48, 161, 128, 49.
            # Keep 157 only if network upgrade or hard fork. Drop 93, 51, and all others.
            is_allowed_cat = catalog_id in ALLOWED_CATALOG_IDS
            is_maintenance_cat = catalog_id == 157

            for art in articles:
                if not isinstance(art, dict):
                    continue

                art_id = str(art.get("id") or "").strip()
                title = (art.get("title") or "").strip()
                code = (art.get("code") or "").strip()
                release_ms = art.get("releaseDate")

                if not art_id or not title:
                    continue

                if is_maintenance_cat:
                    if not re.search(r"network upgrade|hard fork", title, re.IGNORECASE):
                        continue
                elif not is_allowed_cat:
                    continue

                # Release datetime
                if release_ms and isinstance(release_ms, (int, float)):
                    try:
                        release_dt = datetime.fromtimestamp(release_ms / 1000.0, tz=timezone.utc)
                    except Exception:
                        release_dt = now_utc
                else:
                    release_dt = now_utc

                # Parse scheduled timestamp & date_basis (T06.2)
                scheduled_dt, date_basis = parse_event_datetime(title, release_dt)
                scheduled_iso = scheduled_dt.isoformat()
                date_prefix = scheduled_iso[:10]

                # Date filtering
                if start_prefix and date_prefix < start_prefix:
                    continue
                if end_prefix and date_prefix > end_prefix:
                    continue

                # Template deduplication: T06.5
                norm_title = re.sub(r"\(.*?\)|\d{4}-\d{2}-\d{2}", "", title).strip().lower()
                template_key = (norm_title, date_prefix)
                if template_key in seen_template_keys:
                    continue
                seen_template_keys.add(template_key)

                # Group & Impact classification: T06.3
                group, impact_level = classify_event(catalog_id, title)

                # Extract related tokens: T06.4
                related_assets = extract_related_assets(title)

                # Status
                status = "upcoming" if scheduled_dt > now_utc else "released"

                # Why it matters: T06.6
                why_info = WHY_IT_MATTERS_BY_GROUP.get(
                    group, WHY_IT_MATTERS_BY_GROUP["exchange_news"]
                )
                why_it_matters = why_info["en"]
                why_it_matters_vi = why_info["vi"]

                # Bilingual labels
                name_vi = self._translate_title(title)
                source_url = (
                    f"https://www.binance.com/en/support/announcement/{code}"
                    if code
                    else "https://www.binance.com/en/support/announcement"
                )

                description = f"Official Binance Announcement: {title}."
                description_vi = f"Thông báo chính thức từ Binance: {name_vi}."

                normalized_events.append({
                    "id": f"binance-{art_id}",
                    "name": title,
                    "name_vi": name_vi,
                    "category": "crypto",
                    "group": group,
                    "country_or_org": "Binance",
                    "scheduled_at": scheduled_iso,
                    "impact_level": impact_level,
                    "impact_label": f"Impact: {impact_level.capitalize()}",
                    "impact_label_vi": f"Mức độ ảnh hưởng: {impact_level.capitalize()}",
                    "status": status,
                    "data_status": "verified",
                    "period": catalog_name,
                    "unit": None,
                    "previous_original": None,
                    "previous_revised": None,
                    "consensus": None,
                    "actual": None,
                    "related_assets": related_assets,
                    "source_name": "Binance Official Announcements",
                    "source_url": source_url,
                    "last_synced_at": synced_at,
                    "description": description,
                    "description_vi": description_vi,
                    "why_it_matters": why_it_matters,
                    "why_it_matters_vi": why_it_matters_vi,
                    "date_basis": date_basis,
                })

        normalized_events.sort(key=lambda item: item.get("scheduled_at", ""), reverse=True)
        return normalized_events

    def _translate_title(self, title: str) -> str:
        """Create a natural Vietnamese translation prefix for the announcement title."""
        t = title
        t = re.sub(r"^Binance Will Add\b", "Binance bổ sung", t, flags=re.IGNORECASE)
        t = re.sub(r"^Binance Exchange Adds\b", "Binance niêm yết thêm", t, flags=re.IGNORECASE)
        t = re.sub(r"^Binance Futures Will\b", "Binance Futures sẽ", t, flags=re.IGNORECASE)
        t = re.sub(r"^Notice of Removal of Spot Trading Pairs\b", "Thông báo hủy niêm yết các cặp giao dịch Spot", t, flags=re.IGNORECASE)
        t = re.sub(r"^Notice of Removal of Margin Trading Pairs\b", "Thông báo hủy niêm yết các cặp giao dịch Margin", t, flags=re.IGNORECASE)
        t = re.sub(r"^Binance Wallet System Upgrade Notice\b", "Thông báo nâng cấp hệ thống Ví Binance", t, flags=re.IGNORECASE)
        t = re.sub(r"^Binance Completes Integration of\b", "Binance hoàn tất tích hợp", t, flags=re.IGNORECASE)
        t = re.sub(r"^Notice on New Stocks on\b", "Thông báo danh mục mới trên", t, flags=re.IGNORECASE)
        t = re.sub(r"^Introducing\b", "Giới thiệu", t, flags=re.IGNORECASE)
        return t
