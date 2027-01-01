"""Markdown Issue Report Generator for Strategy Lab Attribution Engine."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from src.strategy_lab.models import (
    RunHistoryRecord,
    StructuredAttributionOutput,
    TradeSnapshot,
)
from src.strategy_lab.persistence import get_reports_dir


def generate_issue_filename(run_id: str, timestamp: Optional[datetime] = None) -> str:
    """Generate a unique issue report filename according to section 7.2.

    Format: issue_YYYYMMDD_HHMMSS_<short_run_id>.md
    """
    ts = timestamp or datetime.now(timezone.utc)
    ts_str = ts.strftime("%Y%m%d_%H%M%S")
    short_id = run_id.replace("RUN-", "")[:8]
    return f"issue_{ts_str}_{short_id}.md"


def render_markdown_report(
    output: StructuredAttributionOutput,
    snapshot: TradeSnapshot,
    run_record: RunHistoryRecord,
    language: str = "en",
) -> str:
    """Render a comprehensive, professional quantitative attribution report in Markdown in English or Vietnamese."""
    is_vi = language.lower().startswith("vi")
    stats = output.statistics
    created_at = run_record.started_at
    trade_ids_str = ", ".join(snapshot.trades[i].id for i in range(min(5, len(snapshot.trades))))
    if len(snapshot.trades) > 5:
        trade_ids_str += f" and {len(snapshot.trades) - 5} more..." if not is_vi else f" và thêm {len(snapshot.trades) - 5} lệnh..."

    if is_vi:
        title_block = [
            f"# [STRATEGY LAB ATTRIBUTION REPORT] — {snapshot.strategy_name}",
            "",
            "> **Báo cáo Phân tích Hậu kiểm Giao dịch & Đề xuất Tối ưu Tham số Định lượng**",
            "",
            "## 1. Thông Tin Nhận Diện & Siêu Dữ Liệu (Metadata)",
            "",
            f"- **Mã Lượt Phân Tích (Run ID):** `{run_record.run_id}`",
            f"- **Thời Gian Tạo:** `{created_at}`",
            f"- **Chiến Lược:** `{snapshot.strategy_name}` (ID: `{snapshot.strategy_id}`, Phiên bản: `{snapshot.strategy_version}`)",
            f"- **Phiên Bản Kho Tri Thức:** `{snapshot.knowledge_version}`",
            f"- **Mô Hình AI Thẩm Định:** `{run_record.model_name}` (Provider: `{run_record.provider}`)",
            f"- **Tập Giao Dịch Thẩm Định:** `{snapshot.trades_count} lệnh` (`{trade_ids_str}`)",
            f"- **Độ Tin Cậy Mô Hình (Confidence Score):** `{round(output.confidence_score * 100, 1)}%`",
            "",
            "---",
            "",
            "## 2. Tóm Tắt Điều Hành (Executive Summary)",
            "",
            output.summary,
            "",
            "---",
            "",
            "## 3. Thống Kê Định Lượng Mẫu Giao Dịch (Quantitative Performance Matrix)",
            "",
            "| Chỉ Số Định Lượng | Giá Trị Quan Sát | Đánh Giá Tác Động |",
            "| :--- | :--- | :--- |",
            f"| **Tổng số lệnh phân tích** | `{stats.sample_size}` lệnh | Mẫu kiểm định |",
            f"| **Tỷ lệ Thắng / Thua (Win/Loss)** | `{stats.win_count}W / {stats.loss_count}L` | Tỷ lệ thắng: `{stats.win_rate_pct:.1f}%` |",
            f"| **Lợi nhuận ròng trung bình** | `{'+' if stats.avg_pnl_usd >= 0 else ''}${stats.avg_pnl_usd:.2f} USDT` | Trung bình trên mỗi lệnh |",
            f"| **Tỷ suất sinh lời trung bình (ROI)** | `{'+' if stats.avg_roi_pct >= 0 else ''}{stats.avg_roi_pct:.2f}%` | Hiệu suất trên vốn |",
            f"| **Hệ số Lợi Nhuận (Profit Factor)** | `{stats.profit_factor if stats.profit_factor is not None else 'N/A'}` | Tỷ lệ Tổng Lãi / Tổng Lỗ |",
            f"| **Mức Sụt Giảm Tối Đa (Max Drawdown)** | `${stats.max_drawdown_usd:.2f}` USDT | Biên độ rủi ro vốn |" if stats.max_drawdown_usd is not None else "| **Mức Sụt Giảm Tối Đa (Max Drawdown)** | `N/A` | |",
            f"| **Tần suất Vi Phạm Quy Tắc (Violation Rate)** | `{stats.rule_violation_rate_pct:.1f}%` | Tỷ lệ vào lệnh không chuẩn |" if stats.rule_violation_rate_pct is not None else "| **Tần suất Vi Phạm Quy Tắc** | `0.0%` | Tuân thủ tốt |",
            "",
            "---",
            "",
            "## 4. Phân Tích Nguyên Nhân Gốc Rễ Lệnh Thua (Root Cause Loss Attribution)",
            "",
        ]
    else:
        title_block = [
            f"# [STRATEGY LAB ATTRIBUTION REPORT] — {snapshot.strategy_name}",
            "",
            "> **Post-Mortem Trade Attribution & Quantitative Parameter Optimization Advisory**",
            "",
            "## 1. Identification & Metadata",
            "",
            f"- **Analysis Run ID:** `{run_record.run_id}`",
            f"- **Created At:** `{created_at}`",
            f"- **Strategy:** `{snapshot.strategy_name}` (ID: `{snapshot.strategy_id}`, Version: `{snapshot.strategy_version}`)",
            f"- **Knowledge Base Version:** `{snapshot.knowledge_version}`",
            f"- **Auditing AI Model:** `{run_record.model_name}` (Provider: `{run_record.provider}`)",
            f"- **Sample Trades Evaluated:** `{snapshot.trades_count} trades` (`{trade_ids_str}`)",
            f"- **Model Confidence Score:** `{round(output.confidence_score * 100, 1)}%`",
            "",
            "---",
            "",
            "## 2. Executive Summary",
            "",
            output.summary,
            "",
            "---",
            "",
            "## 3. Quantitative Performance Matrix",
            "",
            "| Quantitative Metric | Observed Value | Impact Assessment |",
            "| :--- | :--- | :--- |",
            f"| **Total Sample Size** | `{stats.sample_size}` trades | Evaluated sample |",
            f"| **Win / Loss Ratio** | `{stats.win_count}W / {stats.loss_count}L` | Win Rate: `{stats.win_rate_pct:.1f}%` |",
            f"| **Average Realized PnL** | `{'+' if stats.avg_pnl_usd >= 0 else ''}${stats.avg_pnl_usd:.2f} USDT` | Average per trade |",
            f"| **Average Return on Investment (ROI)** | `{'+' if stats.avg_roi_pct >= 0 else ''}{stats.avg_roi_pct:.2f}%` | Capital efficiency |",
            f"| **Profit Factor** | `{stats.profit_factor if stats.profit_factor is not None else 'N/A'}` | Gross Profit / Gross Loss |",
            f"| **Maximum Drawdown (Max DD)** | `${stats.max_drawdown_usd:.2f}` USDT | Peak-to-trough equity risk |" if stats.max_drawdown_usd is not None else "| **Maximum Drawdown (Max DD)** | `N/A` | |",
            f"| **Rule Violation Rate** | `{stats.rule_violation_rate_pct:.1f}%` | Suboptimal entry execution |" if stats.rule_violation_rate_pct is not None else "| **Rule Violation Rate** | `0.0%` | High discipline |",
            "",
            "---",
            "",
            "## 4. Root Cause Loss Attribution",
            "",
        ]

    lines: list[str] = list(title_block)

    if not output.loss_breakdown:
        lines.append("*Không ghi nhận lệnh thua nào trong tập dữ liệu được phân tích.*" if is_vi else "*No losing trades recorded in the evaluated dataset.*")
        lines.append("")
    else:
        for idx, item in enumerate(output.loss_breakdown, 1):
            if is_vi:
                lines.extend([
                    f"### 4.{idx}. Lệnh `{item.trade_id}` — Cặp `{item.symbol}` (Lỗ: `${item.pnl:.2f}`)",
                    f"- **Phân Loại Nguyên Nhân:** `{item.root_cause_category}`",
                    f"- **Giải Trình Chi Tiết:** {item.explanation}",
                    "",
                    "**Bằng chứng định lượng đối chiếu Rulebook:**",
                    "",
                    "| Chỉ Báo / Tham Số | Thực Tế Quan Sát | Ngưỡng Kỳ Vọng Rule | Độ Sai Lệch | Mức Độ | Tin Cậy |",
                    "| :--- | :--- | :--- | :--- | :--- | :--- |",
                ])
            else:
                lines.extend([
                    f"### 4.{idx}. Trade `{item.trade_id}` — Pair `{item.symbol}` (Loss: `${item.pnl:.2f}`)",
                    f"- **Root Cause Category:** `{item.root_cause_category}`",
                    f"- **Diagnostic Explanation:** {item.explanation}",
                    "",
                    "**Quantitative Rulebook Evidence:**",
                    "",
                    "| Indicator / Parameter | Observed Value | Expected Rule Threshold | Deviation | Severity | Confidence |",
                    "| :--- | :--- | :--- | :--- | :--- | :--- |",
                ])
            for proof in item.proof:
                if proof.deviation_pct is None:
                    dev_str = "N/A"
                elif isinstance(proof.deviation_pct, (int, float)):
                    dev_str = f"{proof.deviation_pct:+.1f}%"
                else:
                    raw_dev = str(proof.deviation_pct).strip()
                    try:
                        val = float(raw_dev.replace("%", "").strip())
                        dev_str = f"{val:+.1f}%"
                    except Exception:
                        dev_str = raw_dev
                lines.append(
                    f"| {proof.metric_name} | `{proof.observed_value}` | `{proof.expected_threshold}` | `{dev_str}` | **{proof.severity}** | `{int(proof.confidence*100)}%` |"
                )
            lines.append("")

    if is_vi:
        lines.extend([
            "---",
            "",
            "## 5. Mẫu Hình & Quy Luật Hệ Thống Phát Hiện Được (Systemic Repeating Patterns)",
            "",
        ])
    else:
        lines.extend([
            "---",
            "",
            "## 5. Systemic Repeating Patterns & Behavioral Anomalies",
            "",
        ])

    if not output.detected_patterns:
        lines.append("*Chưa đủ bằng chứng thống kê để khẳng định mẫu hình lặp lại quy mô lớn.*" if is_vi else "*Insufficient statistical evidence to confirm systemic recurring patterns.*")
        lines.append("")
    else:
        for p in output.detected_patterns:
            syms = ", ".join(p.affected_symbols) if p.affected_symbols else ("Đa token" if is_vi else "Multi-token")
            if is_vi:
                lines.extend([
                    f"### [Pattern] {p.pattern_name}",
                    f"- **Số lệnh bị ảnh hưởng:** `{p.affected_trades_count}` lệnh ({syms})",
                    f"- **Tương quan định lượng:** `{p.quantitative_correlation}`",
                    f"- **Mô tả cơ chế:** {p.description}",
                    "",
                ])
            else:
                lines.extend([
                    f"### [Pattern] {p.pattern_name}",
                    f"- **Affected Trades Count:** `{p.affected_trades_count}` trades ({syms})",
                    f"- **Quantitative Correlation:** `{p.quantitative_correlation}`",
                    f"- **Mechanism Description:** {p.description}",
                    "",
                ])

    if is_vi:
        lines.extend([
            "---",
            "",
            "## 6. Phân Biệt Lỗi Cá Biệt vs Lỗi Cấp Chiến Lược (Systemic Issues vs Noise)",
            "",
        ])
    else:
        lines.extend([
            "---",
            "",
            "## 6. Systemic Structural Issues vs. Single-Trade Noise",
            "",
        ])

    if not output.strategy_issues:
        lines.append("*Hệ thống không phát hiện lỗ hổng cấu trúc cấp chiến lược.*" if is_vi else "*No structural systemic strategy vulnerabilities detected in the sample.*")
        lines.append("")
    else:
        for issue in output.strategy_issues:
            if is_vi:
                lines.extend([
                    f"### [{issue.priority}] {issue.issue_id}: {issue.title} (`{issue.issue_type}`)",
                    f"- **Chi tiết:** {issue.description}",
                    f"- **Bằng chứng kiểm chứng:** {issue.evidence}",
                    "",
                ])
            else:
                lines.extend([
                    f"### [{issue.priority}] {issue.issue_id}: {issue.title} (`{issue.issue_type}`)",
                    f"- **Details:** {issue.description}",
                    f"- **Empirical Evidence:** {issue.evidence}",
                    "",
                ])

    if is_vi:
        lines.extend([
            "---",
            "",
            "## 7. Khuyến Nghị Tối Ưu Hóa Tham Số (Parameter Optimization Recommendations)",
            "",
            "> [!IMPORTANT]",
            "> **Nguyên Tắc An Toàn (Advisory Only):**",
            "> Toàn bộ các đề xuất dưới đây là khuyến nghị định lượng để người dùng phê duyệt, hệ thống **tuyệt đối không tự ý thay đổi tham số hoặc tự động can thiệp vào lệnh đang chạy**.",
            "",
            "| Tham Số | Giá Trị Hiện Tại | Giá Trị Khuyến Nghị | % Thay Đổi | Mức Ưu Tiên | Lý Do & Tác Động Kỳ Vọng |",
            "| :--- | :--- | :--- | :--- | :--- | :--- |",
        ])
    else:
        lines.extend([
            "---",
            "",
            "## 7. Actionable Parameter Optimization Recommendations",
            "",
            "> [!IMPORTANT]",
            "> **Advisory Safety Principle (Human-in-the-Loop):**",
            "> All recommendations below are purely analytical proposals for human review. The system **never modifies bot configurations or enters trades automatically without explicit approval**.",
            "",
            "| Parameter | Current Value | Recommended Value | % Delta | Priority | Rationale & Expected Impact |",
            "| :--- | :--- | :--- | :--- | :--- | :--- |",
        ])

    if not output.parameter_recommendations:
        lines.append("| Không có đề xuất thay đổi | — | — | — | — | Chiến lược đang vận hành ổn định trong biên độ kỳ vọng. |" if is_vi else "| No adjustments proposed | — | — | — | — | Strategy is operating stably within expected tolerances. |")
    else:
        for param in output.parameter_recommendations:
            lines.append(
                f"| `{param.param_name}` | `{param.current_value}` | `{param.recommended_value}` | `{param.pct_change}` | **{param.priority}** | {param.rationale}. *{'Kỳ vọng:' if is_vi else 'Expected:'}* {param.expected_impact} |"
            )

    if is_vi:
        lines.extend([
            "",
            "---",
            "",
            "## 8. Cảnh Báo Rủi Ro & Tác Dụng Phụ Tiềm Ẩn (Risks & Trade-Offs)",
            "",
        ])
    else:
        lines.extend([
            "",
            "---",
            "",
            "## 8. Risk Warnings & Potential Trade-Offs",
            "",
        ])

    if not output.risk_warnings:
        lines.append("- Duy trì kỷ luật quản lý rủi ro Triple Barrier và quy mô vị thế theo quy tắc bảo toàn vốn." if is_vi else "- Maintain strict Triple Barrier risk discipline and capital preservation sizing rules.")
    else:
        for w in output.risk_warnings:
            lines.append(f"- ⚠️ **{'Cảnh báo:' if is_vi else 'Warning:'}** {w}")

    if is_vi:
        lines.extend([
            "",
            "---",
            "",
            "## 9. Kết Luận & Hành Động Tiếp Theo",
            "",
            f"Dựa trên phân tích {snapshot.trades_count} giao dịch, đề xuất người dùng xem xét các khuyến nghị có độ ưu tiên cao trước khi kích hoạt lại bot. Luôn backtest hoặc chạy shadow mode tối thiểu 50 lệnh sau khi điều chỉnh bất kỳ tham số nào.",
            "",
            "---",
            "",
            "## 10. Dữ Liệu Cấu Trúc Gốc Phục Vụ Đối Soát Kỹ Thuật (Raw Structured JSON Audit Block)",
            "",
            "```json",
            output.model_dump_json(indent=2),
            "```",
            "",
        ])
    else:
        lines.extend([
            "",
            "---",
            "",
            "## 9. Conclusion & Next Operational Steps",
            "",
            f"Based on the attribution audit of {snapshot.trades_count} trades, operators are advised to review high-priority parameter adjustments before redeployment. Always conduct backtesting or shadow mode execution across at least 50 trades following any parameter reconfiguration.",
            "",
            "---",
            "",
            "## 10. Raw Structured JSON Audit Block",
            "",
            "```json",
            output.model_dump_json(indent=2),
            "```",
            "",
        ])

    return "\n".join(lines)


def write_issue_report(
    output: StructuredAttributionOutput,
    snapshot: TradeSnapshot,
    run_record: RunHistoryRecord,
    language: str = "en",
) -> tuple[str, Path]:
    """Render and save the markdown report to disk."""
    filename = generate_issue_filename(run_record.run_id)
    report_dir = get_reports_dir()
    file_path = report_dir / filename

    content = render_markdown_report(output, snapshot, run_record, language=language)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(content)

    return filename, file_path
