"""Unit and integration tests for Strategy Lab MCP and Attribution Engine."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from src.strategy_lab.attribution_engine import (
    compute_sample_statistics,
    run_attribution_pipeline,
    scrub_secrets,
)
from src.strategy_lab.knowledge import get_strategy_knowledge, list_strategies
from src.strategy_lab.mcp_server import (
    analyze_closed_trades,
    get_closed_trades,
    get_strategy_knowledge as mcp_get_strategy_knowledge,
    get_trade_detail,
)
from src.strategy_lab.models import (
    ClosedTradeTelemetry,
    QuantitativeProof,
    SampleStatistics,
    StructuredAttributionOutput,
    TradeFilterParams,
    TradeSnapshot,
)
from src.strategy_lab.persistence import (
    get_reports_dir,
    load_closed_trades,
    save_trade_snapshot,
    sync_closed_trades,
)
from src.strategy_lab.report_generator import generate_issue_filename, render_markdown_report


@pytest.fixture(autouse=True)
def isolate_test_environment(tmp_path, monkeypatch):
    """Ensure all automated tests use an isolated temporary directory for reports and ledger."""
    monkeypatch.setenv("STRATEGY_LAB_REPORTS_DIR", str(tmp_path / "issues"))
    monkeypatch.setattr("src.strategy_lab.persistence._DEFAULT_TRADES_FILE", tmp_path / "closed_trades.json")


@pytest.fixture
def sample_trades() -> list[dict]:
    """Provide realistic sample closed trades with rich telemetry."""
    return [
        {
            "id": "TR-TEST-001-BTCUSDT",
            "symbol": "BTCUSDT",
            "direction": "LONG",
            "entryPrice": 80000.0,
            "exitPrice": 81200.0,
            "pnl": 30.0,
            "pnlPct": 1.5,
            "realizedPnlUsd": 30.0,
            "realizedPnlPct": 1.5,
            "status": "CLOSED_TP",
            "closeReason": "Upper barrier TP1 hit",
            "kaufmanEr": 0.62,
            "rsi": 54.0,
            "marketRegime": "Strong Trend",
            "marketScore": 78.0,
            "strategy": "KAMA Scalping",
            "openedAt": 1725440000000,
            "closedAt": 1725443600000,
        },
        {
            "id": "TR-TEST-002-ETHUSDT",
            "symbol": "ETHUSDT",
            "direction": "LONG",
            "entryPrice": 3000.0,
            "exitPrice": 2940.0,
            "pnl": -20.0,
            "pnlPct": -2.0,
            "realizedPnlUsd": -20.0,
            "realizedPnlPct": -2.0,
            "status": "CLOSED_SL",
            "closeReason": "Lower barrier SL hit",
            "kaufmanEr": 0.28,
            "rsi": 38.0,
            "marketRegime": "Sideway Consolidation",
            "marketScore": 35.0,
            "strategy": "KAMA Scalping",
            "openedAt": 1725450000000,
            "closedAt": 1725451800000,
        },
    ]


# ---------------------------------------------------------------------------
# 1. Models & Validation Tests
# ---------------------------------------------------------------------------


def test_closed_trade_model_validation(sample_trades):
    """Verify ClosedTradeTelemetry correctly normalizes camelCase and snake_case."""
    trade = ClosedTradeTelemetry.model_validate(sample_trades[0])
    assert trade.id == "TR-TEST-001-BTCUSDT"
    assert trade.entry_price == 80000.0
    assert trade.exit_price == 81200.0
    assert trade.pnl == 30.0
    assert trade.realized_pnl_usd == 30.0
    assert trade.kaufman_er == 0.62


def test_quantitative_proof_model():
    """Verify QuantitativeProof and StructuredAttributionOutput validation."""
    proof = QuantitativeProof(
        metric_name="Kaufman ER",
        observed_value=0.28,
        expected_threshold=0.55,
        deviation_pct=-49.1,
        severity="HIGH",
        confidence=0.95,
    )
    assert proof.severity == "HIGH"
    assert proof.confidence == 0.95


# ---------------------------------------------------------------------------
# 2. Secret Scrubbing & Privacy
# ---------------------------------------------------------------------------


def test_secret_scrubber():
    """Ensure sensitive API keys and tokens are redacted."""
    raw = "Connecting with api_key: 'sk-1234567890abcdef1234567890' and binance_secret: 'abcdef1234567890abcdef'"
    cleaned = scrub_secrets(raw)
    assert "sk-1234567890abcdef1234567890" not in cleaned
    assert "[REDACTED_SECRET]" in cleaned


# ---------------------------------------------------------------------------
# 3. Knowledge Base Tests
# ---------------------------------------------------------------------------


def test_knowledge_base_retrieval():
    """Verify strategies can be listed and retrieved from the knowledge base."""
    strategies = list_strategies()
    assert len(strategies) > 0

    kb = get_strategy_knowledge("STRAT-001")
    assert kb["status"] if "status" in kb else True
    assert len(kb.get("strategies", [])) >= 1
    assert "KAMA" in kb["strategies"][0]["name"]


# ---------------------------------------------------------------------------
# 4. Persistence & Trade Sync
# ---------------------------------------------------------------------------


def test_persistence_trade_sync_and_filtering(sample_trades):
    """Test sync_closed_trades and load_closed_trades with outcome filtering."""
    sync_closed_trades(sample_trades)

    # All
    all_t = load_closed_trades(TradeFilterParams(outcome="ALL"))
    assert len(all_t) >= 2

    # Win only
    wins = load_closed_trades(TradeFilterParams(outcome="WIN"))
    for w in wins:
        assert (w.realized_pnl_usd if w.realized_pnl_usd is not None else w.pnl) > 0

    # Loss only
    losses = load_closed_trades(TradeFilterParams(outcome="LOSS"))
    for l in losses:
        assert (l.realized_pnl_usd if l.realized_pnl_usd is not None else l.pnl) < 0


def test_trade_snapshot_persistence(sample_trades):
    """Verify trade snapshot can be saved and loaded."""
    trade_objs = [ClosedTradeTelemetry.model_validate(t) for t in sample_trades]
    snap = TradeSnapshot(
        run_id="RUN-TEST-001",
        created_at="2026-09-04T00:00:00Z",
        strategy_id="STRAT-001",
        strategy_name="KAMA Trend",
        strategy_version="1.0.0",
        knowledge_version="2026.09",
        trades_count=len(trade_objs),
        trades=trade_objs,
    )
    p = save_trade_snapshot(snap)
    assert p.exists()


# ---------------------------------------------------------------------------
# 5. Deterministic Quantitative Statistics
# ---------------------------------------------------------------------------


def test_compute_sample_statistics(sample_trades):
    """Verify statistics computation across sample trades."""
    trade_objs = [ClosedTradeTelemetry.model_validate(t) for t in sample_trades]
    stats = compute_sample_statistics(trade_objs)

    assert stats.sample_size == 2
    assert stats.win_count == 1
    assert stats.loss_count == 1
    assert stats.win_rate_pct == 50.0
    assert stats.avg_pnl_usd == 5.0
    assert stats.profit_factor == 1.5


# ---------------------------------------------------------------------------
# 6. Markdown Report Generation
# ---------------------------------------------------------------------------


def test_markdown_report_generation(sample_trades):
    """Verify filename generation and report markdown structure."""
    fname = generate_issue_filename("RUN-20260904120000-ABCDEF")
    assert fname.startswith("issue_")
    assert fname.endswith(".md")

    # Run end-to-end pipeline with explicit trades in Vietnamese
    output, snapshot, run_record, report_path = run_attribution_pipeline(
        explicit_trades=sample_trades,
        strategy_id="STRAT-001",
        language="vi",
    )

    assert run_record.status == "SUCCESS"
    assert report_path.exists()

    with open(report_path, "r", encoding="utf-8") as f:
        content = f.read()

    assert "[STRATEGY LAB ATTRIBUTION REPORT]" in content
    assert "Tóm Tắt Điều Hành" in content
    assert "Thống Kê Định Lượng" in content
    assert "Phân Tích Nguyên Nhân Gốc Rễ" in content
    assert "Khuyến Nghị Tối Ưu Hóa Tham Số" in content
    assert "Raw Structured JSON Audit Block" in content

    # Also test English report generation
    _, _, _, path_en = run_attribution_pipeline(
        explicit_trades=sample_trades,
        strategy_id="STRAT-001",
        language="en",
    )
    with open(path_en, "r", encoding="utf-8") as f:
        content_en = f.read()
    assert "Executive Summary" in content_en
    assert "Quantitative Performance Matrix" in content_en
    assert "Root Cause Loss Attribution" in content_en
    assert "Actionable Parameter Optimization Recommendations" in content_en


# ---------------------------------------------------------------------------
# 7. FastMCP Tools Execution
# ---------------------------------------------------------------------------


def test_mcp_get_closed_trades(sample_trades):
    """Verify MCP get_closed_trades tool returns valid JSON."""
    sync_closed_trades(sample_trades)
    resp = get_closed_trades(outcome="ALL", limit=10)
    data = json.loads(resp)
    assert data["status"] == "success"
    assert "trades" in data
    assert len(data["trades"]) >= 2


def test_mcp_get_trade_detail(sample_trades):
    """Verify MCP get_trade_detail tool retrieves full trade."""
    sync_closed_trades(sample_trades)
    resp = get_trade_detail("TR-TEST-001-BTCUSDT")
    data = json.loads(resp)
    assert data["status"] == "success"
    assert data["trade"]["id"] == "TR-TEST-001-BTCUSDT"
    assert data["trade"]["entryPrice"] == 80000.0


def test_mcp_get_trade_detail_not_found():
    """Verify MCP get_trade_detail tool handles non-existent ID gracefully."""
    resp = get_trade_detail("TR-NON-EXISTENT-XYZ")
    data = json.loads(resp)
    assert data["status"] == "error"
    assert "not found" in data["message"].lower()


def test_mcp_get_strategy_knowledge():
    """Verify MCP get_strategy_knowledge tool returns rulebook."""
    resp = mcp_get_strategy_knowledge("STRAT-001")
    data = json.loads(resp)
    assert data["status"] == "success"
    assert "knowledge" in data
    assert len(data["knowledge"]["strategies"]) >= 1


def test_mcp_analyze_closed_trades(sample_trades):
    """Verify MCP analyze_closed_trades 1-click execution."""
    sync_closed_trades(sample_trades)
    resp = analyze_closed_trades(outcome="ALL", limit=5)
    data = json.loads(resp)
    assert data["status"] == "success"
    assert "run_id" in data
    assert "report_file" in data
    assert Path(data["report_path"]).exists()


def test_llm_json_resilient_parsing():
    """Verify that StructuredAttributionOutput tolerates LLM inconsistencies."""
    imperfect_llm_dict = {
        "executive_summary": "Analysis completed with recommendations.",
        "confidence_score": "0.92",
        "parameter_recommendations": [
            {
                "parameter_name": "kaufman_er_min_threshold",
                "current_value": 0.45,
                "recommended_value": 0.55,
                "rationale": "Avoid choppy chop.",
            },
            {
                "param_name": "atr_multiplier",
                "current_value": 1.5,
                "recommended_value": 2.0,
                "pct_change": "+33.3%",
                "rationale": "Widen stop loss buffer.",
            },
        ],
        "loss_breakdown": [
            {
                "trade_id": "TR-TEST-002",
                "symbol": "ETHUSDT",
                "pnl": "-15.5",
                "root_cause_category": "momentum_exhaustion",
                "explanation": "Entered at top",
                "proof": [
                    {
                        "metric_name": "ER",
                        "observed_value": 0.25,
                        "expected_threshold": 0.45,
                        "severity": "high",
                        "confidence": "0.90",
                    }
                ],
            }
        ],
        "strategy_issues": [
            {
                "issue_id": "ISS-001",
                "issue_type": "systemic_flaw",
                "title": "Low ER filter",
                "description": "Needs higher threshold",
                "evidence": "2 losses",
                "priority": "high",
            }
        ],
    }

    validated = StructuredAttributionOutput.model_validate(imperfect_llm_dict)
    assert validated.summary == "Analysis completed with recommendations."
    assert validated.confidence_score == 0.92
    assert len(validated.parameter_recommendations) == 2
    assert validated.parameter_recommendations[0].param_name == "kaufman_er_min_threshold"
    assert validated.parameter_recommendations[0].current_value == "0.45"
    assert validated.parameter_recommendations[0].recommended_value == "0.55"
    assert validated.parameter_recommendations[0].pct_change == "N/A"
    assert validated.loss_breakdown[0].root_cause_category == "MOMENTUM_EXHAUSTION"
    assert validated.strategy_issues[0].issue_type == "SYSTEMIC"
    assert validated.strategy_issues[0].priority == "HIGH"

