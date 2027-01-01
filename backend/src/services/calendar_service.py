"""Macro Calendar Service - Business logic & event store for Market Risk Events.

Coordinates data from TradingView, ForexFactory, Binance Announcements, and FRED.
Conforms strictly to the MacroCalendarEventModel schema with multi-week store caching.
"""

from __future__ import annotations

from datetime import datetime, timezone, timedelta
import difflib
import json
import logging
import os
from pathlib import Path
import re
import threading
from typing import Any, Callable, Dict, List, Optional

from src.services.calendar_providers import (
    TradingViewCalendarProvider,
    BinanceCryptoCalendarProvider,
    ForexFactoryCalendarProvider,
    FredReleaseProvider,
    fomc_decision_datetimes,
    resolve_indicator,
)

logger = logging.getLogger(__name__)

FF_TITLE_TO_CANONICAL: Dict[str, str] = {
    "cpi y/y": "US.CPI_YOY",
    "federal funds rate": "US.FED_RATE_DECISION",
    "non-farm employment change": "US.NFP",
    "unemployment rate": "US.UNEMPLOYMENT",
    "core cpi m/m": "US.CORE_CPI_MOM",
    "cpi m/m": "US.CPI_MOM",
    "ism services pmi": "US.ISM_SERVICES",
}


def _clean_title_for_sim(title: str) -> str:
    s = title.lower()
    for w in ["yoy", "mom", "y/y", "m/m", "prel", "final", "adv", "flash"]:
        s = re.sub(r"\b" + re.escape(w) + r"\b", "", s)
        s = s.replace(w, "")
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return " ".join(s.split())


def _parse_dt(s: str) -> datetime:
    s = s.replace("Z", "+00:00")
    dt = datetime.fromisoformat(s)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


_UNSET = object()


class CalendarService:
    """Service for querying and synchronizing macro and crypto calendar events."""

    def __init__(
        self,
        store_path: Optional[Path] = None,
        tradingview_provider: Optional[TradingViewCalendarProvider] = None,
        forexfactory_provider: Any = _UNSET,
        binance_crypto_provider: Optional[BinanceCryptoCalendarProvider] = None,
        fred_provider: Any = _UNSET,
        now_fn: Optional[Callable[[], datetime]] = None,
    ) -> None:
        default_store = Path(__file__).resolve().parents[2] / "data" / "calendar_events_store.json"
        self._store_path = store_path or default_store
        self._tradingview_provider = (
            tradingview_provider if tradingview_provider is not None else TradingViewCalendarProvider()
        )
        if forexfactory_provider is _UNSET:
            self._forexfactory_provider = ForexFactoryCalendarProvider()
        else:
            self._forexfactory_provider = forexfactory_provider

        self._binance_crypto_provider = (
            binance_crypto_provider if binance_crypto_provider is not None else BinanceCryptoCalendarProvider()
        )
        if fred_provider is _UNSET:
            self._fred_provider = FredReleaseProvider()
        else:
            self._fred_provider = fred_provider

        self._now_fn = now_fn or (lambda: datetime.now(timezone.utc))
        self._lock = threading.Lock()
        self._store: Dict[str, Any] = self._load_store()

    def set_tradingview_provider(self, provider: Any) -> None:
        """Inject an alternative TradingView provider (e.g. for testing)."""
        self._tradingview_provider = provider
        self._store = {}

    def set_binance_crypto_provider(self, provider: Any) -> None:
        """Inject an alternative Binance crypto provider (e.g. for testing)."""
        self._binance_crypto_provider = provider
        self._store = {}

    def set_forexfactory_provider(self, provider: Any) -> None:
        """Inject an alternative ForexFactory provider (e.g. for testing)."""
        self._forexfactory_provider = provider
        self._store = {}

    def set_fred_provider(self, provider: Any) -> None:
        """Inject an alternative FRED provider (e.g. for testing)."""
        self._fred_provider = provider
        self._store = {}

    def set_finnhub_provider(self, provider: Any) -> None:
        """Legacy setter for Finnhub provider."""
        self._finnhub_provider = provider

    def _load_store(self) -> Dict[str, Any]:
        if getattr(self, "_store", None) is not None:
            return self._store
        if not self._store_path.exists():
            return {}
        try:
            with open(self._store_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, dict) else {}
        except Exception as exc:
            logger.warning("Failed to read calendar store at %s: %s", self._store_path, exc)
            return {}

    def _save_store(self, data: Dict[str, Any]) -> None:
        self._store_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = self._store_path.with_suffix(".tmp")
        try:
            with open(tmp_path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            os.replace(tmp_path, self._store_path)
        except Exception as exc:
            logger.error("Failed to write calendar store at %s: %s", self._store_path, exc)
            if tmp_path.exists():
                try:
                    tmp_path.unlink()
                except Exception:
                    pass

    def _get_target_weeks(self, start_d: datetime.date, end_d: datetime.date) -> List[tuple[int, int]]:
        weeks: List[tuple[int, int]] = []
        cur = start_d
        while cur <= end_d + timedelta(days=7):
            y, w, _ = cur.isocalendar()
            week_key = (y, w)
            if week_key not in weeks:
                w_start = datetime.fromisocalendar(y, w, 1).date()
                w_end = datetime.fromisocalendar(y, w, 7).date()
                if w_start <= end_d and w_end >= start_d:
                    weeks.append(week_key)
            cur += timedelta(days=7)
        return weeks

    @staticmethod
    def _deduplicate_events(events: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        deduped: Dict[tuple, Dict[str, Any]] = {}
        for e in events:
            country = e.get("country_or_org")
            canonical_or_title = e.get("canonical_key") or e.get("name", "").lower()
            sched = e.get("scheduled_at")
            try:
                dt_round = _parse_dt(sched).replace(minute=0, second=0, microsecond=0)
            except Exception:
                dt_round = sched
            k = (country, canonical_or_title, dt_round)

            if k not in deduped:
                deduped[k] = e
            else:
                existing = deduped[k]
                s_exist = len(existing.get("sources_matched") or [])
                s_new = len(e.get("sources_matched") or [])
                if s_new > s_exist:
                    deduped[k] = e
                elif s_new == s_exist:
                    if existing.get("actual") is None and e.get("actual") is not None:
                        deduped[k] = e
                    elif existing.get("verification") != "official" and e.get("verification") == "official":
                        deduped[k] = e
        return list(deduped.values())

    def _enrich_and_cross_check_macro_events(
        self,
        events: List[Dict[str, Any]],
        w_start_str: str,
        w_end_str: str,
        ff_events: List[Dict[str, Any]],
        now: datetime,
    ) -> List[Dict[str, Any]]:
        for e in events:
            e.setdefault("verification", "single_source")
            e.setdefault("sources_matched", ["tradingview"])
            e.setdefault("date_basis", "event")

        # ForexFactory cross-check
        if ff_events:
            ff_times = [_parse_dt(x["scheduled_at"]) for x in ff_events if x.get("scheduled_at")]
            if ff_times:
                ff_start = min(ff_times).replace(hour=0, minute=0, second=0, microsecond=0)
                ff_end = (max(ff_times) + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)

                for e in events:
                    e_dt = _parse_dt(e["scheduled_at"])
                    if not (ff_start <= e_dt < ff_end):
                        continue

                    e_country = e.get("country_or_org")
                    e_canon = e.get("canonical_key")
                    e_clean = _clean_title_for_sim(e.get("name", ""))

                    best_candidate = None
                    best_score = -1.0

                    for ff_item in ff_events:
                        if ff_item.get("country") != e_country:
                            continue
                        ff_title = ff_item.get("title", "")
                        ff_canon = FF_TITLE_TO_CANONICAL.get(ff_title.strip().lower())
                        canon_match = bool(ff_canon and e_canon == ff_canon)
                        sim = difflib.SequenceMatcher(None, e_clean, _clean_title_for_sim(ff_title)).ratio()

                        if not (canon_match or sim >= 0.6):
                            continue

                        ff_dt = _parse_dt(ff_item["scheduled_at"])
                        diff_mins = abs((e_dt - ff_dt).total_seconds()) / 60.0

                        if diff_mins <= 60.0:
                            score = (100.0 if canon_match else 50.0) + sim - (diff_mins / 60.0)
                        else:
                            score = (20.0 if canon_match else 10.0) + sim - (diff_mins / 60.0)

                        if score > best_score:
                            best_score = score
                            best_candidate = (ff_item, diff_mins)

                    if best_candidate:
                        ff_item, diff_mins = best_candidate
                        if diff_mins <= 60.0:
                            e["verification"] = "cross_checked"
                            if "forexfactory" not in e["sources_matched"]:
                                e["sources_matched"].append("forexfactory")
                        else:
                            e["verification"] = "time_mismatch"

        # FOMC official anchors
        fomc_dts = fomc_decision_datetimes(w_start_str, w_end_str)
        for fomc_dt in fomc_dts:
            matching_tv = [
                e
                for e in events
                if e.get("country_or_org") == "US"
                and (
                    e.get("canonical_key") == "US.FED_RATE_DECISION"
                    or "Fed Interest Rate Decision" in e.get("name", "")
                )
            ]
            if matching_tv:
                for tv_ev in matching_tv:
                    diff_mins = abs((_parse_dt(tv_ev["scheduled_at"]) - fomc_dt).total_seconds()) / 60.0
                    if diff_mins <= 60.0:
                        tv_ev["verification"] = "cross_checked"
                        if "fed_official" not in tv_ev["sources_matched"]:
                            tv_ev["sources_matched"].append("fed_official")
                    else:
                        tv_ev["verification"] = "time_mismatch"
                        logger.warning(
                            "FOMC event time mismatch: TradingView=%s vs Official=%s",
                            tv_ev.get("scheduled_at"),
                            fomc_dt.isoformat(),
                        )
            else:
                cat_info = resolve_indicator("US", "Fed Interest Rate Decision")
                name_vi = cat_info.get("name_vi", "Quyết định Lãi suất Fed") if cat_info else "Quyết định Lãi suất Fed"
                group = cat_info.get("group", "interest_rate") if cat_info else "interest_rate"
                official_ev = {
                    "id": f"official-fomc-{fomc_dt.strftime('%Y%m%d')}",
                    "canonical_key": "US.FED_RATE_DECISION",
                    "country_or_org": "US",
                    "category": "macro",
                    "group": group,
                    "impact_level": "high",
                    "impact_label": "High Volatility",
                    "name": "Fed Interest Rate Decision",
                    "name_vi": name_vi,
                    "source_name": "Federal Reserve (official calendar)",
                    "verification": "official",
                    "sources_matched": ["fed_official"],
                    "scheduled_at": fomc_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "status": "scheduled" if fomc_dt > now else "released",
                    "data_status": "verified",
                    "consensus": None,
                    "previous": None,
                    "actual": None,
                    "scale": "%",
                    "unit": "%",
                    "description": "",
                    "why_it_matters": "",
                    "date_basis": "event",
                }
                events.append(official_ev)

        return self._deduplicate_events(events)

    def get_events_with_status(
        self,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        category: Optional[str] = None,
        impact_level: Optional[str] = None,
        country: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Fetch calendar events along with real synchronization status across providers."""
        now = self._now_fn()
        now_date = now.date()
        now_iso = now.isoformat()

        if start_date:
            try:
                s_date = datetime.strptime(start_date[:10], "%Y-%m-%d").date()
            except ValueError:
                s_date = (now - timedelta(days=7)).date()
        else:
            s_date = (now - timedelta(days=7)).date()

        if end_date:
            try:
                e_date = datetime.strptime(end_date[:10], "%Y-%m-%d").date()
            except ValueError:
                e_date = (now + timedelta(days=30)).date()
        else:
            e_date = (now + timedelta(days=30)).date()

        target_weeks = self._get_target_weeks(s_date, e_date)

        macro_status = "ok"
        macro_msg: Optional[str] = None
        macro_last_synced: Optional[str] = None

        crypto_status = "ok"
        crypto_msg: Optional[str] = None
        crypto_last_synced: Optional[str] = None

        all_macro_events: List[Dict[str, Any]] = []
        all_crypto_events: List[Dict[str, Any]] = []

        with self._lock:
            store = self._load_store()
            store_dirty = False

            # 1. Macro sync
            if category != "crypto":
                # Check if any macro week needs refresh
                macro_needs_refresh = False
                for y, w in target_weeks:
                    w_end_dt = datetime.fromisocalendar(y, w, 7).replace(tzinfo=timezone.utc)
                    week_key = f"macro:{y}-W{w:02d}"
                    existing_entry = store.get(week_key)
                    ttl = 86400 if w_end_dt.date() < now_date else 900
                    if not (existing_entry and existing_entry.get("synced_at")):
                        macro_needs_refresh = True
                        break
                    try:
                        synced_at_dt = _parse_dt(existing_entry["synced_at"])
                        if (now - synced_at_dt).total_seconds() >= ttl:
                            macro_needs_refresh = True
                            break
                    except Exception:
                        macro_needs_refresh = True
                        break

                ff_events: List[Dict[str, Any]] = []
                ff_status = "ok"
                if macro_needs_refresh and self._forexfactory_provider:
                    try:
                        ff_events = self._forexfactory_provider.fetch_this_week()
                    except Exception as ff_exc:
                        logger.warning("ForexFactory provider failed: %s", ff_exc)
                        ff_status = "error"
                        macro_msg = "ForexFactory cross-check unavailable; events are single-source"

                for y, w in target_weeks:
                    w_start_dt = datetime.fromisocalendar(y, w, 1).replace(tzinfo=timezone.utc)
                    w_end_dt = datetime.fromisocalendar(y, w, 7).replace(tzinfo=timezone.utc)
                    w_start_str = w_start_dt.strftime("%Y-%m-%d")
                    w_end_str = w_end_dt.strftime("%Y-%m-%d")

                    week_key = f"macro:{y}-W{w:02d}"
                    existing_entry = store.get(week_key)

                    ttl = 86400 if w_end_dt.date() < now_date else 900
                    needs_refresh = True
                    if existing_entry and existing_entry.get("synced_at"):
                        try:
                            synced_at_dt = _parse_dt(existing_entry["synced_at"])
                            if (now - synced_at_dt).total_seconds() < ttl:
                                needs_refresh = False
                        except Exception:
                            needs_refresh = True

                    if not needs_refresh and existing_entry:
                        all_macro_events.extend(existing_entry.get("events", []))
                        macro_last_synced = existing_entry.get("synced_at")
                    else:
                        # Attempt provider refresh
                        try:
                            if not self._tradingview_provider:
                                raise RuntimeError("TradingView provider unavailable")
                            live_events = self._tradingview_provider.fetch_economic_calendar(
                                w_start_str, w_end_str
                            )
                            enriched_events = self._enrich_and_cross_check_macro_events(
                                live_events,
                                w_start_str,
                                w_end_str,
                                ff_events,
                                now,
                            )
                            sources: Dict[str, str] = {"tradingview": "ok"}
                            if self._forexfactory_provider:
                                sources["forexfactory"] = ff_status

                            store[week_key] = {
                                "synced_at": now_iso,
                                "events": enriched_events,
                                "sources": sources,
                            }
                            store_dirty = True
                            all_macro_events.extend(enriched_events)
                            macro_last_synced = now_iso
                        except Exception as exc:
                            logger.warning("Macro provider failed for %s: %s", week_key, exc)
                            if existing_entry and existing_entry.get("events"):
                                # Fallback to existing stale data
                                stale_events = [
                                    {**ev, "data_status": "stale"} for ev in existing_entry.get("events", [])
                                ]
                                all_macro_events.extend(stale_events)
                                macro_status = "stale"
                                macro_last_synced = existing_entry.get("synced_at")
                                macro_msg = f"TradingView refresh failed ({exc}); serving stale store data"
                            else:
                                if macro_status != "stale":
                                    macro_status = "error"
                                macro_msg = f"TradingView error: {exc}"

            # 2. Crypto sync
            if category != "macro":
                for y, w in target_weeks:
                    w_start_dt = datetime.fromisocalendar(y, w, 1).replace(tzinfo=timezone.utc)
                    w_end_dt = datetime.fromisocalendar(y, w, 7).replace(tzinfo=timezone.utc)
                    w_start_str = w_start_dt.strftime("%Y-%m-%d")
                    w_end_str = w_end_dt.strftime("%Y-%m-%d")

                    week_key = f"crypto:{y}-W{w:02d}"
                    existing_entry = store.get(week_key)

                    ttl = 86400 if w_end_dt.date() < now_date else 900
                    needs_refresh = True
                    if existing_entry and existing_entry.get("synced_at"):
                        try:
                            synced_at_dt = _parse_dt(existing_entry["synced_at"])
                            if (now - synced_at_dt).total_seconds() < ttl:
                                needs_refresh = False
                        except Exception:
                            needs_refresh = True

                    if not needs_refresh and existing_entry:
                        all_crypto_events.extend(existing_entry.get("events", []))
                        crypto_last_synced = existing_entry.get("synced_at")
                    else:
                        try:
                            if not self._binance_crypto_provider:
                                raise RuntimeError("Binance crypto provider unavailable")
                            live_crypto = self._binance_crypto_provider.fetch_crypto_calendar(
                                from_date=w_start_str,
                                to_date=w_end_str,
                            )
                            store[week_key] = {
                                "synced_at": now_iso,
                                "events": live_crypto,
                                "sources": {"binance": "ok"},
                            }
                            store_dirty = True
                            all_crypto_events.extend(live_crypto)
                            crypto_last_synced = now_iso
                        except Exception as exc:
                            logger.warning("Crypto provider failed for %s: %s", week_key, exc)
                            if existing_entry and existing_entry.get("events"):
                                stale_crypto = [
                                    {**ev, "data_status": "stale"} for ev in existing_entry.get("events", [])
                                ]
                                all_crypto_events.extend(stale_crypto)
                                crypto_status = "stale"
                                crypto_last_synced = existing_entry.get("synced_at")
                                crypto_msg = f"Binance refresh failed ({exc}); serving stale store data"
                            else:
                                if crypto_status != "stale":
                                    crypto_status = "error"
                                crypto_msg = f"Binance crypto error: {exc}"

            if store_dirty:
                self._save_store(store)
                self._store = store

        # Combine and deduplicate
        combined_events: List[Dict[str, Any]] = all_macro_events + all_crypto_events

        # Filtering
        filtered = combined_events
        if start_date:
            start_prefix = start_date[:10]
            filtered = [e for e in filtered if (e.get("scheduled_at") or "")[:10] >= start_prefix]

        if end_date:
            end_prefix = end_date[:10]
            filtered = [e for e in filtered if (e.get("scheduled_at") or "")[:10] <= end_prefix]

        if category and category != "all":
            filtered = [e for e in filtered if e.get("category") == category]

        if impact_level and impact_level != "all":
            filtered = [e for e in filtered if e.get("impact_level") == impact_level]

        if country and country != "all":
            filtered = [e for e in filtered if e.get("country_or_org") == country]

        deduped_final = self._deduplicate_events(filtered)
        deduped_final.sort(key=lambda item: item.get("scheduled_at", ""))

        return {
            "events": deduped_final,
            "sync": {
                "macro": {
                    "status": macro_status,
                    "last_synced_at": macro_last_synced,
                    "message": macro_msg,
                },
                "crypto": {
                    "status": crypto_status,
                    "last_synced_at": crypto_last_synced,
                    "message": crypto_msg,
                },
            },
        }

    def get_events(
        self,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        category: Optional[str] = None,
        impact_level: Optional[str] = None,
        country: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Preserves legacy signature returning only list of events."""
        return self.get_events_with_status(
            start_date=start_date,
            end_date=end_date,
            category=category,
            impact_level=impact_level,
            country=country,
        )["events"]

    def get_event_by_id(self, event_id: str) -> Optional[Dict[str, Any]]:
        """Find a single event by ID across stored events."""
        with self._lock:
            store = self._load_store()
            for entry in store.values():
                if isinstance(entry, dict):
                    for event in entry.get("events", []):
                        if event.get("id") == event_id:
                            return event
        return None


# Module-level default instance
calendar_service = CalendarService()
