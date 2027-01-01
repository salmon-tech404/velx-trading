"""Macro Calendar REST API Endpoints.

Provides endpoints for:
1. Querying macro & crypto risk events with filters (GET /api/calendar/events)
2. Getting single event detail (GET /api/calendar/events/{event_id})
"""

from __future__ import annotations

from datetime import datetime, timezone
import logging
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field

from src.auth.dependencies import get_current_user
from src.services.calendar_service import calendar_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/calendar",
    tags=["Macro Calendar"],
    dependencies=[Depends(get_current_user)],
)


class MacroCalendarEventModel(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    id: str
    name: str
    category: str = Field(..., description="Event category: 'macro' | 'crypto'")
    group: str = Field(..., description="Category group: e.g. inflation, interest_rate, employment, growth, token_unlock")
    country_or_org: str = Field(..., description="Country or organization e.g. US, EU, Fed, Ethereum Foundation")
    scheduled_at: str = Field(..., description="ISO 8601 UTC timestamp")
    impact_level: str = Field(..., description="Projected impact: 'high' | 'medium' | 'low'")
    impact_label: str = Field(..., description="Human-readable contextual label of impact")
    status: str = Field(..., description="Lifecycle status: 'upcoming' | 'released' | 'delayed' | 'cancelled'")
    data_status: str = Field(..., description="Data state: 'unreleased' | 'verified' | 'sync_error' | 'stale'")
    canonical_key: Optional[str] = Field(default=None, description="Canonical catalog key")
    scale: Optional[str] = Field(default=None, description="Data scale: 'K', 'M', 'B', 'T'")
    source_ticker: Optional[str] = Field(default=None, description="TradingView source ticker")
    verification: Optional[str] = Field(default=None, description="Verification status e.g. cross_checked, official, single_source, time_mismatch")
    sources_matched: List[str] = Field(default_factory=list, description="List of matched data sources")
    date_basis: Optional[str] = Field(default=None, description="Basis of event date: 'event' | 'announcement'")
    period: Optional[str] = Field(default=None, description="Data reporting period e.g. Aug 2026, Q2 2026")
    unit: Optional[str] = Field(default=None, description="Measurement unit e.g. %, K, B, $")
    previous_original: Optional[float] = Field(default=None, description="Initial released value of previous period")
    previous_revised: Optional[float] = Field(default=None, description="Revised value of previous period if adjusted")
    consensus: Optional[float] = Field(default=None, description="Market consensus forecast")
    actual: Optional[float] = Field(default=None, description="Actual published figure if released")
    related_assets: List[str] = Field(default_factory=list, description="List of ticker symbols/currencies affected")
    source_name: str = Field(..., description="Publishing authority or verified data vendor")
    source_url: Optional[str] = Field(default=None, description="Official citation or data URL")
    last_synced_at: str = Field(..., description="ISO 8601 timestamp of data verification")
    description: Optional[str] = Field(default="", description="Plain-language definition of the event")
    why_it_matters: Optional[str] = Field(default="", description="Market risk context and trading implications")
    name_vi: Optional[str] = Field(default=None, description="Vietnamese localized name")
    impact_label_vi: Optional[str] = Field(default=None, description="Vietnamese contextual label of impact")
    why_it_matters_vi: Optional[str] = Field(default=None, description="Vietnamese market risk context")
    description_vi: Optional[str] = Field(default=None, description="Vietnamese plain-language definition")


class MacroCalendarListResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")

    events: List[MacroCalendarEventModel]
    total: int
    last_updated: str
    sync: Optional[Dict[str, Any]] = Field(default=None, description="Provider synchronization status")


@router.get("/events", response_model=MacroCalendarListResponse)
async def get_macro_events(
    start_date: Optional[str] = Query(default=None, description="Start date filter YYYY-MM-DD"),
    end_date: Optional[str] = Query(default=None, description="End date filter YYYY-MM-DD"),
    category: Optional[str] = Query(default=None, description="Filter: 'macro' or 'crypto'"),
    impact_level: Optional[str] = Query(default=None, description="Filter: 'high', 'medium', 'low'"),
    country: Optional[str] = Query(default=None, description="Filter by country or organization code"),
):
    """Query scheduled economic and crypto catalyst events with optional filters."""
    result = calendar_service.get_events_with_status(
        start_date=start_date,
        end_date=end_date,
        category=category,
        impact_level=impact_level,
        country=country,
    )
    raw_events = result.get("events", [])
    sync_info = result.get("sync")
    now_iso = datetime.now(timezone.utc).isoformat()
    return MacroCalendarListResponse(
        events=[MacroCalendarEventModel(**e) for e in raw_events],
        total=len(raw_events),
        last_updated=now_iso,
        sync=sync_info,
    )


@router.get("/events/{event_id}", response_model=MacroCalendarEventModel)
async def get_macro_event_detail(event_id: str):
    """Retrieve detailed data for a specific calendar event."""
    event = calendar_service.get_event_by_id(event_id)
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Calendar event '{event_id}' not found.",
        )
    return MacroCalendarEventModel(**event)
