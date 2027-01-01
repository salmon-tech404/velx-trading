import { describe, it, expect } from "vitest";
import {
  DEFAULT_SYSTEM_PROMPT,
  DEFAULT_USER_PROMPT,
  TRADING_PROMPT_VERSION,
  ensureHookAfterTitle,
  generatePostContent,
  getDefaultPromptConfig,
  getInitialPromptConfig,
  renderSignalPrompt,
  resolveLang,
  resolveStopLossPercent,
  useSquareStudioStore,
  TRADING_HOOKS_EN,
  getRandomTradingHook,
} from "../store/squareStudioStore";
import { computeLocalTradeSetup } from "../services/tradeSetup";
import { formatPublishedTime } from "../components/HistoryLogTab";
import type { TokenSignal } from "../types/squareStudio.types";

const mockTokenLong: TokenSignal = {
  key: "BTCUSDT",
  symbol: "$BTC",
  direction: "LONG",
  rawPrice: 70000,
  change: "+3.5%",
  score: 95,
};

const mockTokenShort: TokenSignal = {
  key: "ETHUSDT",
  symbol: "$ETH",
  direction: "SHORT",
  rawPrice: 2500,
  change: "-2.1%",
  score: 88,
};

// Vietnamese unique diacritics (ă, â, ê, ô, ơ, ư, đ) and characteristic phrases that must NEVER leak to other languages
const VIETNAMESE_LEAKAGE_REGEX = /[ăắằẳẵặâấầẩẫậêếềểễệôốồổỗộơớờởỡợưứừửữựđĐ]|TÍN HIỆU NHANH|Chốt|Cắt lỗ|Hôm nay|Vừa xong|Kế hoạch|vị thế|thăm dò|hòa vốn/i;

describe("Square Studio Multi-Language Signal Generation", () => {
  it("resolves supported languages accurately", () => {
    expect(resolveLang("en")).toBe("en");
    expect(resolveLang("en-US")).toBe("en");
    expect(resolveLang("vi")).toBe("vi");
    expect(resolveLang("vi-VN")).toBe("vi");
    expect(resolveLang("zh")).toBe("en");
    expect(resolveLang("zh-CN")).toBe("en");
    expect(resolveLang("ja")).toBe("en");
    expect(resolveLang("ko")).toBe("en");
    expect(resolveLang("es")).toBe("en");
    expect(resolveLang("de")).toBe("en");
    expect(resolveLang("ar")).toBe("en");
    expect(resolveLang(undefined)).toBe("en");
  });

  it("generates 100% English post content with zero Vietnamese leakage", () => {
    for (const strat of ["tp_target", "scalping"] as const) {
      const contentLong = generatePostContent(computeLocalTradeSetup(mockTokenLong, strat, 5));
      const contentShort = generatePostContent(computeLocalTradeSetup(mockTokenShort, strat, 5));
      expect(contentLong).toContain("$BTC");
      expect(contentShort).toContain("$ETH");
      expect(contentLong).not.toMatch(VIETNAMESE_LEAKAGE_REGEX);
      expect(contentShort).not.toMatch(VIETNAMESE_LEAKAGE_REGEX);
    }
  });

  it("renders the signal post layout: title, hook, entry, SL, TPs, market line, CTA, hashtags", () => {
    const setup = computeLocalTradeSetup(mockTokenShort, "tp_target", 3);
    const lines = generatePostContent(setup, "😂 Skipping the chart, saves us both some time.").split("\n");
    expect(lines[0]).toBe("Short setup $ETH");
    expect(lines[1]).toBe("😂 Skipping the chart, saves us both some time.");
    expect(lines[3]).toBe("Entry: 2,500 - 2,507");
    expect(lines[5]).toMatch(/^🛑 SL: /);
    expect(lines.slice(6, 9).map((l) => l.slice(0, 4))).toEqual(["TP1:", "TP2:", "TP3:"]);
    expect(lines[10]).toBe("$ETH is down 2.10% over 24h.");
    expect(lines.slice(-2)).toEqual(["Trade $ETH here", "#TradingSignals #BinanceSquare #TradeSignal"]);
  });

  it("scalping posts only carry TP1", () => {
    const content = generatePostContent(computeLocalTradeSetup(mockTokenLong, "scalping", 3));
    expect(content.split("\n")[0]).toBe("Long scalp setup $BTC");
    expect(content).toContain("TP1:");
    expect(content).not.toContain("TP2:");
    expect(content).not.toContain("TP3:");
  });

  it("formats publication dates dynamically with active locale dictionary", () => {
    const mockTEn = (key: string) => {
      const dict: Record<string, string> = {
        "squareStudio.history.today": "Today",
        "squareStudio.history.yesterday": "Yesterday",
        "squareStudio.history.justNow": "Just now",
      };
      return dict[key] || key;
    };

    const mockTVi = (key: string) => {
      const dict: Record<string, string> = {
        "squareStudio.history.today": "Hôm nay",
        "squareStudio.history.yesterday": "Hôm qua",
        "squareStudio.history.justNow": "Vừa xong",
      };
      return dict[key] || key;
    };

    // 1. ISO string just now (< 2 mins ago)
    const recentIso = new Date().toISOString();
    expect(formatPublishedTime(recentIso, mockTEn)).toBe("Just now");
    expect(formatPublishedTime(recentIso, mockTVi)).toBe("Vừa xong");

    // 2. Legacy Vietnamese string gets localized to English
    expect(formatPublishedTime("Hôm nay, 14:30", mockTEn)).toBe("Today, 14:30");
    expect(formatPublishedTime("Hôm qua, 09:15", mockTEn)).toBe("Yesterday, 09:15");
    expect(formatPublishedTime("Vừa xong", mockTEn)).toBe("Just now");

    // 3. Vietnamese locale output
    expect(formatPublishedTime("Today, 14:30", mockTVi)).toBe("Hôm nay, 14:30");
    expect(formatPublishedTime("Yesterday, 09:15", mockTVi)).toBe("Hôm qua, 09:15");
  });

  it("provides an English-only, versioned default trading prompt", () => {
    const cfg = getDefaultPromptConfig();
    expect(cfg.version).toBe(TRADING_PROMPT_VERSION);
    expect(cfg.systemPrompt).toContain("You write short crypto trading-signal posts for Binance Square");
    expect(cfg.systemPrompt).not.toMatch(VIETNAMESE_LEAKAGE_REGEX);
    expect(cfg.userPromptTemplate).toContain("{MARKET_CONTEXT}");
  });

  it("ignores saved trading prompt configs from an older prompt version", () => {
    localStorage.setItem(
      "qa-square-trading-prompt-config",
      JSON.stringify({ systemPrompt: "Old prompt", userPromptTemplate: "Old {SYMBOL}" })
    );
    expect(getInitialPromptConfig().systemPrompt).toBe(DEFAULT_SYSTEM_PROMPT);
    localStorage.removeItem("qa-square-trading-prompt-config");
  });

  it("fills prompt placeholders from the trade setup and real market facts only", () => {
    const setup = {
      ...computeLocalTradeSetup(mockTokenShort, "tp_target", 3),
      marketFacts: ["24h price change: -2.10%", "Funding rate: 0.0100%"],
    };
    const prompt = renderSignalPrompt(DEFAULT_USER_PROMPT, setup, "Time to hunt.");
    expect(prompt).toContain("Title: Short setup $ETH");
    expect(prompt).toContain("Hook: Time to hunt.");
    expect(prompt).toContain("Entry: 2,500 - 2,507");
    expect(prompt).toContain("TP1: ");
    expect(prompt).toContain("- Funding rate: 0.0100%");
    expect(prompt).not.toMatch(/\{[A-Z_0-9]+\}/);
  });

  it("ensures initial postContent is completely empty with no hardcoded prefilled text", () => {
    const state = useSquareStudioStore.getState();
    expect(state.postContent).toBe("");
  });

  it("preserves empty postContent when switching tokens if not yet generated", () => {
    const store = useSquareStudioStore.getState();
    store.setPostContent("");
    store.setSelectedSymbol("ETHUSDT");
    expect(useSquareStudioStore.getState().postContent).toBe("");
  });

  it("blocks publication and retains postContent when Binance Square API Key is missing", async () => {
    const store = useSquareStudioStore.getState();
    store.updateScheduleConfig({ squareApiKey: "" });
    store.setPostContent("$BTC Setup Long 🟢\nEntry: 76,830.00\nSL: 72,988.00");
    expect(useSquareStudioStore.getState().postContent).not.toBe("");

    const success = await store.publishPostNow();
    expect(success).toBe(false);
    // postContent must be retained so user does not lose their draft
    expect(useSquareStudioStore.getState().postContent).not.toBe("");
  });

  it("clears postContent to empty string upon successful publish when Binance Key is configured", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/api/square/publish")) {
        return {
          ok: true,
          json: async () => ({ post_id: "SQ-12345", square_url: "https://binance.com/square/12345" }),
        } as any;
      }
      return { ok: true, json: async () => ({}) } as any;
    }) as any;

    try {
      const store = useSquareStudioStore.getState();
      store.updateScheduleConfig({ squareApiKey: "test-binance-key-configured" });
      store.setPostContent("$BTC Setup Long 🟢\nEntry: 76,830.00\nSL: 72,988.00");
      expect(useSquareStudioStore.getState().postContent).not.toBe("");

      const success = await store.publishPostNow();
      expect(success).toBe(true);
      expect(useSquareStudioStore.getState().postContent).toBe("");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("resolves fixed and random stop loss percentages accurately", () => {
    // 1. Default config fallback
    expect(resolveStopLossPercent()).toBe(5.0);

    // 2. Fixed Stop Loss
    expect(resolveStopLossPercent({ slType: "fixed", slPercent: 7.5 })).toBe(7.5);

    // 3. Random Stop Loss Range
    const min = 3.0;
    const max = 7.0;
    for (let i = 0; i < 50; i++) {
      const sl = resolveStopLossPercent({
        slType: "random",
        slMinPercent: min,
        slMaxPercent: max,
      });
      expect(sl).toBeGreaterThanOrEqual(min);
      expect(sl).toBeLessThanOrEqual(max);
    }
  });

  it("applies custom Stop Loss percent beyond the entry zone without appending percentage", () => {
    const content = generatePostContent(computeLocalTradeSetup(mockTokenLong, "tp_target", 8.5));
    expect(content).not.toContain("8.5%");
    // Long entry 69,790 - 70,000; SL = 69,790 * (1 - 0.085) = 63,858
    expect(content).toContain("🛑 SL: 63,858");
  });

  it("keeps TP1 0.8-1% beyond the entry near edge so the entry never sits in the TP zone", () => {
    const long = computeLocalTradeSetup(mockTokenLong, "tp_target", 5);
    expect((long.tp1 / long.entryHigh - 1) * 100).toBeGreaterThanOrEqual(0.8);
    expect((long.tp1 / long.entryHigh - 1) * 100).toBeLessThanOrEqual(1.0);
    const short = computeLocalTradeSetup(mockTokenShort, "tp_target", 5);
    expect((1 - short.tp1 / short.entryLow) * 100).toBeGreaterThanOrEqual(0.8);
    expect((1 - short.tp1 / short.entryLow) * 100).toBeLessThanOrEqual(1.0);
    expect(short.tp1).toBeGreaterThan(short.tp2!);
    expect(short.tp2!).toBeGreaterThan(short.tp3!);
  });

  it("formats Entry as a price range and omits decimals for large-priced tokens like BTC, ETH, BNB", () => {
    expect(generatePostContent(computeLocalTradeSetup(mockTokenLong, "tp_target", 5))).toContain("Entry: 69,790 - 70,000");
    expect(generatePostContent(computeLocalTradeSetup(mockTokenShort, "tp_target", 5))).toContain("Entry: 2,500 - 2,507");
  });

  it("strictly preserves decimal precision for altcoins like ETHFI and never falsely rounds to integers", () => {
    const mockEthfi: TokenSignal = {
      key: "ETHFIUSDT",
      symbol: "$ETHFI",
      direction: "LONG",
      rawPrice: 0.6256,
      change: "+4.2%",
      score: 91,
    };
    const content = generatePostContent(computeLocalTradeSetup(mockEthfi, "tp_target", 5));
    expect(content).toContain("Entry: 0.6237 - 0.6256");
    expect(content).toContain("TP1: 0.6312");
    expect(content).toContain("🛑 SL: 0.5925");
  });

  it("ensures generated post content and titles do not contain green or red circle emojis", () => {
    for (const token of [mockTokenLong, mockTokenShort]) {
      const content = generatePostContent(computeLocalTradeSetup(token, "tp_target", 5));
      expect(content).not.toContain("🟢");
      expect(content).not.toContain("🔴");
    }
  });

  it("builds the AI prompt from the backend trade setup and keeps those levels for publishing", async () => {
    let sentPrompt = "";
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: any, opts: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/api/square/trade-setup/BTCUSDT")) {
        return {
          ok: true,
          json: async () => ({
            symbol: "$BTC", direction: "LONG", strategy: "tp_target", price: 70000,
            entry_low: 69790, entry_high: 70000, tp1: 70630, tp2: 71680, tp3: 73360, sl: 67696, sl_percent: 3,
            entry_text: "69,790 - 70,000", tp1_text: "70,630", tp2_text: "71,680", tp3_text: "73,360", sl_text: "67,696",
            market_facts: ["24h futures volume: $7.65B"], market_summary: "$BTC is up 3.50% over 24h.",
          }),
        } as any;
      }
      if (url.includes("/api/square/generate-ai")) {
        sentPrompt = JSON.parse(opts.body).prompt;
        return {
          ok: true,
          json: async () => ({ content: "Long setup $BTC\n\nEntry: 69,790 - 70,000\n\n🛑 SL: 67,696\nTP1: 70,630" }),
        } as any;
      }
      return { ok: true, json: async () => ({}) } as any;
    }) as any;

    try {
      const store = useSquareStudioStore.getState();
      useSquareStudioStore.setState({ tokens: [mockTokenLong], selectedSymbol: "BTCUSDT", activeStrategy: "tp_target" });
      store.resetPromptConfig();
      const ok = await store.generateWithAI();
      expect(ok).toBe(true);
      expect(sentPrompt).toContain("Entry: 69,790 - 70,000");
      expect(sentPrompt).toContain("- 24h futures volume: $7.65B");
      const state = useSquareStudioStore.getState();
      // Hook is injected when the model skipped it
      expect(TRADING_HOOKS_EN).toContain(state.postContent.split("\n")[1]);
      expect(state.lastTradeSetup?.tp1).toBe(70630);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("persists promptConfig to localStorage and restores it correctly", () => {
    const store = useSquareStudioStore.getState();
    const customPrompt = {
      systemPrompt: "Custom Analyst System Prompt Without Emojis",
      userPromptTemplate: "Custom Template for {SYMBOL} Setup {DIRECTION}",
    };

    store.updatePromptConfig(customPrompt);
    expect(localStorage.getItem("qa-square-trading-prompt-config")).toContain("Custom Analyst System Prompt");

    const loaded = getInitialPromptConfig();
    expect(loaded.systemPrompt).toBe("Custom Analyst System Prompt Without Emojis");

    store.resetPromptConfig();
    expect(localStorage.getItem("qa-square-trading-prompt-config")).toBeNull();
  });

  it("sends prompt_config to server when savePromptConfigToServer is called", async () => {
    let capturedBody: any = null;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string, opts: any) => {
      if (url.includes("/api/square/config") && opts?.method === "PUT") {
        capturedBody = JSON.parse(opts.body);
        return { ok: true, json: async () => ({ status: "ok" }) } as any;
      }
      return { ok: true, json: async () => ({}) } as any;
    }) as any;

    try {
      const store = useSquareStudioStore.getState();
      store.updatePromptConfig({
        systemPrompt: "Test System Prompt",
        userPromptTemplate: "Test User Prompt",
      });
      const ok = await store.savePromptConfigToServer();
      expect(ok).toBe(true);
      expect(capturedBody).not.toBeNull();
      expect(capturedBody.prompt_config).toBeDefined();
      expect(capturedBody.prompt_config.systemPrompt).toBe("Test System Prompt");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("randomizes catchy opening hooks and positions them between title and entry", () => {
    expect(TRADING_HOOKS_EN.length).toBeGreaterThanOrEqual(15);
    expect(TRADING_HOOKS_EN).toContain("Let’s cook, traders.");
    expect(TRADING_HOOKS_EN).toContain("Clean setup. No overthinking.");
    expect(TRADING_HOOKS_EN).toContain("😂 Skipping the chart today — straight to the setup.");

    for (let i = 0; i < 20; i++) {
      expect(TRADING_HOOKS_EN).toContain(getRandomTradingHook());
    }

    const lines = generatePostContent(computeLocalTradeSetup(mockTokenLong, "tp_target", 5))
      .split("\n")
      .filter((l) => l.trim().length > 0);
    expect(lines[0]).toBe("Long setup $BTC");
    expect(TRADING_HOOKS_EN).toContain(lines[1]);
    expect(lines[2]).toMatch(/^Entry:\s*69,790/);

    const missingHook = "Short setup $ETH\n\nEntry: 2,500 - 2,507\n\n🛑 SL: 2,583";
    expect(ensureHookAfterTitle(missingHook, "Time to hunt.").split("\n").slice(0, 3)).toEqual([
      "Short setup $ETH",
      "Time to hunt.",
      "",
    ]);
  });
});
