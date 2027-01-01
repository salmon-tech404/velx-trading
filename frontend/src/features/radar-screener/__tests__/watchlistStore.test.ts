import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { useWatchlistStore, getWatchlistStorageKey } from "../stores/watchlistStore";
import { useAuthStore } from "@/features/auth/stores/authStore";

describe("Per-user Persistent Watchlist Store", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isInitialized: true,
    });
    useWatchlistStore.setState({
      symbols: [],
      isSynced: false,
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("defaults to strictly empty array with zero pre-populated default tokens", () => {
    const store = useWatchlistStore.getState();
    expect(store.symbols).toEqual([]);
    expect(store.symbols).not.toContain("BTCUSDT");
    expect(store.symbols).not.toContain("ETHUSDT");
    expect(store.symbols).not.toContain("SOLUSDT");
  });

  it("derives separate localStorage keys by user_id vs guest", () => {
    expect(getWatchlistStorageKey(null)).toBe("qa-watchlist-guest");
    expect(getWatchlistStorageKey(undefined)).toBe("qa-watchlist-guest");
    expect(getWatchlistStorageKey("user-123")).toBe("qa-watchlist-user-123");
    expect(getWatchlistStorageKey("trader-pro")).toBe("qa-watchlist-trader-pro");
  });

  it("adds and removes symbols with case-insensitivity and no duplicates", async () => {
    const store = useWatchlistStore.getState();
    expect(store.hasSymbol("BTCUSDT")).toBe(false);

    await store.addSymbol("btcusdt");
    expect(useWatchlistStore.getState().symbols).toContain("BTCUSDT");
    expect(useWatchlistStore.getState().hasSymbol("BTCUSDT")).toBe(true);
    expect(useWatchlistStore.getState().hasSymbol("btcusdt")).toBe(true);

    // Duplicate add is a no-op
    await store.addSymbol("BTCUSDT");
    expect(useWatchlistStore.getState().symbols.length).toBe(1);

    // Add another symbol
    await store.addSymbol("ETHUSDT");
    expect(useWatchlistStore.getState().symbols).toEqual(["BTCUSDT", "ETHUSDT"]);

    // Remove symbol
    await store.removeSymbol("btcusdt");
    expect(useWatchlistStore.getState().symbols).toEqual(["ETHUSDT"]);
    expect(useWatchlistStore.getState().hasSymbol("BTCUSDT")).toBe(false);
  });

  it("persists guest symbols to qa-watchlist-guest localStorage", async () => {
    const store = useWatchlistStore.getState();
    await store.addSymbol("SUIUSDT");

    const saved = localStorage.getItem("qa-watchlist-guest");
    expect(saved).not.toBeNull();
    expect(JSON.parse(saved!)).toContain("SUIUSDT");
  });

  it("persists authenticated user symbols to user-specific localStorage and syncs with backend", async () => {
    useAuthStore.setState({
      user: {
        id: "user-alpha-77",
        email: "alpha@example.com",
        role: "user",
        created_at: new Date().toISOString(),
      },
      accessToken: "mock-jwt-token",
    });

    let postedPayload: any = null;
    globalThis.fetch = vi.fn().mockImplementation(async (url: any, init: any) => {
      if (url.includes("/api/watchlist") && init?.method === "POST") {
        postedPayload = JSON.parse(init.body);
        return {
          ok: true,
          text: async () => JSON.stringify({ symbols: ["APTUSDT"] }),
        } as any;
      }
      return {
        ok: true,
        text: async () => JSON.stringify({}),
      } as any;
    });

    const store = useWatchlistStore.getState();
    await store.addSymbol("APTUSDT");

    expect(postedPayload).toEqual({ symbol: "APTUSDT" });
    const userStorage = localStorage.getItem("qa-watchlist-user-alpha-77");
    expect(userStorage).not.toBeNull();
    expect(JSON.parse(userStorage!)).toContain("APTUSDT");

    // Guest storage must remain untouched
    expect(localStorage.getItem("qa-watchlist-guest")).toBeNull();
  });

  it("syncs empty array from server without injecting legacy bulk-imported mock symbols", async () => {
    useAuthStore.setState({
      user: {
        id: "user-clean-99",
        email: "clean@example.com",
        role: "user",
        created_at: new Date().toISOString(),
      },
      accessToken: "mock-jwt-token",
    });

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ symbols: [] }),
    } as any);

    const store = useWatchlistStore.getState();
    await store.syncFromServer();

    expect(useWatchlistStore.getState().symbols).toEqual([]);
    expect(useWatchlistStore.getState().isSynced).toBe(true);
  });
});
