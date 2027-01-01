"""Pydantic data models and schemas for Strategy Lab MCP and Attribution Engine."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, ConfigDict, Field, model_validator


class ClosedTradeTelemetry(BaseModel):
    """Rich telemetry model for a closed trade supporting both camelCase and snake_case."""

    model_config = ConfigDict(populate_by_name=True)

    id: str = Field(..., description="Unique trade identifier, e.g. TR-170000000-BTCUSDT")
    symbol: str = Field(..., description="Trading pair symbol, e.g. BTCUSDT")
    direction: Literal["LONG", "SHORT"] = Field("LONG", description="Trade direction")
    side: Optional[Literal["BUY", "SELL"]] = Field(None, description="Order side")
    entry_price: float = Field(..., alias="entryPrice", description="Executed entry price")
    exit_price: float = Field(0.0, alias="exitPrice", description="Executed exit/closing price")
    close_price: Optional[float] = Field(None, alias="closePrice", description="Alternative close price")
    margin_usd: float = Field(50.0, alias="marginUsd", description="Margin allocated in USD")
    leverage: float = Field(10.0, description="Position leverage")
    size_usd: Optional[float] = Field(None, alias="sizeUsd", description="Total position nominal value in USD")
    position_size_coins: Optional[float] = Field(None, alias="positionSizeCoins", description="Position size in base asset")
    stop_loss: Optional[float] = Field(None, alias="stopLoss", description="Stop Loss price")
    take_profit: Optional[float] = Field(None, alias="takeProfit", description="Take Profit target price")
    tp1: Optional[float] = Field(None, description="Take Profit level 1")
    tp2: Optional[float] = Field(None, description="Take Profit level 2")
    tp3: Optional[float] = Field(None, description="Take Profit level 3")
    pnl: float = Field(0.0, description="Absolute PnL in USD")
    pnl_pct: float = Field(0.0, alias="pnlPct", description="Return on Investment percentage")
    realized_pnl_usd: Optional[float] = Field(None, alias="realizedPnlUsd", description="Realized PnL in USD")
    realized_pnl_pct: Optional[float] = Field(None, alias="realizedPnlPct", description="Realized ROI %")
    opened_at: Optional[int] = Field(None, alias="openedAt", description="Opening timestamp in milliseconds")
    closed_at: Optional[int] = Field(None, alias="closedAt", description="Closing timestamp in milliseconds")
    entry_time: Optional[str] = Field(None, alias="entryTime", description="Human-readable entry time")
    exit_time: Optional[str] = Field(None, alias="exitTime", description="Human-readable exit time")
    status: str = Field("CLOSED", description="Status e.g. CLOSED_TP, CLOSED_SL, CLOSED_MANUAL")
    close_reason: Optional[str] = Field(None, alias="closeReason", description="Trigger or reason for closing")
    strategy: Optional[str] = Field("KAMA Scalping", description="Associated strategy name or mode")
    notes: Optional[str] = Field(None, description="Additional context or notes")

    # Quant Telemetry 4-Tier Snapshot
    market_regime: Optional[str] = Field(None, alias="marketRegime", description="Market regime classification")
    market_score: Optional[float] = Field(None, alias="marketScore", description="Institutional market health score (0-100)")
    kaufman_er: Optional[float] = Field(None, alias="kaufmanEr", description="Perry Kaufman Efficiency Ratio (0.0 - 1.0)")
    market_breadth_pct: Optional[float] = Field(None, alias="marketBreadthPct", description="Market breadth percentage (0-100%)")
    taker_buy_pct: Optional[float] = Field(None, alias="takerBuyPct", description="Taker Buy volume ratio (0-100%)")
    rsi: Optional[float] = Field(None, description="RSI value at entry")
    z_score: Optional[float] = Field(None, alias="zScore", description="Z-Score / Mean Reversion half-life metric")
    atr_pct: Optional[float] = Field(None, alias="atrPct", description="ATR volatility percentage")
    barrier_hit: Optional[str] = Field(None, alias="barrierHit", description="Triple barrier hit: UPPER_TP, LOWER_SL, VERTICAL_TIME, MANUAL")
    hold_minutes: Optional[int] = Field(None, alias="holdMinutes", description="Holding duration in minutes")

    @model_validator(mode="before")
    @classmethod
    def _normalize_fields(cls, values: Any) -> Any:
        if not isinstance(values, dict):
            return values
        # If exit_price is 0 and close_price is provided, sync them
        if not values.get("exit_price") and not values.get("exitPrice") and (values.get("close_price") or values.get("closePrice")):
            values["exit_price"] = values.get("close_price") or values.get("closePrice")
        # Ensure realized_pnl_usd syncs with pnl
        if values.get("realized_pnl_usd") is None and values.get("realizedPnlUsd") is None and values.get("pnl") is not None:
            values["realized_pnl_usd"] = values.get("pnl")
        if values.get("realized_pnl_pct") is None and values.get("realizedPnlPct") is None and values.get("pnl_pct") is not None:
            values["realized_pnl_pct"] = values.get("pnl_pct")
        # Normalize side and direction compatibility
        raw_side = values.get("side")
        raw_dir = values.get("direction")
        if raw_side in ("LONG", "SHORT") and not raw_dir:
            values["direction"] = raw_side
            values["side"] = "BUY" if raw_side == "LONG" else "SELL"
        elif raw_side in ("LONG", "SHORT") and raw_dir:
            values["side"] = "BUY" if raw_dir == "LONG" else "SELL"
        elif not raw_side and raw_dir in ("LONG", "SHORT"):
            values["side"] = "BUY" if raw_dir == "LONG" else "SELL"
        return values


class TradeFilterParams(BaseModel):
    """Filter parameters for querying closed trades."""

    start_time: Optional[str] = Field(None, description="Start date/time in ISO 8601 or YYYY-MM-DD")
    end_time: Optional[str] = Field(None, description="End date/time in ISO 8601 or YYYY-MM-DD")
    symbol: Optional[str] = Field(None, description="Filter by token symbol e.g. BTCUSDT, ETHUSDT")
    strategy: Optional[str] = Field(None, description="Filter by strategy name or ID")
    outcome: Optional[Literal["ALL", "WIN", "LOSS"]] = Field("ALL", description="Filter by win or loss")
    trade_ids: Optional[List[str]] = Field(None, description="Explicit list of trade IDs to retrieve")
    limit: int = Field(100, ge=1, le=1000, description="Max trades to return")


class TradeSnapshot(BaseModel):
    """Immutable snapshot of trades at the time of analysis."""

    run_id: str
    created_at: str
    strategy_id: str = "STRAT-001"
    strategy_name: str = "KAMA Adaptive Moving Average Trend Pullback"
    strategy_version: str = "1.0.0"
    knowledge_version: str = "2026.09"
    trades_count: int
    trades: List[ClosedTradeTelemetry]


class QuantitativeProof(BaseModel):
    """Proof for a diagnostic claim comparing observed metric to expected threshold."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    metric_name: str = Field(..., description="Name of the metric e.g. Kaufman ER, RSI, Market Score")
    observed_value: Union[str, float, int] = Field(..., description="Observed value in the trade")
    expected_threshold: Union[str, float, int] = Field(..., description="Expected rulebook threshold")
    deviation_pct: Optional[Union[float, str]] = Field(None, description="Deviation percentage from threshold")
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] = Field("MEDIUM", description="Impact severity")
    confidence: float = Field(0.85, ge=0.0, le=1.0, description="Confidence score between 0.0 and 1.0")

    @model_validator(mode="before")
    @classmethod
    def normalize_proof(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "severity" in data and isinstance(data["severity"], str):
                sev = data["severity"].strip().upper()
                data["severity"] = sev if sev in ("LOW", "MEDIUM", "HIGH", "CRITICAL") else "MEDIUM"
            if "confidence" not in data or data["confidence"] is None:
                data["confidence"] = 0.85
            elif isinstance(data["confidence"], (int, float)):
                data["confidence"] = max(0.0, min(1.0, float(data["confidence"])))
            elif isinstance(data["confidence"], str):
                try:
                    data["confidence"] = max(0.0, min(1.0, float(data["confidence"])))
                except Exception:
                    data["confidence"] = 0.85
        return data


class LossAttributionItem(BaseModel):
    """Detailed post-mortem breakdown of an individual losing trade."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    trade_id: str
    symbol: str
    pnl: float = 0.0
    root_cause_category: str = Field("MOMENTUM_EXHAUSTION", description="Exact root cause classification")
    explanation: str = Field(..., description="Clear explanation of why this trade failed")
    proof: List[QuantitativeProof] = Field(default_factory=list, description="Quantitative proof backing this conclusion")

    @model_validator(mode="before")
    @classmethod
    def normalize_loss_item(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if "pnl" in data and not isinstance(data["pnl"], (int, float)):
                try:
                    data["pnl"] = float(data["pnl"])
                except Exception:
                    data["pnl"] = 0.0
            cat = str(data.get("root_cause_category", "MOMENTUM_EXHAUSTION")).strip().upper()
            valid_cats = {
                "MOMENTUM_EXHAUSTION", "ENTRY_TIMING", "VOLATILITY_SPIKE",
                "TREND_FILTER_MISMATCH", "SL_PLACEMENT", "RR_IMBALANCE",
                "EXIT_PREMATURE", "INDICATOR_CONFLICT", "REGIME_INCOMPATIBLE",
                "RULE_VIOLATION"
            }
            data["root_cause_category"] = cat if cat in valid_cats else "MOMENTUM_EXHAUSTION"
        return data


class DetectedPattern(BaseModel):
    """Systemic repeating pattern observed across multiple trades."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    pattern_name: str = Field(..., description="Concise label e.g. Low ER Long Traps")
    affected_trades_count: int = Field(1, description="Number of trades manifesting this pattern")
    affected_symbols: List[str] = Field(default_factory=list, description="Symbols affected")
    description: str = Field(..., description="Detailed description of the recurring failure mechanism")
    quantitative_correlation: str = Field("Observed recurring correlation", description="Metric correlation e.g. 85% loss rate when ER < 0.35")


class StrategyIssue(BaseModel):
    """Separation between single trade noise and systemic strategy vulnerability."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    issue_id: str = Field("ISS-001", description="Unique issue identifier e.g. ISS-001")
    issue_type: Literal["SYSTEMIC", "SINGLE_TRADE_NOISE"] = Field("SINGLE_TRADE_NOISE", description="Systemic vs single trade noise")
    title: str = Field(..., description="Issue title")
    description: str = Field(..., description="In-depth analysis")
    evidence: str = Field(..., description="Supporting statistical evidence")
    priority: Literal["HIGH", "MEDIUM", "LOW"] = Field("MEDIUM", description="Remediation priority")

    @model_validator(mode="before")
    @classmethod
    def normalize_issue(cls, data: Any) -> Any:
        if isinstance(data, dict):
            itype = str(data.get("issue_type", "SINGLE_TRADE_NOISE")).strip().upper()
            data["issue_type"] = "SYSTEMIC" if "SYSTEM" in itype else "SINGLE_TRADE_NOISE"
            prio = str(data.get("priority", "MEDIUM")).strip().upper()
            data["priority"] = prio if prio in ("HIGH", "MEDIUM", "LOW") else "MEDIUM"
        return data


class ParameterAdjustment(BaseModel):
    """Specific, non-generic parameter change recommendation."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    param_name: str = Field(..., alias="parameter_name", description="Exact parameter name e.g. kaufman_er_threshold")
    current_value: str = Field(..., description="Current value in configuration")
    recommended_value: str = Field(..., description="Recommended value")
    pct_change: str = Field("N/A", description="Percentage change e.g. +20.0%")
    rationale: str = Field(..., description="Quantitative justification based on analyzed trades")
    expected_impact: str = Field("Cải thiện tỷ lệ lợi nhuận / rủi ro", description="Estimated improvement in win rate or drawdown")
    potential_risks: str = Field("Cần kiểm nghiệm trước khi triển khai thực tế", description="Adverse side effects e.g. reduced trade frequency")
    priority: Literal["HIGH", "MEDIUM", "LOW"] = Field("MEDIUM")

    @model_validator(mode="before")
    @classmethod
    def normalize_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Map parameter_name to param_name
            if "param_name" not in data and "parameter_name" in data:
                data["param_name"] = str(data["parameter_name"])
            elif "param_name" not in data:
                data["param_name"] = "parameter_setting"

            # Stringify current_value and recommended_value
            if "current_value" in data and not isinstance(data["current_value"], str):
                data["current_value"] = str(data["current_value"])
            elif "current_value" not in data:
                data["current_value"] = "Default"

            if "recommended_value" in data and not isinstance(data["recommended_value"], str):
                data["recommended_value"] = str(data["recommended_value"])
            elif "recommended_value" not in data:
                data["recommended_value"] = "Optimized"

            if "pct_change" not in data or data["pct_change"] is None or not str(data["pct_change"]).strip():
                data["pct_change"] = "N/A"
            else:
                data["pct_change"] = str(data["pct_change"])

            if "potential_risks" not in data or not data["potential_risks"]:
                data["potential_risks"] = "Cần kiểm nghiệm dữ liệu quá khứ trước khi kích hoạt."
            if "expected_impact" not in data or not data["expected_impact"]:
                data["expected_impact"] = "Tối ưu hóa drawdown và nâng cao tỷ lệ sinh lời."

            prio = str(data.get("priority", "MEDIUM")).strip().upper()
            data["priority"] = prio if prio in ("HIGH", "MEDIUM", "LOW") else "MEDIUM"
        return data


class SampleStatistics(BaseModel):
    """Aggregate statistics for the analyzed sample."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    sample_size: int = 0
    win_count: int = 0
    loss_count: int = 0
    win_rate_pct: float = 0.0
    avg_pnl_usd: float = 0.0
    avg_roi_pct: float = 0.0
    profit_factor: Optional[float] = None
    max_drawdown_usd: Optional[float] = None
    rule_violation_rate_pct: Optional[float] = None


class StructuredAttributionOutput(BaseModel):
    """Mandatory strict JSON schema returned by LLM and validated by backend."""

    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    summary: str = Field(..., alias="executive_summary", description="Executive level attribution summary")
    statistics: SampleStatistics = Field(default_factory=SampleStatistics, description="Sample metrics")
    loss_breakdown: List[LossAttributionItem] = Field(default_factory=list, description="Breakdown of losing trades")
    detected_patterns: List[DetectedPattern] = Field(default_factory=list, description="Recurring patterns")
    strategy_issues: List[StrategyIssue] = Field(default_factory=list, description="Systemic vs isolated issues")
    parameter_recommendations: List[ParameterAdjustment] = Field(default_factory=list, description="Concrete adjustments")
    risk_warnings: List[str] = Field(default_factory=list, description="Critical risk warnings")
    confidence_score: float = Field(0.88, ge=0.0, le=1.0, description="Attribution confidence")

    @model_validator(mode="before")
    @classmethod
    def normalize_root(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Normalize summary / executive_summary
            if "summary" not in data or not data["summary"]:
                if "executive_summary" in data and data["executive_summary"]:
                    es = data["executive_summary"]
                    if isinstance(es, dict):
                        data["summary"] = es.get("summary") or es.get("description") or str(es)
                    else:
                        data["summary"] = str(es)
                else:
                    data["summary"] = "Hoàn tất thẩm định định lượng hậu kiểm giao dịch đóng."

            # Normalize confidence_score
            if "confidence_score" not in data or data["confidence_score"] is None:
                data["confidence_score"] = 0.88
            elif isinstance(data["confidence_score"], (int, float)):
                data["confidence_score"] = max(0.0, min(1.0, float(data["confidence_score"])))
            elif isinstance(data["confidence_score"], str):
                try:
                    data["confidence_score"] = max(0.0, min(1.0, float(data["confidence_score"])))
                except Exception:
                    data["confidence_score"] = 0.88

            # Normalize risk_warnings
            if "risk_warnings" in data:
                if isinstance(data["risk_warnings"], str):
                    data["risk_warnings"] = [data["risk_warnings"]]
                elif not isinstance(data["risk_warnings"], list):
                    data["risk_warnings"] = [str(data["risk_warnings"])]
        return data


class RunHistoryRecord(BaseModel):
    """Persistent ledger record of an analysis run."""

    run_id: str
    status: Literal["QUEUED", "PROCESSING", "SUCCESS", "FAILED"]
    started_at: str
    completed_at: Optional[str] = None
    strategy_id: str
    strategy_version: str
    knowledge_version: str
    model_name: str
    provider: str
    trade_count: int
    trade_ids: List[str] = Field(default_factory=list)
    report_file_name: Optional[str] = None
    report_file_path: Optional[str] = None
    token_usage: Optional[Dict[str, int]] = None
    error: Optional[str] = None
    executive_summary: Optional[str] = None
