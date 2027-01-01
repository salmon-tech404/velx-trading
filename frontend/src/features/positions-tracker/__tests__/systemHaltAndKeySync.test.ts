import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { useBinanceFuturesStore } from "../stores/binanceFuturesStore";

describe("System Halt & Credential Guard Tests", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    // Reset store to unconfigured, active state
    useBinanceFuturesStore.setState({
      isConfigured: false,
      isSystemActive: true,
      activeMode: "testnet",
      apiKey: "",
      apiSecret: "",
      testnet: { apiKey: "", apiSecret: "", isConfigured: false, liveBalance: 0, availableBalance: 0 },
      mainnet: { apiKey: "", apiSecret: "", isConfigured: false, liveBalance: 0, availableBalance: 0 },
      isWsConnected: false,
    });
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("syncServerKeyStatus correctly updates isConfigured based on server response", () => {
    const store = useBinanceFuturesStore.getState();
    expect(store.isConfigured).toBe(false);

    // Simulate server returning configured: true for testnet
    store.syncServerKeyStatus({
      testnet: { configured: true },
      mainnet: { configured: false },
    });

    const updated = useBinanceFuturesStore.getState();
    expect(updated.isConfigured).toBe(true);
    expect(updated.testnet.isConfigured).toBe(true);
    expect(updated.mainnet.isConfigured).toBe(false);

    // Switching to mainnet switches isConfigured to mainnet's status (false)
    updated.setActiveMode("mainnet");
    const mainnetState = useBinanceFuturesStore.getState();
    expect(mainnetState.isConfigured).toBe(false);
  });

  it("startUserDataStream does NOT call /api/futures/listen-key when credentials are not configured", async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock;

    const store = useBinanceFuturesStore.getState();
    expect(store.isConfigured).toBe(false);

    await store.startUserDataStream();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("startUserDataStream does NOT call /api/futures/listen-key when system is OFF", async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock;

    useBinanceFuturesStore.setState({
      isConfigured: true,
      isSystemActive: false,
    });

    const store = useBinanceFuturesStore.getState();
    await store.startUserDataStream();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("syncAccountData does NOT call balance endpoint when system is OFF", async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock;

    useBinanceFuturesStore.setState({
      isConfigured: true,
      isSystemActive: false,
    });

    const store = useBinanceFuturesStore.getState();
    const result = await store.syncAccountData();

    expect(result).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("syncAccountData sets isConfigured to false upon receiving 400 credentials missing", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      status: 400,
      ok: false,
    });
    global.fetch = fetchMock;

    useBinanceFuturesStore.setState({
      isConfigured: true,
      isSystemActive: true,
      testnet: { apiKey: "", apiSecret: "", isConfigured: true, liveBalance: 0, availableBalance: 0 },
    });

    const store = useBinanceFuturesStore.getState();
    const result = await store.syncAccountData();

    expect(result).toBe(false);
    expect(useBinanceFuturesStore.getState().isConfigured).toBe(false);
    expect(useBinanceFuturesStore.getState().testnet.isConfigured).toBe(false);
  });
});
