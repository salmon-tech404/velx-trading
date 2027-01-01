"""FastAPI routes bridging the Strategy Lab UI with the Attribution Engine and MCP persistence."""

from __future__ import annotations

import asyncio
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from src.auth.dependencies import get_current_user, require_admin
from src.strategy_lab.attribution_engine import run_attribution_pipeline
from src.strategy_lab.knowledge import get_strategy_knowledge, list_strategies
from src.strategy_lab.models import TradeFilterParams
from src.strategy_lab.persistence import (
    delete_closed_trades_for_user,
    get_reports_dir,
    get_run_record,
    list_run_records,
    load_closed_trades,
    load_closed_trades_for_user,
    sync_closed_trades_for_user,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/strategy-lab",
    tags=["Strategy Lab AI & MCP"],
    dependencies=[Depends(require_admin)],
)


class SyncTradesRequest(BaseModel):
    trades: List[Dict[str, Any]] = Field(..., description="List of closed trade objects")


class AnalyzeRequest(BaseModel):
    trades: Optional[List[Dict[str, Any]]] = Field(None, description="Explicit selected trades")
    outcome: Optional[str] = Field("ALL", description="ALL | WIN | LOSS")
    symbol: Optional[str] = Field(None, description="Optional symbol filter")
    strategy_id: Optional[str] = Field(None, description="Target strategy ID e.g. STRAT-001")
    model_name: Optional[str] = Field(None, description="Model override")
    provider: Optional[str] = Field(None, description="LLM provider override")
    language: Optional[str] = Field("en", description="Target language e.g. en or vi")
    user_id: Optional[str] = Field(None, description="Analyse this account's history")


def _run_analysis_worker(
    explicit_trades: Optional[List[Dict[str, Any]]],
    filter_params: Optional[TradeFilterParams],
    strategy_id: Optional[str],
    model_name: Optional[str],
    provider: Optional[str],
    language: Optional[str] = "en",
) -> None:
    """Background worker to run attribution analysis."""
    try:
        run_attribution_pipeline(
            filter_params=filter_params,
            explicit_trades=explicit_trades,
            strategy_id=strategy_id,
            model_name=model_name,
            provider=provider,
            language=language or "en",
        )
    except Exception as exc:
        logger.error("Background analysis worker failed: %s", exc, exc_info=True)


@router.post("/sync-trades")
async def sync_trades_endpoint(
    payload: SyncTradesRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Synchronize closed trades from the Web UI into this account's history."""
    try:
        total = sync_closed_trades_for_user(payload.trades, user_id=current_user["id"])
        return {"status": "success", "synced_count": len(payload.trades), "total_in_store": total}
    except Exception as exc:
        logger.error("Failed to sync trades: %s", exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))


@router.delete("/trades")
async def clear_trades_endpoint(
    trade_id: Optional[str] = Query(None, description="Optional specific trade ID to delete"),
    user_id: Optional[str] = Query(None, description="Account to clear (admins only)"),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Clear all closed trades (or a specific trade) for the account in the database."""
    try:
        if user_id and current_user.get("role") == "admin":
            target_user_id = user_id
        else:
            target_user_id = current_user["id"]

        deleted = delete_closed_trades_for_user(user_id=target_user_id, trade_id=trade_id)
        return {"status": "success", "userId": target_user_id, "deleted_count": deleted}
    except Exception as exc:
        logger.error("Failed to clear trades for user %s: %s", current_user.get("id"), exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))


@router.get("/traders")
async def list_traders_endpoint(current_user: Dict[str, Any] = Depends(require_admin)):
    """List accounts an admin can inspect, so the UI can offer a trader picker."""
    from src.db.connection import get_db

    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT u.id, u.email, u.role,
                   (SELECT COUNT(*) FROM trades t WHERE t.user_id = u.id) AS trade_count
            FROM users u
            WHERE u.is_active = 1
            ORDER BY u.created_at
            """
        ).fetchall()

    return {
        "status": "success",
        "traders": [
            {
                "userId": r["id"],
                "email": r["email"],
                "role": r["role"],
                "tradeCount": int(r["trade_count"] or 0),
            }
            for r in rows
        ],
    }


@router.get("/trades")
async def list_trades_endpoint(
    outcome: Optional[str] = Query("ALL"),
    symbol: Optional[str] = Query(None),
    strategy: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    user_id: Optional[str] = Query(None, description="Inspect this account's history"),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Retrieve closed trades for one account.

    Defaults to the caller's own history; an admin may target another account
    explicitly. Switching accounts replaces the context entirely — results are
    never merged across users.
    """
    params = TradeFilterParams(
        outcome=outcome.upper() if outcome else "ALL",  # type: ignore
        symbol=symbol,
        strategy=strategy,
        limit=limit,
    )
    if user_id and current_user.get("role") == "admin":
        target_user_id = user_id
    else:
        target_user_id = current_user["id"]

    trades = load_closed_trades_for_user(target_user_id, params)
    return {
        "status": "success",
        "userId": target_user_id,
        "total": len(trades),
        "trades": [t.model_dump(by_alias=True) for t in trades],
    }


@router.get("/strategies")
async def list_strategies_endpoint():
    """Retrieve all available strategies defined in the knowledge base."""
    return {"status": "success", "strategies": list_strategies()}


@router.get("/knowledge/{strategy_id}")
async def get_knowledge_endpoint(strategy_id: str):
    """Retrieve rules, mathematical indicators and heuristics for a strategy."""
    kb = get_strategy_knowledge(strategy_id)
    return {"status": "success", "knowledge": kb}


@router.post("/analyze")
async def analyze_trades_endpoint(
    payload: AnalyzeRequest,
    background_tasks: BackgroundTasks,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Trigger AI post-mortem analysis for a single account.

    Runs directly and returns completed run details, or dispatches to background.
    """
    try:
        filter_params = None
        explicit_trades = payload.trades

        if not explicit_trades:
            filter_params = TradeFilterParams(
                symbol=payload.symbol,
                strategy=payload.strategy_id,
                outcome=payload.outcome.upper() if payload.outcome else "ALL",  # type: ignore
                limit=100,
            )
            # Resolve the account's own history up front and hand it over as an
            # explicit set: the attribution pipeline's default loader is
            # account-agnostic and would analyse everyone's trades together.
            if payload.user_id and current_user.get("role") == "admin":
                target_user_id = payload.user_id
            else:
                target_user_id = current_user["id"]

            scoped = load_closed_trades_for_user(target_user_id, filter_params)
            explicit_trades = [t.model_dump(by_alias=True) for t in scoped]
            filter_params = None

        # Run synchronously for responsive instant feedback (takes 2-5s with heuristics/fast LLM)
        loop = asyncio.get_event_loop()
        output, snapshot, run_record, report_path = await loop.run_in_executor(
            None,
            run_attribution_pipeline,
            filter_params,
            explicit_trades,
            payload.strategy_id,
            payload.model_name,
            payload.provider,
            payload.language or "en",
        )

        return {
            "status": "success",
            "run_id": run_record.run_id,
            "report_file_name": run_record.report_file_name,
            "report_file_path": str(report_path),
            "trades_count": snapshot.trades_count,
            "statistics": output.statistics.model_dump(),
            "summary": output.summary,
            "loss_breakdown_count": len(output.loss_breakdown),
            "parameter_recommendations": [p.model_dump() for p in output.parameter_recommendations],
            "detected_patterns": [p.model_dump() for p in output.detected_patterns],
            "confidence_score": output.confidence_score,
        }
    except Exception as exc:
        logger.error("Analysis execution failed: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Phân tích thất bại: {str(exc)}",
        )


@router.get("/runs")
async def list_runs_endpoint(limit: int = Query(50, ge=1, le=100)):
    """List recent analysis runs from persistent ledger."""
    records = list_run_records(limit)
    return {"status": "success", "runs": [r.model_dump() for r in records]}


@router.get("/runs/{run_id}")
async def get_run_endpoint(run_id: str):
    """Get status and details of a specific run."""
    record = get_run_record(run_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Run '{run_id}' not found")
    return {"status": "success", "run": record.model_dump()}


@router.get("/reports/{filename}")
async def get_report_content_endpoint(filename: str):
    """Read raw Markdown content of a generated issue report."""
    # Sanitize filename to prevent path traversal
    safe_name = Path(filename).name
    if not safe_name.endswith(".md"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid report format")

    report_path = get_reports_dir() / safe_name
    if not report_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Báo cáo '{safe_name}' không tồn tại")

    try:
        with open(report_path, "r", encoding="utf-8") as f:
            content = f.read()
        return {"status": "success", "filename": safe_name, "content": content}
    except Exception as exc:
        logger.error("Failed to read report %s: %s", safe_name, exc)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))
