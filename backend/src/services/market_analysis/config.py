"""Thresholds and weights for the deterministic market analysis engine (fact sheet, analogs, scoring).

Every number that shapes a verdict lives here so it can be reviewed and tuned in one place.
"""

from __future__ import annotations

from typing import Dict, Tuple

# Multi-timeframe technicals: (interval, klines to request). 4h and 1d fetch 1000 bars because the
# historical-analog statistics reuse them; indicators only look at the most recent INDICATOR_BARS.
TIMEFRAMES: Tuple[Tuple[str, int], ...] = (("15m", 200), ("1h", 200), ("4h", 1000), ("1d", 1000))
INDICATOR_BARS = 200
HTTP_TIMEOUT_SECONDS = 10.0

# Regime classification (per timeframe).
ADX_TREND_THRESHOLD = 25.0

# Swing pivots / levels.
PIVOT_LEFT = 2
PIVOT_RIGHT = 2
LEVEL_MIN_GAP_PCT = 0.25  # pivots closer than this to each other are treated as one level
LEVEL_MIN_DISTANCE_ATR = 0.5  # ignore pivots closer to price than this many ATR(4h)

# Historical analogs.
ANALOG_RSI_TOLERANCE = 8.0  # +-5 gave only 12 BTC 1d samples with the regime filter; +-8 gives 17
ANALOG_MIN_SAMPLES = 15
ANALOG_WARMUP_BARS = 60
ANALOG_HORIZONS_1D: Dict[str, int] = {"1d": 1, "3d": 3, "7d": 7}
ANALOG_HORIZONS_4H: Dict[str, int] = {"4h": 1, "24h": 6, "3d": 18}

# Verdict scoring: component weights (missing components are dropped and weights renormalised).
SCORE_WEIGHTS: Dict[str, float] = {
    "trend": 0.35,
    "momentum": 0.20,
    "derivatives": 0.20,
    "positioning": 0.10,
    "analog": 0.15,
}
VERDICT_THRESHOLD = 0.25
RSI_SCALE = 20.0              # (RSI - 50) / RSI_SCALE, clipped to [-1, 1]
FUNDING_SCALE_PCT = 0.02      # funding above its 7d mean by this much = fully crowded longs
OI_SCALE_PCT = 5.0            # 24h OI change that counts as a full-strength flow signal
POSITIONING_SCALE_PCT = 10.0  # top-trader long ratio distance from 50%
ANALOG_SCALE_PCT = 25.0       # pct_positive distance from 50%

# Confidence (0-100).
CONFIDENCE_BASE = 40.0
CONFIDENCE_SPAN = 45.0
CONFIDENCE_FULL_SCORE = 0.75
CONFIDENCE_MISSING_PENALTY = 3.0
CONFIDENCE_MISSING_PENALTY_CAP = 15.0
CONFIDENCE_EVENT_PENALTY = 10.0
EVENT_RISK_WINDOW_HOURS = 48.0
CONFIDENCE_MIN = 5.0
CONFIDENCE_MAX = 95.0

# Scenarios.
ENTRY_ZONE_ATR = 0.25
STOP_ATR = 1.0
TARGET_MERGE_ATR = 0.3
TARGET_MIN_ATR = 0.5  # a target closer than this to the entry offers no real reward
TARGET_FILL_ATR = (1.5, 2.5, 4.0)
