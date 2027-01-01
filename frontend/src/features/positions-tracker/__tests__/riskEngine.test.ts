import { describe, expect, it } from "vitest";
import { calculatePositionRisk } from "../services/riskEngine";

describe("calculatePositionRisk (Table-Driven Tests)", () => {
  const testCases = [
    {
      name: "Default BUY position: balance $1000, 1.5% risk, 5x leverage, price $100",
      params: { entryPrice: 100, equity: 1000, riskPct: 1.5, leverage: 5 },
      volatilityAtr: 0,
      side: "BUY" as const,
      expected: {
        entryPrice: 100,
        stopLoss: 98.5,
        takeProfit: 103,
        riskUsd: 15,
        positionSizeUsd: 1000,
        marginRequiredUsd: 200,
        units: 10,
        riskRewardRatio: 2.0,
      },
    },
    {
      name: "SELL position with custom ATR volatility",
      params: { entryPrice: 200, equity: 2000, riskPct: 2.0, leverage: 10 },
      volatilityAtr: 4.0, // slDist = 4 * 1.5 = 6.0, tpDist = 4 * 3.0 = 12.0
      side: "SELL" as const,
      expected: {
        entryPrice: 200,
        stopLoss: 206.0,
        takeProfit: 188.0,
        riskUsd: 40,
        riskRewardRatio: 2.0,
      },
    },
    {
      name: "Position size capped by max account leverage",
      params: { entryPrice: 100, equity: 1000, riskPct: 10.0, leverage: 2, stopLossPrice: 99.9 },
      volatilityAtr: 0,
      side: "BUY" as const,
      expected: {
        positionSizeUsd: 2000, // Capped at equity * leverage = 1000 * 2
        marginRequiredUsd: 1000,
      },
    },
  ];

  for (const tc of testCases) {
    it(tc.name, () => {
      const result = calculatePositionRisk(
        tc.params,
        tc.volatilityAtr,
        tc.params.equity,
        tc.params.riskPct,
        tc.params.leverage,
        tc.side
      );

      for (const [key, val] of Object.entries(tc.expected)) {
        expect(result[key as keyof typeof result]).toBeCloseTo(val, 2);
      }
    });
  }
});
