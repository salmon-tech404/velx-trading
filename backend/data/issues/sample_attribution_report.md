# [STRATEGY LAB ATTRIBUTION REPORT] — KAMA Adaptive Moving Average Trend Pullback

> **Báo cáo Phân tích Hậu kiểm Giao dịch & Đề xuất Tối ưu Tham số Định lượng**

## 1. Thông Tin Nhận Diện & Siêu Dữ Liệu (Metadata)

- **Mã Lượt Phân Tích (Run ID):** `RUN-20260907072921-F0C2F6`
- **Thời Gian Tạo:** `2026-09-07T07:29:21.506110+00:00`
- **Chiến Lược:** `KAMA Adaptive Moving Average Trend Pullback` (ID: `STRAT-001`, Phiên bản: `1.0.0`)
- **Phiên Bản Kho Tri Thức:** `2026.09`
- **Mô Hình AI Thẩm Định:** `deepseek-chat` (Provider: `openai`)
- **Tập Giao Dịch Thẩm Định:** `4 lệnh` (`TR-1788763910441-1000PEPEUSDT, TR-1788764208421-COTIUSDT, TR-1788763701852-ORCAUSDT, TR-1788763637581-TAOUSDT`)
- **Độ Tin Cậy Mô Hình (Confidence Score):** `92.0%`

---

## 2. Tóm Tắt Điều Hành (Executive Summary)

The sample of 4 closed trades all resulted in losses, with a 0% win rate and an average loss of -6.67 USD (-13.34% ROI). The primary loss driver is systemic: all entries occurred during CHOPPY market regimes with Kaufman ER values (0.27-0.43) well below the strategy's required threshold of >0.55, indicating a rule violation rate of 75% (3 out of 4 trades). This suggests the strategy's trend filter is either not being enforced or is ineffective in identifying trending conditions. Additionally, two trades were manually closed (MANUAL_CLOSE_ALL) due to adverse price movement, indicating potential issues with stop-loss placement or premature exits. The losses are not random noise but point to a structural vulnerability in the entry filter, as all trades violated the core momentum condition.

---

## 3. Thống Kê Định Lượng Mẫu Giao Dịch (Quantitative Performance Matrix)

| Chỉ Số Định Lượng | Giá Trị Quan Sát | Đánh Giá Tác Động |
| :--- | :--- | :--- |
| **Tổng số lệnh phân tích** | `4` lệnh | Mẫu kiểm định |
| **Tỷ lệ Thắng / Thua (Win/Loss)** | `0W / 4L` | Tỷ lệ thắng: `0.0%` |
| **Lợi nhuận ròng trung bình** | `$-6.67 USDT` | Trung bình trên mỗi lệnh |
| **Tỷ suất sinh lời trung bình (ROI)** | `-13.34%` | Hiệu suất trên vốn |
| **Hệ số Lợi Nhuận (Profit Factor)** | `0.0` | Tỷ lệ Tổng Lãi / Tổng Lỗ |
| **Mức Sụt Giảm Tối Đa (Max Drawdown)** | `$26.67` USDT | Biên độ rủi ro vốn |
| **Tần suất Vi Phạm Quy Tắc (Violation Rate)** | `75.0%` | Tỷ lệ vào lệnh không chuẩn |

---

## 4. Phân Tích Nguyên Nhân Gốc Rễ Lệnh Thua (Root Cause Loss Attribution)

### 4.1. Lệnh `TR-1788763910441-1000PEPEUSDT` — Cặp `1000PEPEUSDT` (Lỗ: `$-0.79`)
- **Phân Loại Nguyên Nhân:** `TREND_FILTER_MISMATCH`
- **Giải Trình Chi Tiết:** The trade was entered as a SHORT during a CHOPPY regime with an ER of 0.33, far below the required >0.55 threshold. This indicates the market lacked a strong directional trend, making the pullback entry invalid. The stop-loss was hit as price moved against the position, likely due to the absence of a clear downtrend.

**Bằng chứng định lượng đối chiếu Rulebook:**

| Chỉ Báo / Tham Số | Thực Tế Quan Sát | Ngưỡng Kỳ Vọng Rule | Độ Sai Lệch | Mức Độ | Tin Cậy |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Kaufman ER | `0.33` | `0.55` | `-40.0%` | **CRITICAL** | `95%` |
| Market Regime | `CHOPPY` | `TRENDING` | `N/A` | **CRITICAL** | `90%` |

### 4.2. Lệnh `TR-1788764208421-COTIUSDT` — Cặp `COTIUSDT` (Lỗ: `$-11.56`)
- **Phân Loại Nguyên Nhân:** `TREND_FILTER_MISMATCH`
- **Giải Trình Chi Tiết:** This SHORT trade was entered with an ER of 0.37, below the 0.55 threshold, and in a CHOPPY regime. The RSI of 64.0 and Z-Score of 1.11 suggest the price was not in a strong downtrend but rather in a range. The stop-loss was hit as price rallied, likely due to a false breakdown signal.

**Bằng chứng định lượng đối chiếu Rulebook:**

| Chỉ Báo / Tham Số | Thực Tế Quan Sát | Ngưỡng Kỳ Vọng Rule | Độ Sai Lệch | Mức Độ | Tin Cậy |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Kaufman ER | `0.37` | `0.55` | `-32.7%` | **CRITICAL** | `95%` |
| Market Regime | `CHOPPY` | `TRENDING` | `N/A` | **CRITICAL** | `90%` |

### 4.3. Lệnh `TR-1788763701852-ORCAUSDT` — Cặp `ORCAUSDT` (Lỗ: `$-13.34`)
- **Phân Loại Nguyên Nhân:** `TREND_FILTER_MISMATCH`
- **Giải Trình Chi Tiết:** This LONG trade was entered with an ER of 0.27, the lowest in the sample, and in a CHOPPY regime. The RSI of 66.0 and Z-Score of 1.42 indicate overbought conditions, but the lack of trend momentum led to a false breakout. The position was manually closed at a loss, likely due to adverse price movement.

**Bằng chứng định lượng đối chiếu Rulebook:**

| Chỉ Báo / Tham Số | Thực Tế Quan Sát | Ngưỡng Kỳ Vọng Rule | Độ Sai Lệch | Mức Độ | Tin Cậy |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Kaufman ER | `0.27` | `0.55` | `-50.9%` | **CRITICAL** | `95%` |
| Market Regime | `CHOPPY` | `TRENDING` | `N/A` | **CRITICAL** | `90%` |

### 4.4. Lệnh `TR-1788763637581-TAOUSDT` — Cặp `TAOUSDT` (Lỗ: `$-0.98`)
- **Phân Loại Nguyên Nhân:** `TREND_FILTER_MISMATCH`
- **Giải Trình Chi Tiết:** This SHORT trade had an ER of 0.43, still below the 0.55 threshold, and was in a CHOPPY regime. The RSI of 28.0 and Z-Score of -1.1 suggest oversold conditions, but the lack of trend momentum meant the pullback was not part of a sustained downtrend. The position was manually closed at a small loss.

**Bằng chứng định lượng đối chiếu Rulebook:**

| Chỉ Báo / Tham Số | Thực Tế Quan Sát | Ngưỡng Kỳ Vọng Rule | Độ Sai Lệch | Mức Độ | Tin Cậy |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Kaufman ER | `0.43` | `0.55` | `-21.8%` | **HIGH** | `90%` |
| Market Regime | `CHOPPY` | `TRENDING` | `N/A` | **CRITICAL** | `90%` |

---

## 5. Mẫu Hình & Quy Luật Hệ Thống Phát Hiện Được (Systemic Repeating Patterns)

### [Pattern] Choppy Sideway Long Traps
- **Số lệnh bị ảnh hưởng:** `4` lệnh (1000PEPEUSDT, COTIUSDT, ORCAUSDT, TAOUSDT)
- **Tương quan định lượng:** `100% loss rate when ER < 0.55 and regime is CHOPPY`
- **Mô tả cơ chế:** All trades were entered during CHOPPY market regimes with ER values below 0.55, leading to false pullback signals and subsequent losses.

---

## 6. Phân Biệt Lỗi Cá Biệt vs Lỗi Cấp Chiến Lược (Systemic Issues vs Noise)

### [MEDIUM] ISS-001: Kaufman ER filter threshold is not being enforced (`SYSTEMIC`)
- **Chi tiết:** All 4 trades were executed with ER values (0.27-0.43) below the required >0.55 threshold, indicating a rule violation or a flaw in the filter's implementation.
- **Bằng chứng kiểm chứng:** 4 out of 4 trades had ER < 0.55, with an average ER of 0.35, far below the threshold.

### [MEDIUM] ISS-002: Market regime detection is ineffective (`SYSTEMIC`)
- **Chi tiết:** The strategy entered trades in CHOPPY regimes, which contradicts the core hypothesis that requires a strong directional trend (ER > 0.55). This suggests the regime filter is not working or is being overridden.
- **Bằng chứng kiểm chứng:** All trades were flagged as CHOPPY, yet entries were still triggered.

---

## 7. Khuyến Nghị Tối Ưu Hóa Tham Số (Parameter Optimization Recommendations)

> [!IMPORTANT]
> **Nguyên Tắc An Toàn (Advisory Only):**
> Toàn bộ các đề xuất dưới đây là khuyến nghị định lượng để người dùng phê duyệt, hệ thống **tuyệt đối không tự ý thay đổi tham số hoặc tự động can thiệp vào lệnh đang chạy**.

| Tham Số | Giá Trị Hiện Tại | Giá Trị Khuyến Nghị | % Thay Đổi | Mức Ưu Tiên | Lý Do & Tác Động Kỳ Vọng |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `kaufman_er_min_threshold` | `0.55` | `0.65` | `+18.2%` | **HIGH** | Raising the ER threshold to 0.65 will ensure only strong trends are traded, eliminating entries in choppy conditions that caused all losses.. *Kỳ vọng:* Reduces trade frequency but improves win rate by avoiding false signals. |
| `market_regime_filter` | `TRENDING` | `STRONG_TRENDING` | `N/A` | **HIGH** | Add a stricter regime classification that requires ER > 0.65 and slope confirmation to prevent entries in CHOPPY conditions.. *Kỳ vọng:* Eliminates all trades in non-trending markets. |

---

## 8. Cảnh Báo Rủi Ro & Tác Dụng Phụ Tiềm Ẩn (Risks & Trade-Offs)

- ⚠️ **Cảnh báo:** Do not increase position sizing while validating revised parameters.
- ⚠️ **Cảnh báo:** Consider disabling the strategy until the ER filter is fixed to avoid further losses.

---

## 9. Kết Luận & Hành Động Tiếp Theo

Dựa trên phân tích 4 giao dịch, đề xuất người dùng xem xét các khuyến nghị có độ ưu tiên cao trước khi kích hoạt lại bot. Luôn backtest hoặc chạy shadow mode tối thiểu 50 lệnh sau khi điều chỉnh bất kỳ tham số nào.

---

## 10. Dữ Liệu Cấu Trúc Gốc Phục Vụ Đối Soát Kỹ Thuật (Raw Structured JSON Audit Block)

```json
{
  "summary": "The sample of 4 closed trades all resulted in losses, with a 0% win rate and an average loss of -6.67 USD (-13.34% ROI). The primary loss driver is systemic: all entries occurred during CHOPPY market regimes with Kaufman ER values (0.27-0.43) well below the strategy's required threshold of >0.55, indicating a rule violation rate of 75% (3 out of 4 trades). This suggests the strategy's trend filter is either not being enforced or is ineffective in identifying trending conditions. Additionally, two trades were manually closed (MANUAL_CLOSE_ALL) due to adverse price movement, indicating potential issues with stop-loss placement or premature exits. The losses are not random noise but point to a structural vulnerability in the entry filter, as all trades violated the core momentum condition.",
  "statistics": {
    "sample_size": 4,
    "win_count": 0,
    "loss_count": 4,
    "win_rate_pct": 0.0,
    "avg_pnl_usd": -6.67,
    "avg_roi_pct": -13.34,
    "profit_factor": 0.0,
    "max_drawdown_usd": 26.67,
    "rule_violation_rate_pct": 75.0
  },
  "loss_breakdown": [
    {
      "trade_id": "TR-1788763910441-1000PEPEUSDT",
      "symbol": "1000PEPEUSDT",
      "pnl": -0.79,
      "root_cause_category": "TREND_FILTER_MISMATCH",
      "explanation": "The trade was entered as a SHORT during a CHOPPY regime with an ER of 0.33, far below the required >0.55 threshold. This indicates the market lacked a strong directional trend, making the pullback entry invalid. The stop-loss was hit as price moved against the position, likely due to the absence of a clear downtrend.",
      "proof": [
        {
          "metric_name": "Kaufman ER",
          "observed_value": 0.33,
          "expected_threshold": 0.55,
          "deviation_pct": -40.0,
          "severity": "CRITICAL",
          "confidence": 0.95
        },
        {
          "metric_name": "Market Regime",
          "observed_value": "CHOPPY",
          "expected_threshold": "TRENDING",
          "deviation_pct": null,
          "severity": "CRITICAL",
          "confidence": 0.9
        }
      ]
    },
    {
      "trade_id": "TR-1788764208421-COTIUSDT",
      "symbol": "COTIUSDT",
      "pnl": -11.56,
      "root_cause_category": "TREND_FILTER_MISMATCH",
      "explanation": "This SHORT trade was entered with an ER of 0.37, below the 0.55 threshold, and in a CHOPPY regime. The RSI of 64.0 and Z-Score of 1.11 suggest the price was not in a strong downtrend but rather in a range. The stop-loss was hit as price rallied, likely due to a false breakdown signal.",
      "proof": [
        {
          "metric_name": "Kaufman ER",
          "observed_value": 0.37,
          "expected_threshold": 0.55,
          "deviation_pct": -32.7,
          "severity": "CRITICAL",
          "confidence": 0.95
        },
        {
          "metric_name": "Market Regime",
          "observed_value": "CHOPPY",
          "expected_threshold": "TRENDING",
          "deviation_pct": null,
          "severity": "CRITICAL",
          "confidence": 0.9
        }
      ]
    },
    {
      "trade_id": "TR-1788763701852-ORCAUSDT",
      "symbol": "ORCAUSDT",
      "pnl": -13.34,
      "root_cause_category": "TREND_FILTER_MISMATCH",
      "explanation": "This LONG trade was entered with an ER of 0.27, the lowest in the sample, and in a CHOPPY regime. The RSI of 66.0 and Z-Score of 1.42 indicate overbought conditions, but the lack of trend momentum led to a false breakout. The position was manually closed at a loss, likely due to adverse price movement.",
      "proof": [
        {
          "metric_name": "Kaufman ER",
          "observed_value": 0.27,
          "expected_threshold": 0.55,
          "deviation_pct": -50.9,
          "severity": "CRITICAL",
          "confidence": 0.95
        },
        {
          "metric_name": "Market Regime",
          "observed_value": "CHOPPY",
          "expected_threshold": "TRENDING",
          "deviation_pct": null,
          "severity": "CRITICAL",
          "confidence": 0.9
        }
      ]
    },
    {
      "trade_id": "TR-1788763637581-TAOUSDT",
      "symbol": "TAOUSDT",
      "pnl": -0.98,
      "root_cause_category": "TREND_FILTER_MISMATCH",
      "explanation": "This SHORT trade had an ER of 0.43, still below the 0.55 threshold, and was in a CHOPPY regime. The RSI of 28.0 and Z-Score of -1.1 suggest oversold conditions, but the lack of trend momentum meant the pullback was not part of a sustained downtrend. The position was manually closed at a small loss.",
      "proof": [
        {
          "metric_name": "Kaufman ER",
          "observed_value": 0.43,
          "expected_threshold": 0.55,
          "deviation_pct": -21.8,
          "severity": "HIGH",
          "confidence": 0.9
        },
        {
          "metric_name": "Market Regime",
          "observed_value": "CHOPPY",
          "expected_threshold": "TRENDING",
          "deviation_pct": null,
          "severity": "CRITICAL",
          "confidence": 0.9
        }
      ]
    }
  ],
  "detected_patterns": [
    {
      "pattern_name": "Choppy Sideway Long Traps",
      "affected_trades_count": 4,
      "affected_symbols": [
        "1000PEPEUSDT",
        "COTIUSDT",
        "ORCAUSDT",
        "TAOUSDT"
      ],
      "description": "All trades were entered during CHOPPY market regimes with ER values below 0.55, leading to false pullback signals and subsequent losses.",
      "quantitative_correlation": "100% loss rate when ER < 0.55 and regime is CHOPPY"
    }
  ],
  "strategy_issues": [
    {
      "issue_id": "ISS-001",
      "issue_type": "SYSTEMIC",
      "title": "Kaufman ER filter threshold is not being enforced",
      "description": "All 4 trades were executed with ER values (0.27-0.43) below the required >0.55 threshold, indicating a rule violation or a flaw in the filter's implementation.",
      "evidence": "4 out of 4 trades had ER < 0.55, with an average ER of 0.35, far below the threshold.",
      "priority": "MEDIUM"
    },
    {
      "issue_id": "ISS-002",
      "issue_type": "SYSTEMIC",
      "title": "Market regime detection is ineffective",
      "description": "The strategy entered trades in CHOPPY regimes, which contradicts the core hypothesis that requires a strong directional trend (ER > 0.55). This suggests the regime filter is not working or is being overridden.",
      "evidence": "All trades were flagged as CHOPPY, yet entries were still triggered.",
      "priority": "MEDIUM"
    }
  ],
  "parameter_recommendations": [
    {
      "param_name": "kaufman_er_min_threshold",
      "current_value": "0.55",
      "recommended_value": "0.65",
      "pct_change": "+18.2%",
      "rationale": "Raising the ER threshold to 0.65 will ensure only strong trends are traded, eliminating entries in choppy conditions that caused all losses.",
      "expected_impact": "Reduces trade frequency but improves win rate by avoiding false signals.",
      "potential_risks": "May miss some valid trends during moderate momentum phases.",
      "priority": "HIGH"
    },
    {
      "param_name": "market_regime_filter",
      "current_value": "TRENDING",
      "recommended_value": "STRONG_TRENDING",
      "pct_change": "N/A",
      "rationale": "Add a stricter regime classification that requires ER > 0.65 and slope confirmation to prevent entries in CHOPPY conditions.",
      "expected_impact": "Eliminates all trades in non-trending markets.",
      "potential_risks": "Further reduces trade opportunities.",
      "priority": "HIGH"
    }
  ],
  "risk_warnings": [
    "Do not increase position sizing while validating revised parameters.",
    "Consider disabling the strategy until the ER filter is fixed to avoid further losses."
  ],
  "confidence_score": 0.92
}
```
