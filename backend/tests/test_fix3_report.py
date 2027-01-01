"""P1-T05: LLM JSON report, numeric guard, deterministic fallback, markdown rendering."""

import asyncio
import json
from unittest.mock import AsyncMock, patch

import pytest

from src.services.market_analysis.numeric_guard import verify_bullet
from src.services.market_analysis.report_renderer import deterministic_report, filter_report, to_markdown
from src.services.market_analysis.report_schema import Report
from src.services.market_ai_service import MarketAISynthesisService

FACTS = {"F01": {"id": "F01", "value": 41.2}, "F02": {"id": "F02", "value": 0.0120}, "F03": {"id": "F03", "value": 82500.0}}


@pytest.mark.parametrize("text", [
    "RSI 4h đang ở 41.2",
    "funding 0.012%",
    "giá quanh $82,500",
    "giá quanh 82.5K",
    "giá 82.500 USD",
    "mục tiêu TP1 trên khung 4h",
    "EMA20 và RSI(14) khung 15m",
    "sau 7 ngày, 3 lần, năm 2026",
])
def test_guard_accepts_backed_numbers_and_labels(text):
    assert verify_bullet(text, FACTS, []) == []


@pytest.mark.parametrize("text,bad", [("giá có thể lên 95,000", "95,000"), ("tăng 15%", "15%"), ("OI 3M", "3M")])
def test_guard_flags_invented_numbers(text, bad):
    assert bad in verify_bullet(text, FACTS, [])


def test_guard_accepts_thresholds_from_fact_labels():
    facts = {"M01": {"id": "M01", "label": "Pairs up more than 5%", "value": 105}}
    assert verify_bullet("105 cặp tăng hơn 5%", facts, []) == []


def _sheet():
    facts = [
        {"id": "T01", "key": "tf.4h.regime", "label": "Regime 4h", "value": "trending_up", "source": "t", "as_of": "x"},
        {"id": "T02", "key": "tf.4h.rsi", "label": "RSI 4h", "value": 61.5, "source": "t", "as_of": "x"},
        {"id": "T03", "key": "tf.4h.adx", "label": "ADX 4h", "value": 30.1, "source": "t", "as_of": "x"},
        {"id": "T04", "key": "deriv.funding_now_pct", "label": "Funding", "value": 0.01, "source": "t", "as_of": "x"},
        {"id": "T05", "key": "deriv.funding_avg7d_pct", "label": "Funding 7d", "value": 0.005, "source": "t", "as_of": "x"},
    ]
    return {"token": {"generated_at": "2026-10-10T00:00:00Z", "facts": facts, "missing": []}}


VERDICT = {"verdict": "BULLISH", "score": 0.4, "confidence": 61.0, "components": [], "event_risk": None}


def test_filter_drops_bullet_with_invented_number():
    report = Report.model_validate({
        "tldr": "ok",
        "sections": [{"title": "Tech", "bullets": [
            {"text": "RSI 4h là 61.5", "fact_ids": ["T02"]},
            {"text": "giá sẽ lên 99.9", "fact_ids": ["T02"]},
        ]}],
    })
    facts_by_id = {f["id"]: f for f in _sheet()["token"]["facts"]}
    out = filter_report(report, facts_by_id, [])
    assert [b.text for b in out["report"].sections[0].bullets] == ["RSI 4h là 61.5"]
    assert out["removed_bullets"][0]["unverified_numbers"] == ["99.9"]


def test_deterministic_report_only_uses_fact_numbers():
    sheets = _sheet()
    report = deterministic_report(sheets, VERDICT, "vi", "NEARUSDT")
    facts_by_id = {f["id"]: f for f in sheets["token"]["facts"]}
    out = filter_report(report, facts_by_id, [VERDICT["confidence"]])
    assert out["removed_bullets"] == []
    md = to_markdown(out["report"], VERDICT, None, "vi")
    assert report.tldr in md and "####" in md


def test_llm_invalid_json_twice_falls_back_to_deterministic():
    service = MarketAISynthesisService()
    deepseek = AsyncMock(return_value="not json")
    with patch.object(service, "_deepseek_json", deepseek), \
         patch.object(service, "_gemini_json", AsyncMock(side_effect=RuntimeError("no key"))):
        report, engine = asyncio.run(service._call_llm_report("s", "u"))
    assert report is None and engine == "LOCAL_DETERMINISTIC_QUANT"
    assert deepseek.await_count == 2


def test_llm_valid_json_is_parsed():
    payload = {"tldr": "t", "sections": [{"title": "a", "bullets": [{"text": "RSI 61.5", "fact_ids": ["T02"]}]}]}
    service = MarketAISynthesisService()
    with patch.object(service, "_deepseek_json", AsyncMock(return_value=json.dumps(payload))):
        report, engine = asyncio.run(service._call_llm_report("s", "u"))
    assert engine == "DEEPSEEK" and report.sections[0].bullets[0].fact_ids == ["T02"]


def test_guard_checks_dates_and_times_against_cited_facts():
    event = {"E1": {"id": "E1", "value": "Inflation Rate YoY", "scheduled_at": "2026-10-14T12:30:00Z"}}
    assert verify_bullet("CPI lúc 12:30 UTC ngày 2026-10-14", event, []) == []
    bad = verify_bullet("CPI lúc 18:00 UTC ngày 2026-10-10", event, [])
    assert "2026-10-10" in bad and "18:00" in bad
    assert "2026-10-14" in verify_bullet("CPI ngày 2026-10-14", {}, [])
