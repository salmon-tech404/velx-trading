"""Finnhub Economic Calendar Provider Adapter.

Fetches and normalizes macroeconomic calendar events from Finnhub REST API:
GET https://finnhub.io/api/v1/calendar/economic?from=YYYY-MM-DD&to=YYYY-MM-DD&token=...

Conforms strictly to the project's MacroCalendarEventModel schema.
Handles network timeouts, 429 rate limits, and missing credentials with robust error types.
"""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import logging
import os
import re
from typing import Any, Dict, List, Optional
import requests

logger = logging.getLogger(__name__)


class FinnhubProviderError(Exception):
    """Raised when Finnhub API fails or returns invalid response."""
    pass


class FinnhubCalendarProvider:
    """Adapter for Finnhub's Economic Calendar endpoint."""

    _DEFAULT_BASE_URL = "https://finnhub.io/api/v1/calendar/economic"
    _DEFAULT_TIMEOUT_SECONDS = 8.0

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        timeout: float = _DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        self._api_key = api_key if api_key is not None else os.getenv("FINNHUB_API_KEY", "").strip()
        self._base_url = base_url or self._DEFAULT_BASE_URL
        self._timeout = timeout

    @property
    def is_configured(self) -> bool:
        """Return True if a non-empty Finnhub API key is present."""
        return bool(self._api_key)

    def fetch_economic_calendar(
        self,
        from_date: str,
        to_date: str,
    ) -> List[Dict[str, Any]]:
        """Fetch and normalize economic events from Finnhub for the date window [from_date, to_date].

        Args:
            from_date: Start date string formatted as 'YYYY-MM-DD'.
            to_date: End date string formatted as 'YYYY-MM-DD'.

        Returns:
            List of normalized event dictionaries conforming to MacroCalendarEventModel.

        Raises:
            FinnhubProviderError: If the API key is missing or HTTP call fails.
        """
        if not self.is_configured:
            raise FinnhubProviderError("FINNHUB_API_KEY is not configured in the environment.")

        params = {
            "from": from_date[:10],
            "to": to_date[:10],
            "token": self._api_key,
        }

        try:
            response = requests.get(
                self._base_url,
                params=params,
                timeout=self._timeout,
                headers={"Accept": "application/json", "User-Agent": "VibeTrading-Calendar/1.0"},
            )
        except requests.Timeout as exc:
            raise FinnhubProviderError(f"Finnhub API request timed out after {self._timeout}s: {exc}") from exc
        except requests.RequestException as exc:
            raise FinnhubProviderError(f"Finnhub API network error: {exc}") from exc
        except Exception as exc:
            raise FinnhubProviderError(f"Finnhub API unexpected error: {exc}") from exc

        if response.status_code == 429:
            raise FinnhubProviderError("Finnhub rate limit exceeded (HTTP 429). Please retry later.")

        if response.status_code != 200:
            raise FinnhubProviderError(
                f"Finnhub API error HTTP {response.status_code}: {response.text[:200]}"
            )

        try:
            payload = response.json()
        except Exception as exc:
            raise FinnhubProviderError(f"Finnhub returned non-JSON body: {exc}") from exc

        raw_events = payload.get("economicCalendar", [])
        if not isinstance(raw_events, list):
            return []

        synced_at = datetime.now(timezone.utc).isoformat()
        normalized_list: List[Dict[str, Any]] = []

        for item in raw_events:
            if not isinstance(item, dict):
                continue
            normalized = self._normalize_item(item, synced_at)
            if normalized:
                normalized_list.append(normalized)

        return normalized_list

    def _normalize_item(self, item: Dict[str, Any], synced_at: str) -> Optional[Dict[str, Any]]:
        """Map a single raw Finnhub economic calendar dict to project schema."""
        raw_event_name = str(item.get("event") or "").strip()
        if not raw_event_name:
            return None

        country = str(item.get("country") or "Global").upper()
        currency = str(item.get("currency") or "USD").upper()
        raw_time = str(item.get("time") or "")

        # Format ISO timestamp
        scheduled_at = self._parse_iso_time(raw_time)

        # Stable deterministic ID
        id_source = f"{scheduled_at}_{country}_{raw_event_name}"
        event_hash = hashlib.md5(id_source.encode("utf-8")).hexdigest()[:12]
        event_id = f"finnhub-{country.lower()}-{event_hash}"

        group = self._classify_group(raw_event_name)
        impact_level = self._classify_impact(item.get("impact"))
        impact_label = self._generate_impact_label(group, impact_level, country, raw_event_name)
        why_it_matters = self._generate_why_it_matters(group, raw_event_name, country)
        related_assets = self._infer_related_assets(country, currency)

        actual_val = self._coerce_float(item.get("actual"))
        prev_val = self._coerce_float(item.get("prev"))
        consensus_val = self._coerce_float(item.get("estimate"))

        # Determine release status
        if actual_val is not None:
            status = "released"
            data_status = "verified"
        else:
            status = "upcoming"
            data_status = "unreleased"

        unit = str(item.get("unit") or "") or None

        return {
            "id": event_id,
            "name": raw_event_name,
            "category": "macro",
            "group": group,
            "country_or_org": country,
            "scheduled_at": scheduled_at,
            "impact_level": impact_level,
            "impact_label": impact_label,
            "status": status,
            "data_status": data_status,
            "period": None,
            "unit": unit,
            "previous_original": prev_val,
            "previous_revised": None,
            "consensus": consensus_val,
            "actual": actual_val,
            "related_assets": related_assets,
            "source_name": "Finnhub Macroeconomic Calendar",
            "source_url": "https://finnhub.io/docs/api/economic-calendar",
            "last_synced_at": synced_at,
            "description": f"Dữ liệu kinh tế vĩ mô {raw_event_name} phát hành bởi cơ quan thống kê {country}.",
            "why_it_matters": why_it_matters,
        }

    @staticmethod
    def _parse_iso_time(raw_time: str) -> str:
        """Convert Finnhub 'YYYY-MM-DD HH:MM:SS' or ISO string to UTC ISO-8601 string."""
        if not raw_time:
            return datetime.now(timezone.utc).isoformat()
        try:
            # Finnhub default format: 'YYYY-MM-DD HH:MM:SS'
            if " " in raw_time and "T" not in raw_time:
                dt = datetime.strptime(raw_time, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
                return dt.isoformat()
            if "T" in raw_time:
                # Already ISO-like
                return raw_time if raw_time.endswith("Z") or "+" in raw_time else f"{raw_time}Z"
        except Exception:
            pass
        return raw_time

    @staticmethod
    def _coerce_float(val: Any) -> Optional[float]:
        """Safely coerce numeric value to float."""
        if val is None or val == "":
            return None
        try:
            return float(val)
        except (ValueError, TypeError):
            return None

    @staticmethod
    def _classify_impact(raw_impact: Any) -> str:
        """Map Finnhub impact string to 'high' | 'medium' | 'low'."""
        impact_str = str(raw_impact or "").lower().strip()
        if impact_str in ("high", "3"):
            return "high"
        if impact_str in ("med", "medium", "2"):
            return "medium"
        if impact_str in ("low", "1"):
            return "low"
        return "medium"

    @staticmethod
    def _classify_group(name: str) -> str:
        """Classify event into economic groups based on naming patterns."""
        lowered = name.lower()
        if any(w in lowered for w in ("cpi", "ppi", "pce", "inflation", "price index")):
            return "inflation"
        if any(w in lowered for w in ("interest rate", "rate decision", "fomc", "fed", "ecb", "central bank", "policy rate")):
            return "interest_rate"
        if any(w in lowered for w in ("nonfarm", "payroll", "unemployment", "jobless", "employment", "claims")):
            return "employment"
        if any(w in lowered for w in ("gdp", "gross domestic", "growth rate")):
            return "gdp"
        if any(w in lowered for w in ("m2", "balance sheet", "liquidity", "rrp", "treasury")):
            return "liquidity"
        return "other"

    @staticmethod
    def _generate_impact_label(group: str, impact: str, country: str, name: str) -> str:
        """Generate a contextual risk explanation label."""
        if impact == "high":
            if group == "interest_rate":
                return f"Tác động rất mạnh: Quyết định lãi suất của {country} trực tiếp đảo chiều định giá tài sản và dòng vốn toàn cầu."
            if group == "inflation":
                return f"Tác động mạnh: Thước đo lạm phát {country} quyết định tốc độ nới lỏng hay thắt chặt thanh khoản."
            if group == "employment":
                return f"Tác động mạnh: Dữ liệu việc làm then chốt chi phối kỳ vọng suy thoái và chính sách tiền tệ."
            return f"Tác động mạnh: Sự kiện rủi ro cấp cao của {country}, có khả năng gây biến động giá 2 chiều tức thời."
        if impact == "medium":
            return f"Tác động vừa: Có thể tạo biến động cục bộ cho các cặp giao dịch liên quan đến {country}."
        return f"Tác động thấp: Chỉ số kinh tế định kỳ, ít rủi ro biến động gián đoạn."

    @staticmethod
    def _generate_why_it_matters(group: str, name: str, country: str) -> str:
        """Generate detailed macro rationale."""
        if group == "inflation":
            return f"Lạm phát phản ánh sức mua của đồng nội tệ {country}. Nếu số liệu cao hơn kỳ vọng, ngân hàng trung ương có xu hướng duy trì lãi suất cao lâu hơn."
        if group == "interest_rate":
            return f"Lãi suất là chi phí vốn của toàn bộ nền kinh tế. Mọi sự thay đổi bất ngờ đều gây rung lắc thị trường chứng khoán và crypto."
        if group == "employment":
            return f"Thị trường lao động là trụ cột thứ hai trong nhiệm vụ kép của ngân hàng trung ương, ảnh hưởng lớn đến sức khỏe tiêu dùng."
        if group == "gdp":
            return f"GDP đo lường tổng sản lượng và tốc độ tăng trưởng kinh tế thực tế của {country}."
        return f"Dữ liệu kinh tế {name} hỗ trợ giới đầu tư định vị chu kỳ kinh tế và khẩu vị rủi ro vĩ mô."

    @staticmethod
    def _infer_related_assets(country: str, currency: str) -> List[str]:
        """Infer affected asset tickers based on country and currency."""
        c = country.upper()
        if c in ("US", "USA"):
            return ["USD", "BTC", "ETH", "SPY"]
        if c in ("EU", "DE", "FR", "IT"):
            return ["EUR", "BTC"]
        if c in ("GB", "UK"):
            return ["GBP", "BTC"]
        if c in ("JP", "JPN"):
            return ["JPY", "BTC"]
        if c in ("CN", "CHN"):
            return ["CNH", "BTC"]
        return [currency, "BTC"] if currency else ["BTC"]
