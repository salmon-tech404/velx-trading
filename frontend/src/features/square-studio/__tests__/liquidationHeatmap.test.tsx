import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LiquidationHeatmapPanel } from "../components/LiquidationHeatmapPanel";
import { useSquareStudioStore } from "../store/squareStudioStore";

// Mock echarts to avoid canvas rendering dependencies in jsdom
vi.mock("@/lib/echarts", () => ({
  echarts: {
    init: vi.fn(() => ({
      setOption: vi.fn(),
      resize: vi.fn(),
      clear: vi.fn(),
      dispose: vi.fn(),
      getDataURL: vi.fn(() => "data:image/png;base64,mockpngdata"),
    })),
  },
}));

describe("LiquidationHeatmapPanel Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSquareStudioStore.setState({
      selectedSymbol: "BTCUSDT",
      tokens: [
        {
          key: "BTCUSDT",
          symbol: "$BTC",
          direction: "LONG",
          rawPrice: 85048,
          change: "+2.50%",
        },
        {
          key: "ETHUSDT",
          symbol: "$ETH",
          direction: "LONG",
          rawPrice: 2702,
          change: "+1.20%",
        },
      ],
      heatmapTimeframe: "1w",
      heatmapThreshold: 0.5,
      heatmapPalette: "classic",
      heatmapShowCandles: true,
      heatmapData: {
        symbol: "BTCUSDT",
        timeframe: "1w",
        current_price: 85048,
        price_min: 75000,
        price_max: 95000,
        timestamps: ["01, 12:00", "01, 13:00"],
        raw_timestamps: [1791100000000, 1791103600000],
        prices: [80000, 85000, 90000],
        matrix: [[0, 1, 1500000]],
        klines: [[1791100000000, 84000, 85048, 83500, 85500]],
        max_intensity: 1500000,
        stats: {
          current_price: 85048,
          upside_magnet: { price: 92000, volume_usd: 850000000, distance_pct: 8.17 },
          downside_magnet: { price: 78000, volume_usd: 620000000, distance_pct: -8.29 },
          total_short_liq: 1200000000,
          total_long_liq: 950000000,
          magnet_bias: "BULLISH_MAGNET",
        },
        cached: false,
        updated_at: new Date().toISOString(),
      },
    });
  });

  it("renders pair header and live futures badge for active token", () => {
    render(<LiquidationHeatmapPanel />);
    expect(screen.getByText("Binance BTC/USDT Liquidation Heatmap")).toBeInTheDocument();
    expect(screen.getByText("Live Futures")).toBeInTheDocument();
  });

  it("defaults to 1 week timeframe and 0.5 threshold", () => {
    render(<LiquidationHeatmapPanel />);
    const activeTimeframeBtn = screen.getByText("1 week");
    expect(activeTimeframeBtn).toHaveClass("bg-amber-400");

    expect(screen.getByText("0.50")).toBeInTheDocument();
  });

  it("switches timeframe when button is clicked", () => {
    render(<LiquidationHeatmapPanel />);
    const btn24h = screen.getByText("24h");
    fireEvent.click(btn24h);
    expect(useSquareStudioStore.getState().heatmapTimeframe).toBe("24h");
  });

  it("adjusts threshold slider value", () => {
    render(<LiquidationHeatmapPanel />);
    const slider = screen.getByTitle("Filter liquidation noise (Default: 0.5)");
    fireEvent.change(slider, { target: { value: "0.75" } });
    expect(useSquareStudioStore.getState().heatmapThreshold).toBe(0.75);
  });

  it("renders magnet statistics with upside and downside targets", () => {
    render(<LiquidationHeatmapPanel />);
    expect(screen.getByText("Upside Magnet:")).toBeInTheDocument();
    expect(screen.getByText("Downside Magnet:")).toBeInTheDocument();
    expect(screen.getByText("UPWARD MAGNET (Short Squeeze Hunt)")).toBeInTheDocument();
  });

  it("has capture and refresh buttons", () => {
    render(<LiquidationHeatmapPanel />);
    const captureBtn = screen.getByRole("button", { name: /capture/i });
    expect(captureBtn).toBeInTheDocument();

    const refreshBtn = screen.getByTitle("Refresh Liquidation Data (Force update)");
    expect(refreshBtn).toBeInTheDocument();
  });

  it("falls back to direct Binance and compute endpoint when backend returns 503", async () => {
    const fetchMock = vi.fn(async (url: string, init?: any) => {
      if (typeof url === "string" && url.includes("/api/square/liquidation-heatmap?")) {
        return {
          ok: false,
          status: 503,
          json: async () => ({ detail: "Binance IP blocked (418)" }),
        } as any;
      }
      if (typeof url === "string" && url.includes("fapi.binance.com/fapi/v1/klines")) {
        return {
          ok: true,
          json: async () => [
            [1700000000000, "100", "105", "98", "102", "1000", 0, "102000"],
          ],
        } as any;
      }
      if (typeof url === "string" && url.includes("fapi.binance.com/futures/data/openInterestHist")) {
        return {
          ok: true,
          json: async () => [{ timestamp: 1700000000000, sumOpenInterestValue: "500000" }],
        } as any;
      }
      if (typeof url === "string" && url.includes("fapi.binance.com/fapi/v1/premiumIndex")) {
        return {
          ok: true,
          json: async () => ({ lastFundingRate: "0.0001" }),
        } as any;
      }
      if (typeof url === "string" && url.includes("/api/square/liquidation-heatmap/compute")) {
        return {
          ok: true,
          json: async () => ({
            symbol: "BTCUSDT",
            timeframe: "1w",
            current_price: 102,
            prices: [100, 102],
            timestamps: ["01, 12:00"],
            raw_timestamps: [1700000000000],
            matrix: [],
            klines: [],
            max_intensity: 10,
            stats: { current_price: 102, magnet_bias: "BALANCED" },
            updated_at: "2026-10-16T10:00:00Z",
          }),
        } as any;
      }
      return { ok: false, status: 404 } as any;
    });

    const originalFetch = global.fetch;
    global.fetch = fetchMock;

    try {
      await useSquareStudioStore.getState().fetchLiquidationHeatmap(true);
      const state = useSquareStudioStore.getState();
      expect(state.heatmapError).toBeNull();
      expect(state.heatmapData?.symbol).toBe("BTCUSDT");
      expect(state.heatmapData?.current_price).toBe(102);
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/api/square/liquidation-heatmap/compute"), expect.any(Object));
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("keeps stale backend data when it is over 1h old and the direct fallback fails", async () => {
    const staleData = {
      symbol: "BTCUSDT",
      timeframe: "1w",
      current_price: 90,
      prices: [90],
      timestamps: ["01, 12:00"],
      raw_timestamps: [1700000000000],
      matrix: [],
      klines: [],
      max_intensity: 1,
      stats: { current_price: 90, magnet_bias: "BALANCED" },
      updated_at: "2026-10-15T10:00:00Z",
      cached: true,
      stale: true,
      age_seconds: 7200,
    };
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/api/square/liquidation-heatmap?")) {
        return { ok: true, status: 200, json: async () => staleData } as any;
      }
      return { ok: false, status: 418, json: async () => ({}) } as any;
    });

    const originalFetch = global.fetch;
    global.fetch = fetchMock as any;

    try {
      await useSquareStudioStore.getState().fetchLiquidationHeatmap(false);
      const state = useSquareStudioStore.getState();
      // Stale data must trigger the direct Binance attempt before being reused
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("fapi.binance.com/fapi/v1/klines"));
      expect(state.heatmapError).toBeNull();
      expect(state.heatmapData?.stale).toBe(true);
      expect(state.heatmapData?.current_price).toBe(90);
    } finally {
      global.fetch = originalFetch;
    }
  });
});
