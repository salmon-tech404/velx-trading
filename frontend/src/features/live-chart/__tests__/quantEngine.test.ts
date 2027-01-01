import { describe, expect, it } from "vitest";
import { computeQuantSignals, type KlineBar } from "../services/binance";

describe("computeQuantSignals (Table-Driven Quantitative Tests)", () => {
  // Generate synthetic candles for deterministic tests
  const makeBars = (count: number, startPrice: number, trend: "up" | "down" | "flat"): KlineBar[] => {
    const bars: KlineBar[] = [];
    let price = startPrice;
    for (let i = 0; i < count; i++) {
      const delta = trend === "up" ? 1.0 : trend === "down" ? -1.0 : (i % 2 === 0 ? 0.5 : -0.5);
      const open = price;
      price = price + delta;
      const close = price;
      const high = Math.max(open, close) + 0.5;
      const low = Math.min(open, close) - 0.5;
      bars.push({
        timestamp: 1700000000000 + i * 60000,
        open,
        high,
        low,
        close,
        volume: 100,
      });
    }
    return bars;
  };

  it("handles empty bars gracefully with default neutral fallback", () => {
    const res = computeQuantSignals([]);
    expect(res.trend).toBe("Chop");
    expect(res.setupScore).toBe(50);
    expect(res.recommendation).toBe("NEUTRAL");
  });

  it("calculates strong bullish indicators on consistent uptrend", () => {
    const bars = makeBars(50, 100, "up");
    const res = computeQuantSignals(bars);

    expect(res.trend).toBe("Uptrend");
    expect(res.kama.length).toBe(50);
    expect(res.atr).toBeGreaterThan(0);
    expect(res.er).toBeGreaterThan(0.5); // High efficiency ratio for pure trend
    expect(res.rsi).toBeGreaterThan(50); // Bullish RSI
  });

  it("calculates bearish indicators on consistent downtrend", () => {
    const bars = makeBars(50, 200, "down");
    const res = computeQuantSignals(bars);

    expect(res.trend).toBe("Downtrend");
    expect(res.rsi).toBeLessThan(50); // Bearish RSI
    expect(res.er).toBeGreaterThan(0.5);
  });
});
