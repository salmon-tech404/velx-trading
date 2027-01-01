"""TradingView Economic Calendar Provider Adapter.

Fetches and normalizes macroeconomic calendar events from TradingView API:
GET https://economic-calendar.tradingview.com/events

Free, institutional-grade data requiring no paid subscription.
Conforms strictly to the project's MacroCalendarEventModel schema with bilingual support.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import logging
from typing import Any, Dict, List, Optional
import requests

from .indicator_catalog import resolve_indicator

logger = logging.getLogger(__name__)

DEFAULT_COUNTRIES = ["US", "EU", "GB", "JP", "CN"]


class TradingViewProviderError(Exception):
    """Raised when TradingView Calendar API call fails or returns unexpected data."""
    pass


class TradingViewCalendarProvider:
    """Adapter for TradingView's Economic Calendar endpoint."""

    _DEFAULT_ENDPOINT = "https://economic-calendar.tradingview.com/events"
    _DEFAULT_TIMEOUT_SECONDS = 9.0
    DEFAULT_COUNTRIES = DEFAULT_COUNTRIES

    def __init__(
        self,
        endpoint: Optional[str] = None,
        timeout: float = _DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        self._endpoint = endpoint or self._DEFAULT_ENDPOINT
        self._timeout = timeout
        self.last_fetch_meta: Dict[str, Any] = {"truncated": False}

    @property
    def is_configured(self) -> bool:
        """TradingView calendar requires no API key and is always ready."""
        return True

    def fetch_economic_calendar(
        self,
        from_date: str,
        to_date: str,
        target_countries: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Fetch and normalize economic events from TradingView for the date window [from_date, to_date].

        Args:
            from_date: Start date string formatted as 'YYYY-MM-DD'.
            to_date: End date string formatted as 'YYYY-MM-DD'.
            target_countries: Optional list of country codes (e.g. ['US', 'EU', 'GB', 'JP']).

        Returns:
            List of normalized event dictionaries conforming to MacroCalendarEventModel.
        """
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Origin": "https://www.tradingview.com",
            "Referer": "https://www.tradingview.com/economic-calendar/",
            "Accept": "application/json, text/plain, */*",
        }

        countries_list = target_countries if target_countries is not None else self.DEFAULT_COUNTRIES
        countries_str = ",".join(countries_list)

        try:
            start_d = datetime.strptime(from_date[:10], "%Y-%m-%d").date()
            end_d = datetime.strptime(to_date[:10], "%Y-%m-%d").date()
        except ValueError as exc:
            raise TradingViewProviderError(f"Invalid date format: {exc}") from exc

        if start_d > end_d:
            return []

        chunks: List[tuple[date, date]] = []
        cur_d = start_d
        while cur_d <= end_d:
            chunk_end = min(cur_d + timedelta(days=6), end_d)
            chunks.append((cur_d, chunk_end))
            cur_d = chunk_end + timedelta(days=1)

        self.last_fetch_meta = {
            "truncated": False,
            "chunk_count": len(chunks),
        }

        all_raw_events: List[Dict[str, Any]] = []

        for chunk_start, chunk_end in chunks:
            from_iso = f"{chunk_start.isoformat()}T00:00:00.000Z"
            to_iso = f"{chunk_end.isoformat()}T23:59:59.000Z"

            params = {
                "from": from_iso,
                "to": to_iso,
                "countries": countries_str,
            }

            try:
                response = requests.get(
                    self._endpoint,
                    params=params,
                    headers=headers,
                    timeout=self._timeout,
                )
            except requests.Timeout as exc:
                raise TradingViewProviderError(f"TradingView Calendar API timed out: {exc}") from exc
            except requests.RequestException as exc:
                raise TradingViewProviderError(f"TradingView Calendar API network error: {exc}") from exc
            except Exception as exc:
                raise TradingViewProviderError(f"TradingView Calendar API unexpected error: {exc}") from exc

            if response.status_code != 200:
                raise TradingViewProviderError(
                    f"TradingView Calendar returned HTTP {response.status_code}: {response.text[:200]}"
                )

            try:
                data = response.json()
            except Exception as exc:
                raise TradingViewProviderError(f"TradingView returned invalid JSON: {exc}") from exc

            raw_chunk = data.get("result", [])
            if not isinstance(raw_chunk, list):
                continue

            if len(raw_chunk) >= 2000:
                logger.warning(
                    "TradingView response truncated (>= 2000 events in single chunk %s to %s)",
                    from_iso,
                    to_iso,
                )
                self.last_fetch_meta["truncated"] = True

            all_raw_events.extend(raw_chunk)

        # De-duplicate raw events by id
        seen_ids = set()
        unique_raw_events: List[Dict[str, Any]] = []
        for item in all_raw_events:
            if not isinstance(item, dict):
                continue
            raw_id = str(item.get("id") or "").strip()
            if not raw_id or raw_id in seen_ids:
                continue
            seen_ids.add(raw_id)
            unique_raw_events.append(item)

        synced_at = datetime.now(timezone.utc).isoformat()
        normalized_events: List[Dict[str, Any]] = []

        allowed_countries = set(countries_list) if countries_list else None

        for item in unique_raw_events:
            country = (item.get("country") or "GLOBAL").strip().upper()
            if allowed_countries and country not in allowed_countries:
                continue

            event_id = str(item.get("id") or "").strip()
            title = (item.get("title") or "").strip()
            if not title:
                continue

            # Base importance from source: -1 = low, 0 = medium, 1 = high
            raw_imp = item.get("importance", -1)
            if raw_imp == 1:
                base_impact = "high"
            elif raw_imp == 0:
                base_impact = "medium"
            else:
                base_impact = "low"

            cat = resolve_indicator(country, title)
            if cat is not None:
                canonical_key = cat["canonical_key"]
                group = cat["group"]
                name_vi = cat["name_vi"]
                crypto_tier = cat["crypto_tier"]

                if crypto_tier == "high":
                    impact_level = "high"
                elif crypto_tier == "medium":
                    impact_level = "medium"
                else:
                    impact_level = base_impact
            else:
                canonical_key = None
                group = "other"
                name_vi = None
                impact_level = base_impact

            # Numeric values
            actual_val = item.get("actual")
            actual = float(actual_val) if actual_val is not None and isinstance(actual_val, (int, float)) else None

            forecast_val = item.get("forecast")
            consensus = float(forecast_val) if forecast_val is not None and isinstance(forecast_val, (int, float)) else None

            previous_val = item.get("previous")
            previous_orig = float(previous_val) if previous_val is not None and isinstance(previous_val, (int, float)) else None

            # Lifecycle status
            status = "released" if actual is not None else "upcoming"

            # Contextual impact labels
            if impact_level == "high":
                impact_label = "High Risk Impact: Key catalyst for assets, currency valuation, and market liquidity."
                impact_label_vi = "Tác động rủi ro cao: Biến động mạnh tới tài sản và dòng vốn."
            elif impact_level == "medium":
                impact_label = "Moderate Volatility: May drive sector-specific price action and short-term volatility."
                impact_label_vi = "Tác động vừa phải: Có thể tạo nhịp biến động ngắn hạn theo ngành."
            else:
                impact_label = "Low Market Impact: Routine economic metric with limited direct volatility."
                impact_label_vi = "Tác động thấp: Chỉ số kinh tế định kỳ, ít gây biến động bất ngờ."

            # why_it_matters: only for canonical keys in core groups
            if canonical_key is not None and group == "interest_rate_decision":
                why_it_matters = "Central bank interest rate decisions directly steer benchmark borrowing costs, liquidity, and cross-asset discount rates."
                why_it_matters_vi = "Quyết định lãi suất của ngân hàng trung ương định hướng chi phí vay, thanh khoản và định giá tài sản tài chính."
            elif canonical_key is not None and group == "inflation":
                why_it_matters = "Inflation metrics measure price pressures across goods and services, heavily shaping expectations for monetary policy paths."
                why_it_matters_vi = "Chỉ số lạm phát đo lường áp lực giá cả hàng hóa và dịch vụ, là căn cứ then chốt định hình lộ trình chính sách tiền tệ."
            elif canonical_key is not None and group == "employment":
                why_it_matters = "Labor market reports indicate economic health and wage pressures, guiding central banks on mandate trade-offs."
                why_it_matters_vi = "Báo cáo thị trường lao động phản ánh sức khỏe kinh tế và áp lực tiền lương, ảnh hưởng trực tiếp tới quyết sách của ngân hàng trung ương."
            elif canonical_key is not None and group == "central_bank":
                why_it_matters = "Official central bank publications and communications provide forward guidance on economic projections and policy direction."
                why_it_matters_vi = "Các công bố và tài liệu chính thức từ ngân hàng trung ương cung cấp định hướng chính sách và dự phóng tăng trưởng kinh tế."
            else:
                why_it_matters = ""
                why_it_matters_vi = ""

            comment = (item.get("comment") or "").strip()
            description = comment if comment else ""
            description_vi = None

            related_assets = self._resolve_related_assets(country, title)
            scale = item.get("scale") or None
            source_ticker = item.get("ticker") or None

            normalized_events.append({
                "id": f"tv-{event_id}",
                "canonical_key": canonical_key,
                "name": title,
                "name_vi": name_vi,
                "category": "macro",
                "group": group,
                "country_or_org": country,
                "scheduled_at": item.get("date") or synced_at,
                "impact_level": impact_level,
                "impact_label": impact_label,
                "impact_label_vi": impact_label_vi,
                "status": status,
                "data_status": "verified",
                "period": item.get("period") or None,
                "unit": item.get("unit") or None,
                "scale": scale,
                "source_ticker": source_ticker,
                "previous_original": previous_orig,
                "previous_revised": None,
                "consensus": consensus,
                "actual": actual,
                "related_assets": related_assets,
                "source_name": item.get("source") or f"Official Statistical Authority ({country})",
                "source_url": item.get("source_url") or "https://www.tradingview.com/economic-calendar/",
                "last_synced_at": synced_at,
                "description": description,
                "description_vi": description_vi,
                "why_it_matters": why_it_matters,
                "why_it_matters_vi": why_it_matters_vi,
            })

        return normalized_events

    def _resolve_related_assets(self, country: str, title: str) -> List[str]:
        """Map country and event title to most liquid affected trading assets."""
        c = country.upper()
        if c == "US":
            return ["USD", "BTC", "ETH", "SPX", "GOLD"]
        elif c in ("EU", "DE", "FR", "IT", "ES"):
            return ["EUR", "BTC", "EURUSD"]
        elif c == "GB":
            return ["GBP", "GBPUSD", "FTSE"]
        elif c == "JP":
            return ["JPY", "USDJPY", "NIKKEI"]
        elif c in ("CN", "HK"):
            return ["CNY", "HKD", "BTC", "HSI"]
        elif c == "VN":
            return ["VND", "VNINDEX"]
        return ["USD", "GLOBAL"]
