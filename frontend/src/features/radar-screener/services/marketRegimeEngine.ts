import { fetchAllUsdtTickers, fetchKlinesMultiTimeframe, computeQuantSignals } from "@/features/live-chart";

export type MarketRegimeType = "EXTREME_FEAR" | "CHOPPY" | "BULLISH" | "SUPER_BULLISH";

export interface MarketRegimeState {
  score: number; // 0 - 100
  regime: MarketRegimeType;
  label: string;
  kaufmanEr: number; // 0.0 - 1.0
  marketBreadthPct: number; // 0 - 100%
  takerBuyPct: number; // 0 - 100%
  htfTrendConsensus: "BULLISH" | "BEARISH" | "NEUTRAL";
  tpMultiplier: number; // 1.0x - 3.5x
  recommendedMode: "SCALPING_CONSERVATIVE" | "TREND_SWING" | "CHASING_TRAILING";
  lastUpdated: number;
}

export const DEFAULT_REGIME_STATE: MarketRegimeState = {
  score: 68,
  regime: "BULLISH",
  label: "Bullish Expansion",
  kaufmanEr: 0.62,
  marketBreadthPct: 70,
  takerBuyPct: 58.5,
  htfTrendConsensus: "BULLISH",
  tpMultiplier: 1.8,
  recommendedMode: "TREND_SWING",
  lastUpdated: Date.now(),
};

/**
 * Compute Real-Time Quantitative Market Regime Matrix from Binance Futures Top 30 tickers
 */
export async function evaluateMarketRegime(): Promise<MarketRegimeState> {
  try {
    const tickers = await fetchAllUsdtTickers();
    if (!tickers || tickers.length === 0) return DEFAULT_REGIME_STATE;

    const topPairs = tickers
      .filter((t) => !t.symbol.includes("UP") && !t.symbol.includes("DOWN"))
      .sort((a, b) => b.quoteVolume - a.quoteVolume)
      .slice(0, 30);

    // 1. Market Breadth: % of coins with positive 24h performance
    const positiveCoins = topPairs.filter((t) => t.priceChangePercent > 0).length;
    const marketBreadthPct = Math.round((positiveCoins / topPairs.length) * 100);

    // 2. Taker Buy Volume Ratio from top liquid coins
    const totalVol = topPairs.reduce((acc, t) => acc + (t.quoteVolume || 1), 0);
    const bullishVol = topPairs.reduce((acc, t) => acc + (t.priceChangePercent > 0 ? t.quoteVolume : 0), 0);
    const takerBuyPct = Math.min(95, Math.max(15, Math.round((bullishVol / Math.max(totalVol, 1)) * 100)));

    // 3. Kaufman Efficiency Ratio & MTF Trend on Top 5 Leaders (BTC, ETH, SOL + 2 top gainers)
    const leaders = ["BTCUSDT", "ETHUSDT", "SOLUSDT", ...topPairs.slice(0, 2).map((t) => t.symbol)];
    const uniqueLeaders = Array.from(new Set(leaders)).slice(0, 5);

    let totalEr = 0;
    let bullCount = 0;
    let scannedCount = 0;

    await Promise.all(
      uniqueLeaders.map(async (sym) => {
        try {
          const { primaryBars, htfBars } = await fetchKlinesMultiTimeframe(sym, "5m", "1h", 30);
          if (primaryBars.length >= 15) {
            const quant = computeQuantSignals(primaryBars, htfBars);
            totalEr += quant.efficiencyRatio;
            if (quant.htfTrend.trend === "bullish" || quant.currentSignal === "buy") {
              bullCount++;
            }
            scannedCount++;
          }
        } catch {
          // ignore error
        }
      })
    );

    const avgEr = scannedCount > 0 ? totalEr / scannedCount : 0.5;
    const htfTrendConsensus: "BULLISH" | "BEARISH" | "NEUTRAL" =
      bullCount >= 3 ? "BULLISH" : bullCount <= 1 ? "BEARISH" : "NEUTRAL";

    // 4. Calculate Unified Vibe Quant Score (0 - 100)
    const erScore = Math.min(100, Math.max(0, avgEr * 100));
    const htfScore = htfTrendConsensus === "BULLISH" ? 85 : htfTrendConsensus === "BEARISH" ? 25 : 50;

    const rawScore =
      erScore * 0.35 +
      marketBreadthPct * 0.25 +
      takerBuyPct * 0.20 +
      htfScore * 0.20;

    const finalScore = Math.min(100, Math.max(5, Math.round(rawScore)));

    let regime: MarketRegimeType = "BULLISH";
    let label = "Bullish Expansion";
    let tpMultiplier = 1.8;
    let recommendedMode: MarketRegimeState["recommendedMode"] = "TREND_SWING";

    if (finalScore >= 75) {
      regime = "SUPER_BULLISH";
      label = "Super Bullish Mania";
      tpMultiplier = 3.0; // Expand TP to +60% - +90% ROI
      recommendedMode = "CHASING_TRAILING";
    } else if (finalScore >= 50) {
      regime = "BULLISH";
      label = "Bullish Expansion";
      tpMultiplier = 1.8; // Normal TP ~+35% ROI
      recommendedMode = "TREND_SWING";
    } else if (finalScore >= 26) {
      regime = "CHOPPY";
      label = "Choppy Sidelines";
      tpMultiplier = 1.1; // Tight TP ~+20% ROI
      recommendedMode = "SCALPING_CONSERVATIVE";
    } else {
      regime = "EXTREME_FEAR";
      label = "Extreme Fear / Flush";
      tpMultiplier = 1.0;
      recommendedMode = "SCALPING_CONSERVATIVE";
    }

    return {
      score: finalScore,
      regime,
      label,
      kaufmanEr: Math.round(avgEr * 100) / 100,
      marketBreadthPct,
      takerBuyPct,
      htfTrendConsensus,
      tpMultiplier,
      recommendedMode,
      lastUpdated: Date.now(),
    };
  } catch (err) {
    console.warn("Market Regime Evaluation error:", err);
    return DEFAULT_REGIME_STATE;
  }
}
