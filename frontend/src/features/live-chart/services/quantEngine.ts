import { computeQuantSignals, type KlineBar } from "./binance";
import { useMarketRegimeStore } from "@/lib/marketRegimeStore";
import { getQuantParam } from "@/lib/strategyConfigStore";

function computeZScore(bars: KlineBar[], period = 20): number {
  if (!bars || bars.length < period) return 0;
  const slice = bars.slice(-period).map((b) => b.close);
  const mean = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
  const std = Math.sqrt(variance);
  if (std === 0) return 0;
  const lastClose = bars[bars.length - 1].close;
  return Number(((lastClose - mean) / std).toFixed(2));
}

export function evaluateMarketMultiStrategy(
  primaryBars: KlineBar[],
  htfBars: KlineBar[] = [],
  strategyMode: "scalping" | "trend_swing" = "scalping",
  minScoreThreshold: number = 65
) {
  const signal = computeQuantSignals(primaryBars, htfBars, minScoreThreshold);
  const curP = primaryBars.length > 0 ? primaryBars[primaryBars.length - 1].close : 100;
  const isScalping = strategyMode === "scalping";

  // Dynamic Quant Strategy Parameters from Store
  const kaufmanErMin = getQuantParam("kaufmanErMin");
  const choppyErMin = getQuantParam("choppyErMin");
  const zScoreLongMax = getQuantParam("zScoreLongMax");
  const zScoreShortMin = getQuantParam("zScoreShortMin");
  const rsiLongMin = getQuantParam("rsiLongMin");
  const rsiLongMax = getQuantParam("rsiLongMax");
  const rsiShortMin = getQuantParam("rsiShortMin");
  const rsiShortMax = getQuantParam("rsiShortMax");
  const minChoppyScore = getQuantParam("minChoppyScore");
  const macroShortLock = getQuantParam("macroShortLock");
  const antiKnifeScore = getQuantParam("antiKnifeScore");
  const extremeFearScore = getQuantParam("extremeFearScore");
  const atrWhiplashCap = getQuantParam("atrWhiplashCap");
  const dynamicSlFloorCfg = getQuantParam("dynamicSlFloor");
  const hardCircuit = getQuantParam("hardCircuit");
  const leverage = getQuantParam("defaultLeverage") || 10;

  const { regimeState } = useMarketRegimeStore.getState();
  const mult = regimeState?.tpMultiplier || 1.8;
  const zScore = computeZScore(primaryBars, 20);

  const atr = signal.atr || (curP * 0.012);

  // Dynamic ATR Volatility Assessment (% of price)
  const atrPct = Number(((atr / curP) * 100).toFixed(2));

  // The exchange-side SL must never sit wider (in ROI terms) than the Hard Circuit Breaker,
  // otherwise a dropped connection leaves the position protected only by this wider ATR-based
  // stop instead of the intended hardCircuit ROI cap.
  const maxSlPctOfPrice = Math.abs(hardCircuit) / leverage / 100;

  // Tự động thích ứng Stop Loss cho các coin biến động mạnh (ATR% >= dynamicSlFloor) để chống quét
  // râu nến, nhưng không bao giờ vượt quá mức giá tương ứng với Hard Circuit Breaker.
  const dynamicSlFloor = curP * Math.min(atrPct >= dynamicSlFloorCfg ? 0.015 : 0.009, maxSlPctOfPrice);
  const slDist = isScalping
    ? Math.min(Math.max(atr * 1.2, dynamicSlFloor), curP * maxSlPctOfPrice)
    : Math.min(Math.max(atr * 1.8, curP * 0.025), curP * maxSlPctOfPrice);

  const tpDist = isScalping
    ? Math.min(Math.max(atr * 1.8, curP * 0.014), curP * 0.022)
    : Math.min(Math.max(atr * (1.8 * mult), curP * (0.020 * mult)), curP * 0.065);

  const rawBuy = signal.recommendation.includes("BUY");
  const rawSell = signal.recommendation.includes("SELL");

  // =========================================================================
  // QUANTITATIVE GUARDRAILS & META-LABELING FILTERS (López de Prado & Kaufman)
  // =========================================================================
  let isBuy = rawBuy;
  let isSell = rawSell;
  const guardrailNotes: string[] = [];
  const currentScore = regimeState?.score || 50;

  // 1. Macro Directional Lock & Regime Filter (López de Prado - AFML Ch.3)
  if (currentScore >= macroShortLock) {
    // BULLISH / SUPER BULLISH: CẤM tuyệt đối mở SHORT cản tàu xu hướng tăng vĩ mô
    const isExtremeTopReversal = signal.rsi >= rsiShortMax && signal.er >= 0.50 && zScore >= 1.50;
    if (isSell && !isExtremeTopReversal) {
      isSell = false;
      guardrailNotes.push(`[BLOCKED_SHORT: Macro Bullish Trend Lock (${currentScore} pts >= ${macroShortLock} pts - Do Not Short Bull Market)]`);
    }
    if (isBuy && zScore > zScoreLongMax) {
      isBuy = false;
      guardrailNotes.push(`[BLOCKED_LONG: Bullish Mania Overextension (Z: ${zScore} > +${zScoreLongMax.toFixed(2)})]`);
    }
  } else if (currentScore < extremeFearScore) {
    // EXTREME FEAR: CẤM tuyệt đối Short đuổi giá ở vùng quá bán
    if (isSell && (zScore < zScoreShortMin || signal.rsi < rsiShortMin)) {
      isSell = false;
      guardrailNotes.push(`[BLOCKED_SHORT: Extreme Fear Dump Exhaustion (Z: ${zScore} < ${zScoreShortMin.toFixed(2)} or RSI: ${signal.rsi} < ${rsiShortMin})]`);
    }
    if (isBuy && (zScore > 0.30 || signal.rsi > 50)) {
      isBuy = false;
      guardrailNotes.push("[BLOCKED_LONG: Extreme Fear Falling Knife (RSI > 50 or Z > 0.30)]");
    }
  }

  // 2. Anti-Falling-Knife Guard in Choppy / Weak Markets
  // Cấm bắt dao rơi LONG khi giá đang cắm đầu rơi tự do (RSI < rsiLongMin hoặc Z < -0.50)
  if (currentScore < antiKnifeScore) {
    if (isBuy && (signal.rsi < rsiLongMin || zScore < -0.50 || signal.trend === "Downtrend")) {
      isBuy = false;
      guardrailNotes.push(`[BLOCKED_LONG: Falling Knife Guard (RSI: ${signal.rsi} < ${rsiLongMin} or Z: ${zScore} < -0.50 in Downtrend/Choppy)]`);
    }
  }

  // 3. Kaufman Efficiency Ratio (ER) Filter: Block Noise Triggers (Perry Kaufman Heuristic)
  // Directional execution requires authentic momentum
  const minErRequired = isScalping ? kaufmanErMin : Math.max(kaufmanErMin, 0.50);
  if (signal.er < minErRequired) {
    if (isBuy || isSell) {
      guardrailNotes.push(`[BLOCKED: Low Kaufman ER (${signal.er} < ${minErRequired.toFixed(2)} - Choppy Noise Trap)]`);
    }
    isBuy = false;
    isSell = false;
  }

  // 4. Choppy / Neutral Regime Adaptive Guardrail (Score < 55 pts)
  // In weak or choppy markets, demand higher ER and setup quality to prevent bull traps.
  if (currentScore < 55) {
    const choppyReq = Math.max(minScoreThreshold, minChoppyScore);
    if (signal.er < choppyErMin || signal.setupScore < choppyReq) {
      if (isBuy || isSell) {
        guardrailNotes.push(`[BLOCKED: Weak Market Choppy Guard (Score: ${currentScore} pts < 55 pts | ER: ${signal.er} < ${choppyErMin.toFixed(2)} or Setup: ${signal.setupScore} < ${choppyReq})]`);
      }
      isBuy = false;
      isSell = false;
    }
  }

  // 5. Extreme Volatility Whiplash Filter: Chặn các đồng coin giật bão giá (ATR% > atrWhiplashCap%)
  if (atrPct > atrWhiplashCap) {
    if (isBuy || isSell) guardrailNotes.push(`[BLOCKED: Extreme Volatility Whiplash (ATR%: ${atrPct}% > ${atrWhiplashCap}%)]`);
    isBuy = false;
    isSell = false;
  }

  // 6. Z-Score & RSI Pullback Entry Matrix: CẤM BÁN ĐÁY VÀ MUA ĐỈNH
  // LONG ENTRY GUARD: Cấm mở BUY nếu giá đang ở vùng Premium (Z > zScoreLongMax) hoặc RSI quá mua (> rsiLongMax)
  if (isBuy) {
    if (zScore > zScoreLongMax) {
      isBuy = false;
      guardrailNotes.push(`[BLOCKED_LONG: Z-Score (${zScore} > +${zScoreLongMax.toFixed(2)} - Premium Zone / Not a Pullback)]`);
    } else if (signal.rsi > rsiLongMax) {
      isBuy = false;
      guardrailNotes.push(`[BLOCKED_LONG: RSI (${signal.rsi} > ${rsiLongMax} - Overbought Exhaustion)]`);
    }
  }

  // SHORT ENTRY GUARD: Cấm mở SELL nếu giá đang ở vùng Discount (Z < zScoreShortMin) hoặc RSI quá bán (< rsiShortMin)
  if (isSell) {
    if (zScore < zScoreShortMin) {
      isSell = false;
      guardrailNotes.push(`[BLOCKED_SHORT: Z-Score (${zScore} < ${zScoreShortMin.toFixed(2)} - Discount Zone / High Bounce Risk)]`);
    } else if (signal.rsi < rsiShortMin) {
      isSell = false;
      guardrailNotes.push(`[BLOCKED_SHORT: RSI (${signal.rsi} < ${rsiShortMin} - Oversold / Chasing Dump)]`);
    }
  }

  const quantSnapshot = {
    marketScore: regimeState?.score || 50,
    marketRegime: regimeState?.regime || "CHOPPY",
    kaufmanEr: signal.er,
    marketBreadthPct: regimeState?.marketBreadthPct || 50,
    takerBuyPct: regimeState?.takerBuyPct || 50,
    rsi: signal.rsi,
    zScore: zScore,
    atrPct: Number(((atr / curP) * 100).toFixed(2)),
  };

  const baseReason = `RSI: ${signal.rsi} | ER: ${signal.er} | Z-Score: ${zScore} | Regime: ${regimeState?.label || "Choppy"}`;
  const finalReason = guardrailNotes.length > 0 ? `${baseReason} ${guardrailNotes.join(" ")}` : baseReason;

  return {
    strategyId: isScalping ? "STRAT-004" : "STRAT-001",
    strategyName: isScalping ? "Bollinger Mean Reversion & Scalping" : "KAMA Adaptive Trend Swing",
    signal: isBuy ? "BUY" : isSell ? "SELL" : "HOLD",
    score: isBuy || isSell ? signal.setupScore : Math.min(signal.setupScore, 50),
    setupScore: signal.setupScore,
    reason: finalReason,
    entryPrice: curP,
    stopLoss: isBuy ? curP - slDist : isSell ? curP + slDist : curP - slDist,
    tp1: isBuy ? curP + tpDist : isSell ? curP - tpDist : curP + tpDist,
    tp2: isBuy ? curP + tpDist * 1.4 : isSell ? curP - tpDist * 1.4 : curP + tpDist * 1.4,
    tp3: isBuy ? curP + tpDist * 1.8 : isSell ? curP - tpDist * 1.8 : curP + tpDist * 1.8,
    regime: signal.trend === "Uptrend" ? "Uptrend" : signal.trend === "Downtrend" ? "Downtrend" : "Sideways Accumulation",
    efficiencyRatio: signal.er,
    quality: (isBuy || isSell) && signal.setupScore >= 75 ? "STRONG" : (isBuy || isSell) && signal.setupScore >= 50 ? "WATCH" : "IGNORE",
    quantSnapshot,
  };
}
