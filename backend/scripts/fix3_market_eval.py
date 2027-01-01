"""Run the 10 Market Search evaluation questions against the real pipeline.

Usage (from the repository root):
    .venv\\Scripts\\python.exe -X utf8 backend\\scripts\\fix3_market_eval.py [output_dir]

Writes qNN.json (full response), qNN.md (rendered markdown) and summary.md with the acceptance
thresholds. Thresholds are reported, never adjusted.
"""

from __future__ import annotations

import asyncio
import json
import statistics
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(BACKEND / ".env")

from src.services.market_ai_service import MarketAISynthesisService  # noqa: E402

QUESTIONS = [
    ("Phân tích BTC hiện tại, có nên mở long không?", "dual", "vi"),
    ("NEAR có điểm vào tốt chưa?", "dual", "vi"),
    ("ETH khung 4h đang thế nào?", "quant_only", "vi"),
    ("SOL funding và open interest nói gì?", "quant_only", "vi"),
    ("Tổng quan thị trường crypto hôm nay", "market_only", "vi"),
    ("Tuần này có sự kiện vĩ mô nào nguy hiểm cho crypto?", "market_only", "vi"),
    ("Phân tích chuyên sâu", "quant_only", "vi"),
    ("Analyze DOGE short-term setup", "dual", "en"),
    ("Có token nào đang bị short squeeze không?", "market_only", "vi"),
    ("XRP có nên chốt lời không?", "dual", "vi"),
]
TOKEN_QUESTIONS = {1, 2, 3, 4, 8, 10}
MIN_FACTS_TOKEN = 40
MIN_SECTIONS_TOKEN = 4
MAX_REMOVED_SHARE = 0.15
MAX_MEDIAN_LATENCY_MS = 30_000


def _row(i: int, query: str, mode: str, res: dict) -> dict:
    if res.get("status") == "needs_symbol":
        return {"i": i, "query": query, "mode": mode, "status": "needs_symbol", "ok": i == 7}
    q = res["quality"]
    bullets = q["bullet_count"]
    removed = len(q["removed_bullets"])
    sections = len(res["report"]["sections"])
    checks = [removed / bullets <= MAX_REMOVED_SHARE if bullets else False]
    if i in TOKEN_QUESTIONS:
        checks += [q["facts_count"] >= MIN_FACTS_TOKEN, sections >= MIN_SECTIONS_TOKEN]
    return {
        "i": i, "query": query, "mode": mode, "status": "ok", "engine": res["ai_engine"], "facts": q["facts_count"],
        "sections": sections, "bullets": bullets, "removed": removed, "verdict": res["verdict"],
        "confidence": res["confidence_score"], "latency_ms": q["latency_ms"]["total"], "ok": all(checks) and i != 7,
    }


async def main(out_dir: Path) -> int:
    out_dir.mkdir(parents=True, exist_ok=True)
    service = MarketAISynthesisService()
    rows = []
    for i, (query, mode, lang) in enumerate(QUESTIONS, 1):
        res = await service.analyze(query=query, mode=mode, lang=lang)
        (out_dir / f"q{i:02d}.json").write_text(json.dumps(res, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
        (out_dir / f"q{i:02d}.md").write_text(f"# Q{i:02d} ({mode}, {lang}): {query}\n\n{res.get('ai_analysis_markdown', '')}\n", encoding="utf-8")
        row = _row(i, query, mode, res)
        rows.append(row)
        print(json.dumps(row, ensure_ascii=False))

    latencies = [r["latency_ms"] for r in rows if r["status"] == "ok"]
    median = statistics.median(latencies) if latencies else 0
    lines = [
        "# P1-T08 evaluation summary", "",
        "| # | mode | engine | facts | sections | bullets | removed | verdict | confidence | latency ms | pass |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for r in rows:
        if r["status"] == "needs_symbol":
            lines.append(f"| {r['i']} | {r['mode']} | needs_symbol | - | - | - | - | - | - | - | {'yes' if r['ok'] else 'NO'} |")
        else:
            lines.append(f"| {r['i']} | {r['mode']} | {r['engine']} | {r['facts']} | {r['sections']} | {r['bullets']} | {r['removed']} | "
                         f"{r['verdict']} | {r['confidence']} | {r['latency_ms']} | {'yes' if r['ok'] else 'NO'} |")
    lines += ["", f"Median latency: {median:.0f} ms (threshold {MAX_MEDIAN_LATENCY_MS} ms) -> {'yes' if median <= MAX_MEDIAN_LATENCY_MS else 'NO'}",
              f"Questions passing: {sum(r['ok'] for r in rows)}/{len(rows)}"]
    (out_dir / "summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0 if all(r["ok"] for r in rows) and median <= MAX_MEDIAN_LATENCY_MS else 1


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else BACKEND.parent / "results" / "market_eval"
    sys.exit(asyncio.run(main(target)))
