import { isCryptoPerpetual } from "@/lib/cryptoSymbols";

export interface BinanceTicker {
  symbol: string;
  price: number;
  lastPrice: number;
  priceChangePercent: number;
  volume: number;
  quoteVolume: number;
  highPrice: number;
  lowPrice: number;
  baseAsset: string;
}

export interface KlineBar {
  time: number;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SignalMarker {
  type: "buy" | "sell" | "take_profit";
  time: number;
  price: number;
  score: number;
  stopLossPrice?: number;
  reason?: string;
}

export interface SetupScoreDetail {
  totalScore: number;
  quality: "STRONG" | "WATCH" | "IGNORE";
}

export interface QuantAnalysisResult {
  symbol: string;
  rsi: number;
  er: number;
  gkVol: number;
  atr: number;
  trend: "Uptrend" | "Downtrend" | "Chop";
  htfTrend: { trend: "bullish" | "bearish" | "neutral" };
  setupScore: number;
  currentSetupScore: SetupScoreDetail;
  currentSignal: "buy" | "sell" | "take_profit" | "neutral";
  signals: SignalMarker[];
  efficiencyRatio: number;
  exitTier: 0 | 1 | 2 | 3 | 4;
  bars: KlineBar[];
  kama: (number | null)[];
  trailingStop: (number | null)[];
  partialTpLevel: number | null;
  breakEvenLevel: number | null;
  currentStop?: number;
  recommendation: "STRONG_BUY" | "BUY" | "NEUTRAL" | "SELL" | "STRONG_SELL";
}

export async function fetchAllUsdtTickers(): Promise<BinanceTicker[]> {
  try {
    const res = await fetch("https://fapi.binance.com/fapi/v1/ticker/24hr");
    if (!res.ok) throw new Error("Failed to fetch tickers");
    const data = await res.json();
    return data
      .filter((t: any) => isCryptoPerpetual(t.symbol))
      .map((t: any) => ({
        symbol: t.symbol,
        baseAsset: t.symbol.replace("USDT", ""),
        price: parseFloat(t.lastPrice),
        lastPrice: parseFloat(t.lastPrice),
        priceChangePercent: parseFloat(t.priceChangePercent),
        volume: parseFloat(t.volume),
        quoteVolume: parseFloat(t.quoteVolume),
        highPrice: parseFloat(t.highPrice),
        lowPrice: parseFloat(t.lowPrice)
      }))
      .sort((a: BinanceTicker, b: BinanceTicker) => b.quoteVolume - a.quoteVolume);
  } catch (err) {
    console.warn("[binance] Fallback ticker fetch:", err);
    return [];
  }
}

export async function fetchKlines(symbol: string, interval: string = "15m", limit: number = 150, endTime?: number): Promise<KlineBar[]> {
  try {
    let url = `https://fapi.binance.com/fapi/v1/klines?symbol=${symbol.toUpperCase()}&interval=${interval}&limit=${limit}`;
    if (endTime) url += `&endTime=${endTime}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch klines for ${symbol}`);
    const raw = await res.json();
    return raw.map((k: any) => ({
      time: Math.floor(k[0] / 1000),
      timestamp: k[0],
      open: parseFloat(k[1]),
      high: parseFloat(k[2]),
      low: parseFloat(k[3]),
      close: parseFloat(k[4]),
      volume: parseFloat(k[5])
    }));
  } catch (err) {
    console.warn(`[binance] fetchKlines error for ${symbol}:`, err);
    return [];
  }
}

export async function fetchKlinesMultiTimeframe(symbol: string, primaryTf: string = "15m", htfTf: string = "4h", limit: number = 100) {
  const [primaryBars, htfBars] = await Promise.all([
    fetchKlines(symbol, primaryTf, limit),
    fetchKlines(symbol, htfTf, limit)
  ]);
  return {
    primaryBars,
    htfBars,
    m15: primaryBars,
    h4: htfBars
  };
}

export type WsConnectionStatus = "CONNECTING" | "CONNECTED" | "RECONNECTING" | "DISCONNECTED" | "ERROR";

export function subscribeKlineWebSocket(
  symbol: string,
  interval: string,
  onBar: (bar: KlineBar) => void,
  onStatusChange?: (status: WsConnectionStatus) => void
): () => void {
  const streamName = `${symbol.toLowerCase()}@kline_${interval}`;
  const url = `wss://fstream.binance.com/market/ws/${streamName}`;

  let ws: WebSocket | null = null;
  let isExplicitlyClosed = false;
  let retryCount = 0;
  const MAX_RETRIES = 5;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let healthyTimer: ReturnType<typeof setTimeout> | null = null;

  function connect() {
    if (isExplicitlyClosed) return;

    try {
      onStatusChange?.(retryCount === 0 ? "CONNECTING" : "RECONNECTING");
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (healthyTimer) clearTimeout(healthyTimer);
        // Once connection stays alive for 5s, reset retry counter
        healthyTimer = setTimeout(() => {
          retryCount = 0;
          onStatusChange?.("CONNECTED");
        }, 5000);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.k) {
            onBar({
              time: Math.floor(data.k.t / 1000),
              timestamp: data.k.t,
              open: parseFloat(data.k.o),
              high: parseFloat(data.k.h),
              low: parseFloat(data.k.l),
              close: parseFloat(data.k.c),
              volume: parseFloat(data.k.v)
            });
          }
        } catch {}
      };

      ws.onerror = () => {
        // Error will trigger onclose
      };

      ws.onclose = () => {
        if (healthyTimer) {
          clearTimeout(healthyTimer);
          healthyTimer = null;
        }

        if (isExplicitlyClosed) {
          onStatusChange?.("DISCONNECTED");
          return;
        }

        // Circuit Breaker: Stop reconnecting after MAX_RETRIES to protect IP
        if (retryCount >= MAX_RETRIES) {
          console.warn(`[binance] WS Circuit Breaker: Exceeded ${MAX_RETRIES} retries for ${streamName}.`);
          onStatusChange?.("ERROR");
          return;
        }

        retryCount++;
        const delay = Math.min(30000, Math.pow(2, retryCount) * 1000 + Math.random() * 500);
        onStatusChange?.("RECONNECTING");

        reconnectTimer = setTimeout(() => {
          connect();
        }, delay);
      };
    } catch (err) {
      console.warn("[binance] WS connect error:", err);
      onStatusChange?.("ERROR");
    }
  }

  connect();

  return () => {
    isExplicitlyClosed = true;
    if (healthyTimer) clearTimeout(healthyTimer);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      ws.close(1000, "Unsubscribed");
    }
    ws = null;
    onStatusChange?.("DISCONNECTED");
  };
}

export function computeQuantSignals(
  bars: KlineBar[],
  _htfBars: KlineBar[] = [],
  minScoreThreshold: number = 65
): QuantAnalysisResult {
  if (!bars || bars.length < 20) {
    return {
      symbol: "UNKNOWN",
      rsi: 50,
      er: 0.5,
      gkVol: 0.02,
      atr: 1.0,
      trend: "Chop",
      htfTrend: { trend: "neutral" },
      setupScore: 50,
      currentSetupScore: { totalScore: 50, quality: "WATCH" },
      currentSignal: "neutral",
      signals: [],
      efficiencyRatio: 0.5,
      exitTier: 0,
      bars: bars || [],
      kama: (bars || []).map(() => null),
      trailingStop: (bars || []).map(() => null),
      partialTpLevel: null,
      breakEvenLevel: null,
      recommendation: "NEUTRAL"
    };
  }

  const closes = bars.map((b) => b.close);
  const n = closes.length;
  const lastClose = closes[n - 1];

  // 1. Authentic Mathematical KAMA (Perry Kaufman Adaptive Moving Average)
  const kamaPeriod = 10;
  const fastSC = 2 / (2 + 1);  // 2 / 3 = 0.6667 (Fastest EMA)
  const slowSC = 2 / (30 + 1); // 2 / 31 = 0.0645 (Slowest EMA)
  const kama: (number | null)[] = new Array(n).fill(null);

  if (n >= kamaPeriod) {
    kama[kamaPeriod - 1] = closes[kamaPeriod - 1];
    for (let i = kamaPeriod; i < n; i++) {
      const change = Math.abs(closes[i] - closes[i - kamaPeriod]);
      let vol = 0;
      for (let j = 0; j < kamaPeriod; j++) {
        vol += Math.abs(closes[i - j] - closes[i - j - 1]);
      }
      const er = vol > 0 ? change / vol : 0;
      const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);
      const prevKama = kama[i - 1] ?? closes[i - 1];
      kama[i] = prevKama + sc * (closes[i] - prevKama);
    }
  }

  // 2. True Range & Exponential ATR Series
  const atrs: number[] = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      atrs[i] = bars[i].high - bars[i].low;
    } else {
      const tr = Math.max(
        bars[i].high - bars[i].low,
        Math.abs(bars[i].high - bars[i - 1].close),
        Math.abs(bars[i].low - bars[i - 1].close)
      );
      const p = Math.min(i + 1, 14);
      atrs[i] = (atrs[i - 1] * (p - 1) + tr) / p;
    }
  }
  const currentAtr = atrs[n - 1] || Math.max(lastClose * 0.015, 0.01);

  // 3. Smooth Structure Trailing Stop (Chandelier 2.2 * ATR with Confirmed Close Break)
  const trailingStop: (number | null)[] = new Array(n).fill(null);
  const stopMult = 2.2;
  let isUptrend = closes[0] >= (kama[0] ?? closes[0]);
  let currentStop = isUptrend ? bars[0].low - currentAtr * stopMult : bars[0].high + currentAtr * stopMult;

  for (let i = 0; i < n; i++) {
    const c = closes[i];
    const atr = atrs[i] || currentAtr;

    if (i > 0) {
      if (isUptrend) {
        const supportLevel = bars[i].low - atr * stopMult;
        currentStop = Math.max(currentStop, supportLevel); // Ratchet UP only
        // Flip to downtrend ONLY on confirmed close below currentStop
        if (c < currentStop) {
          isUptrend = false;
          currentStop = bars[i].high + atr * stopMult;
        }
      } else {
        const resistanceLevel = bars[i].high + atr * stopMult;
        currentStop = Math.min(currentStop, resistanceLevel); // Ratchet DOWN only
        // Flip to uptrend ONLY on confirmed close above currentStop
        if (c > currentStop) {
          isUptrend = true;
          currentStop = bars[i].low - atr * stopMult;
        }
      }
    }
    trailingStop[i] = currentStop;
  }

  // 4. RSI & ER for Latest Bar
  let gains = 0, losses = 0;
  for (let i = n - 14; i < n; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff; else losses -= diff;
  }
  const rs = gains / (losses === 0 ? 1e-8 : losses);
  const rsi = 100 - (100 / (1 + rs));

  const netChange = Math.abs(closes[n - 1] - closes[n - 14]);
  let totalVol = 0;
  for (let i = n - 13; i < n; i++) totalVol += Math.abs(closes[i] - closes[i - 1]);
  const er = totalVol > 0 ? netChange / totalVol : 0.5;

  const currentKama = kama[n - 1] ?? lastClose;
  let trend: QuantAnalysisResult["trend"] = "Chop";
  let htfDirection: "bullish" | "bearish" | "neutral" = "neutral";
  if (lastClose > currentKama * 1.002) {
    trend = "Uptrend";
    htfDirection = "bullish";
  } else if (lastClose < currentKama * 0.998) {
    trend = "Downtrend";
    htfDirection = "bearish";
  }

  // Setup Scoring
  let bullScore = 20;
  let bearScore = 20;

  if (trend === "Uptrend") {
    bullScore += 25;
    if (rsi >= 38 && rsi <= 58) {
      bullScore += 35; // Golden Pullback Zone
    } else if (rsi > 58 && rsi <= 68) {
      bullScore += 15;
    } else if (rsi > 78) {
      bullScore -= 30; // Extreme Overbought penalty
    } else if (rsi < 35) {
      bullScore += 20;
    }
    if (er >= 0.25) bullScore += 15;
    else if (er < 0.10) bullScore -= 15; // Noise penalty
  } else if (trend === "Downtrend") {
    bearScore += 25;
    if (rsi >= 42 && rsi <= 62) {
      bearScore += 35; // Golden Pullback Zone for Short
    } else if (rsi < 28) {
      bearScore -= 30; // Extreme Oversold dump exhaustion penalty
    } else if (rsi < 42) {
      bearScore += 15; // Continuation downward momentum
    } else if (rsi > 65) {
      bearScore += 20;
    }
    if (er >= 0.25) bearScore += 15;
    else if (er < 0.10) bearScore -= 15; // Noise penalty
  } else {
    // 3. Range-Bound / Chop Mean Reversion Scalping (Active Channel Trading)
    // Channel Floor: Oversold dip in sideways range -> Scalp Long bounce
    if (rsi <= 38) {
      bullScore += 35;
      if (rsi <= 30) bullScore += 15; // Deep channel discount
    } else if (rsi <= 45) {
      bullScore += 20;
    }

    // Channel Ceiling: Overbought pump in sideways range -> Scalp Short pullback
    if (rsi >= 62) {
      bearScore += 35;
      if (rsi >= 70) bearScore += 15; // Deep channel premium
    } else if (rsi >= 55) {
      bearScore += 20;
    }

    if (er >= 0.15) {
      bullScore += 10;
      bearScore += 10;
    }
  }

  bullScore = Math.max(0, Math.min(100, bullScore));
  bearScore = Math.max(0, Math.min(100, bearScore));

  let finalScore = 50;
  let recommendation: QuantAnalysisResult["recommendation"] = "NEUTRAL";
  let curSig: QuantAnalysisResult["currentSignal"] = "neutral";

  const threshold = Math.max(25, Math.min(95, minScoreThreshold));
  if (bullScore >= threshold && bullScore > bearScore) {
    finalScore = bullScore;
    recommendation = bullScore >= threshold + 10 ? "STRONG_BUY" : "BUY";
    curSig = "buy";
  } else if (bearScore >= threshold && bearScore > bullScore) {
    finalScore = bearScore;
    recommendation = bearScore >= threshold + 10 ? "STRONG_SELL" : "SELL";
    curSig = "sell";
  } else {
    finalScore = Math.max(bullScore, bearScore);
    recommendation = "NEUTRAL";
    curSig = "neutral";
  }

  const quality: SetupScoreDetail["quality"] = finalScore >= 75 ? "STRONG" : finalScore >= 50 ? "WATCH" : "IGNORE";

  const highs = bars.map((b) => b.high);
  const lows = bars.map((b) => b.low);
  const opens = bars.map((b) => b.open);
  const volumes = bars.map((b) => b.volume);

  // Precompute Volume Moving Average (20 bars)
  const volMas: number[] = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const sIdx = Math.max(0, i - 19);
    let sVol = 0;
    for (let j = sIdx; j <= i; j++) sVol += volumes[j];
    volMas[i] = sVol / (i - sIdx + 1);
  }

  // Precompute RSI series across all bars
  const rsis: number[] = new Array(n).fill(50);
  let gCum = 0, lCum = 0;
  for (let i = 1; i < n; i++) {
    const diff = closes[i] - closes[i - 1];
    if (i <= 14) {
      if (diff > 0) gCum += diff; else lCum -= diff;
      const r = gCum / (lCum === 0 ? 1e-8 : lCum);
      rsis[i] = 100 - (100 / (1 + r));
    } else {
      let g = 0, l = 0;
      for (let j = i - 13; j <= i; j++) {
        const d = closes[j] - closes[j - 1];
        if (d > 0) g += d; else l -= d;
      }
      const r = g / (l === 0 ? 1e-8 : l);
      rsis[i] = 100 - (100 / (1 + r));
    }
  }

  // 5. 3-Axis Confluence Historical Signal Engine (Price Action + RSI Exhaustion + Volume)
  const signals: SignalMarker[] = [];
  let lastSignalIdx = -30;
  let lastSignalType: "buy" | "sell" | null = null;
  let entryPrice = 0;
  let currentTradeSl = 0;

  for (let i = 12; i < n; i++) {
    const c = closes[i];
    const o = opens[i];
    const h = highs[i];
    const l = lows[i];
    const km = kama[i] ?? c;
    const barAtr = atrs[i] || currentAtr;
    const barRsi = rsis[i];
    const volMa = volMas[i] || 1;
    const isHighVol = volumes[i] >= 1.25 * volMa;
    const isExhaustionVol = volumes[i] <= 0.85 * volMa;

    // Price Action: Candlestick Body & Wicks
    const body = Math.abs(c - o);
    const range = Math.max(h - l, barAtr * 0.2);
    const upperWick = h - Math.max(c, o);
    const lowerWick = Math.min(c, o) - l;

    // Rolling 12-bar Range Position to prevent buying ceilings and selling floors
    let rangeHigh12 = highs[i - 1];
    let rangeLow12 = lows[i - 1];
    let prevSwingLowRsi = rsis[i - 1];
    let prevSwingHighRsi = rsis[i - 1];
    const lookback = Math.min(12, i);
    for (let k = 1; k <= lookback; k++) {
      if (highs[i - k] > rangeHigh12) {
        rangeHigh12 = highs[i - k];
        prevSwingHighRsi = rsis[i - k];
      }
      if (lows[i - k] < rangeLow12) {
        rangeLow12 = lows[i - k];
        prevSwingLowRsi = rsis[i - k];
      }
    }
    const rangeSpan = Math.max(rangeHigh12 - rangeLow12, barAtr * 0.5);
    const posInRange = (c - rangeLow12) / rangeSpan;

    // Market Regime: Efficiency Ratio over last 10 bars (Chop vs Trending)
    const netChg = Math.abs(closes[i] - closes[Math.max(0, i - 10)]);
    let sumDiff = 0;
    for (let j = Math.max(1, i - 9); j <= i; j++) sumDiff += Math.abs(closes[j] - closes[j - 1]);
    const barEr = sumDiff > 0 ? netChg / sumDiff : 0.5;
    const isChop = barEr < 0.28;

    // Axis 1: Price Action Rejection / Sweep
    const isBullishPinbar = lowerWick >= 1.2 * body && lowerWick >= 0.35 * range && c > l + 0.35 * range;
    const isLiquiditySweepLow = l < rangeLow12 && c > rangeLow12;
    const isBearishPinbar = upperWick >= 1.2 * body && upperWick >= 0.35 * range && c < h - 0.35 * range;
    const isLiquiditySweepHigh = h > rangeHigh12 && c < rangeHigh12;

    // Axis 2: Divergences
    const isBullDivergence = l <= rangeLow12 * 1.002 && barRsi > prevSwingLowRsi + 2.0 && barRsi <= 45;
    const isBearDivergence = h >= rangeHigh12 * 0.998 && barRsi < prevSwingHighRsi - 2.0 && barRsi >= 55;

    // Check Take Profit (+1.8R) for active trade
    if (lastSignalType === "buy" && entryPrice > 0 && i - lastSignalIdx >= 3) {
      const targetR = Math.max(barAtr * 1.8, Math.abs(entryPrice - currentTradeSl) * 1.8);
      if (h >= entryPrice + targetR) {
        const tpPrice = Math.min(h, entryPrice + targetR);
        signals.push({
          type: "take_profit",
          time: bars[i].time,
          price: tpPrice,
          score: 90,
          reason: `TAKE PROFIT +1.8R (+${(((tpPrice - entryPrice) / entryPrice) * 100).toFixed(2)}%)`
        });
        lastSignalType = null;
        lastSignalIdx = i;
        entryPrice = 0;
        continue;
      }
    } else if (lastSignalType === "sell" && entryPrice > 0 && i - lastSignalIdx >= 3) {
      const targetR = Math.max(barAtr * 1.8, Math.abs(currentTradeSl - entryPrice) * 1.8);
      if (l <= entryPrice - targetR) {
        const tpPrice = Math.max(l, entryPrice - targetR);
        signals.push({
          type: "take_profit",
          time: bars[i].time,
          price: tpPrice,
          score: 90,
          reason: `Take Profit +1.8R (+${(((entryPrice - tpPrice) / entryPrice) * 100).toFixed(2)}%)`
        });
        lastSignalType = null;
        lastSignalIdx = i;
        entryPrice = 0;
        continue;
      }
    }

    // 1. SETUP A: TREND BREAKOUT ENGINE (Bắt Trọn Sóng Lớn Tăng Mạnh)
    // Khi có nến xanh thân dài bứt phá đỉnh gần nhất kèm Volume lớn -> Mua ngay không để lỡ sóng!
    const isGreenExpansion = c > o && (c - o) >= 0.7 * barAtr;
    const isTrendBreakoutBuy = c >= rangeHigh12 * 0.998 && isGreenExpansion && (isHighVol || c > km * 1.002);

    // 2. SETUP B: BOTTOM REVERSAL BUY (Bắt Đáy Rút Chân Khi Chạm Hỗ Trợ)
    // Chỉ kích hoạt ở vùng đáy dưới (posInRange <= 0.35), cấm mua ở trần cản
    const isBottomSweepBuy = posInRange <= 0.35 && (isBullishPinbar || isLiquiditySweepLow) && (barRsi <= 45 || isBullDivergence || isHighVol) && c >= o;

    // Trong vùng Chop Sideway: Chỉ cho phép vào lệnh nếu có Breakout thật sự, dập tắt 100% nhiễu lặt vặt!
    const canBuy = (isTrendBreakoutBuy || (!isChop && isBottomSweepBuy)) && !isBearishPinbar && upperWick < 0.45 * range && posInRange < 0.85;

    if (canBuy && i - lastSignalIdx >= 6 && lastSignalType !== "buy") {
      const slPrice = isTrendBreakoutBuy ? Math.min(l, o) - barAtr * 0.3 : Math.min(l, lows[i - 1]) - barAtr * 0.25;
      const score = Math.min(98, 78 + (isHighVol ? 10 : 0) + (isTrendBreakoutBuy ? 10 : 0) + (isBullDivergence ? 10 : 0));
      const reasonLabel = isTrendBreakoutBuy
        ? "Buy: Trend Breakout (Impulse Surge)"
        : isBullDivergence
        ? "Buy: Liquidity Sweep + Bullish RSI Divergence"
        : "Buy: Pinbar / Liquidity Sweep";

      signals.push({
        type: "buy",
        time: bars[i].time,
        price: c,
        score,
        stopLossPrice: slPrice,
        reason: `${reasonLabel} | RSI: ${Math.round(barRsi)}`
      });
      lastSignalType = "buy";
      lastSignalIdx = i;
      entryPrice = c;
      currentTradeSl = slPrice;
      continue;
    }

    // 3. SETUP C: TOP REJECTION SELL (Bắt Đỉnh Kiệt Sức / Từ Chối Cản)
    // Chỉ kích hoạt ở vùng trần trên (posInRange >= 0.65). TUYỆT ĐỐI CẤM BÁN Ở ĐÁY (posInRange <= 0.30)!
    const isTopRejectionSell = posInRange >= 0.65 && (isBearishPinbar || isLiquiditySweepHigh) && (barRsi >= 55 || isBearDivergence || isExhaustionVol) && c <= o;
    const isBreakdownRetestSell = !isChop && c <= km && h >= km * 0.998 && upperWick >= lowerWick && barRsi >= 45 && barRsi <= 60 && !isBullishPinbar && posInRange >= 0.40;

    const canSell = (isTopRejectionSell || isBreakdownRetestSell) && !isBullishPinbar && lowerWick < 0.45 * range && posInRange > 0.30;

    if (canSell && i - lastSignalIdx >= 6 && lastSignalType !== "sell") {
      const slPrice = Math.max(h, highs[i - 1]) + barAtr * 0.25;
      const score = Math.min(98, 78 + (isExhaustionVol ? 10 : 0) + (isBearDivergence ? 10 : 0) + (isLiquiditySweepHigh ? 5 : 0));
      const reasonLabel = isBearDivergence
        ? "Sell: Resistance Rejection + Bearish RSI Divergence"
        : isTopRejectionSell
        ? "Sell: Top Rejection (Shooting Star)"
        : "Sell: Pullback to Resistance (Retest)";

      signals.push({
        type: "sell",
        time: bars[i].time,
        price: c,
        score,
        stopLossPrice: slPrice,
        reason: `${reasonLabel} | RSI: ${Math.round(barRsi)}`
      });
      lastSignalType = "sell";
      lastSignalIdx = i;
      entryPrice = c;
      currentTradeSl = slPrice;
      continue;
    }
  }

  // Dynamic Levels for current bar
  const dynamicSlDist = Math.max(currentAtr * 1.5, lastClose * 0.012);
  const dynamicTpDist = Math.max(currentAtr * 2.5, lastClose * 0.025);

  return {
    symbol: "",
    rsi: Math.round(rsi),
    er: parseFloat(er.toFixed(2)),
    gkVol: 0.02,
    atr: parseFloat(currentAtr.toFixed(4)),
    trend,
    htfTrend: { trend: htfDirection },
    setupScore: finalScore,
    currentSetupScore: { totalScore: finalScore, quality },
    currentSignal: curSig,
    signals,
    efficiencyRatio: parseFloat(er.toFixed(2)),
    exitTier: 0,
    bars,
    kama,
    trailingStop,
    partialTpLevel: curSig === "sell" ? lastClose - dynamicTpDist : lastClose + dynamicTpDist,
    breakEvenLevel: curSig === "sell" ? lastClose - dynamicSlDist * 0.5 : lastClose + dynamicSlDist * 0.5,
    currentStop: trailingStop[n - 1] ?? (curSig === "sell" ? lastClose + dynamicSlDist : lastClose - dynamicSlDist),
    recommendation
  };
}
