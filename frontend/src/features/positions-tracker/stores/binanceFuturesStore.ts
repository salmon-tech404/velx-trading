import { create } from "zustand";
import { safeGet, safeSet, safeSessionGet, safeSessionSet } from "@/lib/storage";
import { authHeaders } from "@/lib/apiAuth";
import { botLogger, sendTerminalLog } from "@/lib/botLogger";
import { isCryptoPerpetual } from "@/lib/cryptoSymbols";

export interface BinanceFuturesPosition {
  symbol: string;
  side: "BUY" | "SELL";
  direction: "LONG" | "SHORT";
  size: number;
  positionAmt: number | string;
  entryPrice: number;
  markPrice: number;
  unrealizedPnl: number;
  unRealizedProfit?: number;
  percentagePnl: number;
  leverage: number;
  liquidationPrice?: number;
}

export interface PlaceOrderParams {
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  stopLoss?: number;
  takeProfit?: number;
  leverage?: number;
}

export interface AccountModeConfig {
  apiKey: string;
  apiSecret: string;
  isConfigured: boolean;
  liveBalance: number;
  availableBalance: number;
}

export interface OrderPlacementResult {
  success: boolean;
  avgPrice?: number;
  orderId?: string;
  error?: string;
}

export interface BinanceFuturesState {
  isConfigured: boolean;
  activeMode: "testnet" | "mainnet";
  apiKey: string;
  apiSecret: string;
  testnet: AccountModeConfig;
  mainnet: AccountModeConfig;
  autoTradingEnabled: boolean;
  enabled?: boolean;
  isSystemActive: boolean;
  marginPerTradeUsd: number;
  maxOpenPositions: number;
  defaultLeverage: number;
  minSetupScore: number;
  cooldownSeconds: number;
  maxConsecutiveLosses: number;
  lastTradeTimestamp: number;
  consecutiveLosses: number;
  circuitBreakerUntil: number;
  liveBalance: number;
  availableBalance: number;
  livePositions: BinanceFuturesPosition[];
  isWsConnected: boolean;

  toggleSystemActive: () => void;
  toggleAutoTrading: () => void;
  setActiveMode: (mode: "testnet" | "mainnet") => void;
  setCredentials: (arg1: string, arg2: string, arg3?: "testnet" | "mainnet" | string) => void;
  clearCredentials: (mode: "testnet" | "mainnet") => void;
  setAutoTradingConfig: (cfg: Partial<BinanceFuturesState> & { enabled?: boolean }) => void;
  syncServerKeyStatus: (keys: { testnet?: { configured?: boolean }; mainnet?: { configured?: boolean } } | null) => void;
  syncAccountData: () => Promise<boolean>;
  startUserDataStream: () => Promise<void>;
  stopUserDataStream: () => void;
  placeLiveOrder: (params: PlaceOrderParams | string, side?: "BUY" | "SELL", amountUsd?: number) => Promise<OrderPlacementResult | false>;
  closeLivePosition: (symbol: string) => Promise<boolean>;
  updateStopLoss: (symbol: string, stopPrice: number) => Promise<boolean>;
  fetchRealizedPnl: (symbol: string, startTime: number) => Promise<{ realizedPnl: number; recordCount: number } | null>;
  recordTradeResult: (isWin: boolean) => void;
}

// Module-level WebSocket singleton and keepalive interval
let activeWs: WebSocket | null = null;
let keepaliveTimer: any = null;
let currentListenKey: string | null = null;
let isConnecting = false;

export const useBinanceFuturesStore = create<BinanceFuturesState>((set, get) => ({
  isConfigured: false,
  activeMode: "testnet",
  apiKey: "",
  apiSecret: "",
  testnet: { apiKey: "", apiSecret: "", isConfigured: false, liveBalance: 0.0, availableBalance: 0.0 },
  mainnet: { apiKey: "", apiSecret: "", isConfigured: false, liveBalance: 0.0, availableBalance: 0.0 },
  autoTradingEnabled: safeSessionGet<boolean>("qa-auto-trade-session", false) ?? false,
  isSystemActive: true,
  marginPerTradeUsd: safeGet<number>("qa-margin-trade", 50) || 50,
  maxOpenPositions: safeGet<number>("qa-max-positions", 5) || 5,
  defaultLeverage: safeGet<number>("qa-default-leverage", 10) || 10,
  minSetupScore: safeGet<number>("qa-min-score", 75) || 75,
  cooldownSeconds: safeGet<number>("qa-cooldown-seconds", 60) || 60,
  maxConsecutiveLosses: safeGet<number>("qa-max-consec-losses", 3) || 3,
  lastTradeTimestamp: 0,
  consecutiveLosses: 0,
  circuitBreakerUntil: 0,
  liveBalance: 0.0,
  availableBalance: 0.0,
  livePositions: [],
  isWsConnected: false,

  syncServerKeyStatus: (keys) => {
    if (!keys) return;
    const testnetConfigured = Boolean(keys.testnet?.configured);
    const mainnetConfigured = Boolean(keys.mainnet?.configured);
    const currentMode = get().activeMode;
    const isCurrentConfigured = currentMode === "testnet" ? testnetConfigured : mainnetConfigured;

    set({
      isConfigured: isCurrentConfigured,
      testnet: {
        ...get().testnet,
        isConfigured: testnetConfigured,
      },
      mainnet: {
        ...get().mainnet,
        isConfigured: mainnetConfigured,
      },
    });
  },

  toggleSystemActive: () => {
    const next = !get().isSystemActive;
    set({ isSystemActive: next });
    if (!next) {
      get().stopUserDataStream();
    } else {
      const mode = get().activeMode;
      const modeConfig = mode === "testnet" ? get().testnet : get().mainnet;
      const isModeConfigured = Boolean(get().isConfigured || modeConfig.isConfigured || (modeConfig.apiKey && modeConfig.apiSecret));
      if (isModeConfigured) {
        get().syncAccountData();
        get().startUserDataStream();
      }
    }
  },
  toggleAutoTrading: () => {
    const next = !get().autoTradingEnabled;
    safeSessionSet("qa-auto-trade-session", next);
    safeSet("qa-auto-trade", next);
    set({ autoTradingEnabled: next, enabled: next });
    sendTerminalLog("BOT", `Auto Trading Bot state changed to: ${next ? "ON" : "OFF"}`);
    botLogger.info("BOT", `Auto Trading ${next ? "ENABLED" : "PAUSED"}`);
  },
  setActiveMode: (mode) => {
    const modeConfig = mode === "testnet" ? get().testnet : get().mainnet;
    const isModeConfigured = Boolean(modeConfig.isConfigured || (modeConfig.apiKey && modeConfig.apiSecret));
    set({ activeMode: mode, isConfigured: isModeConfigured });
    get().stopUserDataStream();
    if (isModeConfigured && get().isSystemActive) {
      get().syncAccountData();
      get().startUserDataStream();
    }
    sendTerminalLog("SETTINGS", `Switched to Binance Futures environment: ${mode.toUpperCase()}`);
  },
  setCredentials: (arg1, arg2, arg3) => {
    let mode: "testnet" | "mainnet" = "testnet";
    let key = "";
    let sec = "";

    if (arg3 === "testnet" || arg3 === "mainnet") {
      key = arg1; sec = arg2; mode = arg3;
    } else if (arg1 === "testnet" || arg1 === "mainnet") {
      mode = arg1; key = arg2; sec = (arg3 as string) || "";
    } else {
      key = arg1; sec = arg2; mode = get().activeMode;
    }

    const nextConfig = { apiKey: key, apiSecret: sec, isConfigured: Boolean(key && sec), liveBalance: 0.0, availableBalance: 0.0 };
    set({
      [mode]: nextConfig,
      apiKey: mode === get().activeMode ? key : get().apiKey,
      apiSecret: mode === get().activeMode ? sec : get().apiSecret,
      isConfigured: true
    });
    get().stopUserDataStream();
    get().syncAccountData();
    get().startUserDataStream();

    const maskedKey = key.length > 8 ? `${key.slice(0, 4)}...${key.slice(-4)}` : (key ? "******" : "(empty)");
    sendTerminalLog("SETTINGS", `Updated Binance API Key [${mode.toUpperCase()}]: ${maskedKey}`);
    sendTerminalLog("SETTINGS", `Updated Binance Secret Key [${mode.toUpperCase()}]: (Encrypted & Secured)`);
  },
  clearCredentials: (mode) => {
    const emptyConfig = { apiKey: "", apiSecret: "", isConfigured: false, liveBalance: 0.0, availableBalance: 0.0 };
    set({
      [mode]: emptyConfig,
      apiKey: mode === get().activeMode ? "" : get().apiKey,
      apiSecret: mode === get().activeMode ? "" : get().apiSecret,
    });
    get().stopUserDataStream();
    sendTerminalLog("SETTINGS", `Cleared Binance API Key & Secret Key [${mode.toUpperCase()}]`, "WARN");
  },
  setAutoTradingConfig: (cfg) => {
    const { enabled, ...rest } = cfg;
    if (typeof enabled === "boolean") {
      safeSessionSet("qa-auto-trade-session", enabled);
      safeSet("qa-auto-trade", enabled);
      set({ autoTradingEnabled: enabled, enabled, ...rest });
    } else {
      set({ ...rest });
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("qa-risk-config-updated", { detail: cfg }));
    }
  },
  recordTradeResult: (isWin) => {
    const state = get();
    if (isWin) {
      set({ consecutiveLosses: 0, circuitBreakerUntil: 0 });
    } else {
      const nextLosses = state.consecutiveLosses + 1;
      if (nextLosses >= state.maxConsecutiveLosses) {
        const pauseUntil = Date.now() + 30 * 60 * 1000;
        set({ consecutiveLosses: nextLosses, circuitBreakerUntil: pauseUntil });
        botLogger.warn("CIRCUIT BREAKER", `Hit threshold of ${nextLosses} consecutive losses. Auto-pausing trading 30 minutes to preserve capital!`);
      } else {
        set({ consecutiveLosses: nextLosses });
      }
    }
  },

  // 1. Initial One-Shot Sync (REST)
  syncAccountData: async (): Promise<boolean> => {
    const state = get();
    if (!state.isSystemActive) return false;
    const isTestnet = state.activeMode === "testnet";
    const creds = isTestnet ? state.testnet : state.mainnet;

    if (!creds.isConfigured && !creds.apiKey && !creds.apiSecret) {
      return false;
    }

    try {
      const balRes = await fetch("/api/futures/balance", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          apiKey: creds.apiKey || undefined,
          apiSecret: creds.apiSecret || undefined,
          isTestnet
        })
      });

      // If Backend is offline (502, 503) or waiting, silently wait without warning
      if (balRes.status === 502 || balRes.status === 503) {
        return false;
      }

      if (balRes.status === 400) {
        set({
          isConfigured: false,
          [isTestnet ? "testnet" : "mainnet"]: { ...creds, isConfigured: false }
        });
        return false;
      }

      if (balRes.ok) {
        const balData = await balRes.json();
        const liveBal = Number(balData.balance ?? 0.0);
        const availBal = Number(balData.availableBalance ?? 0.0);
        set({
          liveBalance: liveBal,
          availableBalance: availBal,
          [isTestnet ? "testnet" : "mainnet"]: {
            ...creds,
            liveBalance: liveBal,
            availableBalance: availBal
          }
        });
      }

      const posRes = await fetch("/api/futures/positions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          apiKey: creds.apiKey || undefined,
          apiSecret: creds.apiSecret || undefined,
          isTestnet
        })
      });

      if (posRes.status === 502 || posRes.status === 503) {
        return false;
      }

      if (posRes.status === 400) {
        set({
          isConfigured: false,
          [isTestnet ? "testnet" : "mainnet"]: { ...creds, isConfigured: false }
        });
        return false;
      }

      if (posRes.ok) {
        const posData = await posRes.json();
        const formatted: BinanceFuturesPosition[] = posData.map((p: any) => {
          const amt = Number(p.positionAmt);
          const entryP = Number(p.entryPrice);
          const markP = Number(p.markPrice);
          const lev = Number(p.leverage) || 1;
          const pnlPct = entryP > 0 ? (amt > 0 ? ((markP - entryP) / entryP) : ((entryP - markP) / entryP)) * lev * 100 : 0;
          return {
            symbol: p.symbol,
            side: amt > 0 ? "BUY" : "SELL",
            direction: amt > 0 ? "LONG" : "SHORT",
            size: Math.abs(amt),
            positionAmt: amt,
            entryPrice: entryP,
            markPrice: markP,
            unrealizedPnl: Number(p.unRealizedProfit ?? 0.0),
            unRealizedProfit: Number(p.unRealizedProfit ?? 0.0),
            percentagePnl: Number(pnlPct.toFixed(2)),
            leverage: lev,
            liquidationPrice: Number(p.liquidationPrice ?? 0.0)
          };
        });
        set({ livePositions: formatted });
      }
      return true;
    } catch {
      // Backend not yet reachable -> return false silently and retry gracefully
      return false;
    }
  },

  // 2. Real-Time User Data Stream (WebSocket Push)
  startUserDataStream: async () => {
    if (activeWs || isConnecting) return;
    const state = get();
    if (!state.isSystemActive) return;

    const isTestnet = state.activeMode === "testnet";
    const creds = isTestnet ? state.testnet : state.mainnet;

    if (!creds.isConfigured && !creds.apiKey && !creds.apiSecret) {
      return;
    }

    isConnecting = true;

    try {
      // Step A: Request ListenKey from Backend
      const res = await fetch("/api/futures/listen-key", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          apiKey: creds.apiKey || undefined,
          apiSecret: creds.apiSecret || undefined,
          isTestnet,
        })
      });

      if (!res.ok) {
        isConnecting = false;
        if (res.status === 400) {
          set({
            isConfigured: false,
            [isTestnet ? "testnet" : "mainnet"]: { ...creds, isConfigured: false }
          });
        }
        return;
      }

      const data = await res.json();
      currentListenKey = data.listenKey;
      const wsUrl = data.wsUrl;

      if (!wsUrl) {
        isConnecting = false;
        return;
      }

      // Step B: Open WebSocket connection to Binance Futures
      const ws = new WebSocket(wsUrl);
      activeWs = ws;

      ws.onopen = () => {
        isConnecting = false;
        set({ isWsConnected: true });
        botLogger.info("WS_STREAM", `Connected to Binance User Data Stream WebSocket (${isTestnet ? "Testnet" : "Mainnet"})!`);

        // Start 30-minute Keepalive timer
        if (keepaliveTimer) clearInterval(keepaliveTimer);
        keepaliveTimer = setInterval(async () => {
          if (!currentListenKey) return;
          try {
            await fetch("/api/futures/listen-key", {
              method: "PUT",
              headers: { "Content-Type": "application/json", ...authHeaders() },
              body: JSON.stringify({
                apiKey: creds.apiKey || undefined,
                apiSecret: creds.apiSecret || undefined,
                isTestnet,
                listenKey: currentListenKey,
              })
            });
          } catch (e) {
            console.warn("[UserDataStream] Keepalive ping failed:", e);
          }
        }, 30 * 60 * 1000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          const eventType = msg.e;

          // 1. Handle ACCOUNT_UPDATE (Real-Time Balance & Position updates)
          if (eventType === "ACCOUNT_UPDATE" && msg.a) {
            const acc = msg.a;

            // Update Balances
            if (Array.isArray(acc.B)) {
              const usdt = acc.B.find((b: any) => b.a === "USDT");
              if (usdt) {
                const wb = parseFloat(usdt.wb || "0");
                const cw = parseFloat(usdt.cw || "0");
                set({ liveBalance: wb, availableBalance: cw });
              }
            }

            // Update Positions
            if (Array.isArray(acc.P)) {
              set((prev) => {
                const currentPosMap = new Map(prev.livePositions.map((p) => [p.symbol, p]));
                acc.P.forEach((p: any) => {
                  const amt = parseFloat(p.pa || "0");
                  const sym = p.s;
                  if (Math.abs(amt) === 0) {
                    currentPosMap.delete(sym);
                  } else {
                    const entryP = parseFloat(p.ep || "0");
                    const unPnl = parseFloat(p.up || "0");
                    const existing = currentPosMap.get(sym);
                    const lev = existing?.leverage || 10;
                    currentPosMap.set(sym, {
                      symbol: sym,
                      side: amt > 0 ? "BUY" : "SELL",
                      direction: amt > 0 ? "LONG" : "SHORT",
                      size: Math.abs(amt),
                      positionAmt: amt,
                      entryPrice: entryP,
                      markPrice: existing?.markPrice || entryP,
                      unrealizedPnl: unPnl,
                      unRealizedProfit: unPnl,
                      percentagePnl: existing?.percentagePnl || 0,
                      leverage: lev,
                      liquidationPrice: existing?.liquidationPrice || 0,
                    });
                  }
                });
                return { livePositions: Array.from(currentPosMap.values()) };
              });
            }
          }

          // 2. Handle ORDER_TRADE_UPDATE (Real-Time Execution fills)
          if (eventType === "ORDER_TRADE_UPDATE" && msg.o) {
            const o = msg.o;
            if (o.X === "FILLED") {
              botLogger.trade(
                "WS_FILL",
                `[FILL REAL-TIME] ${o.S} ${o.s} (Qty: ${o.q} @ $${o.ap}) [Status: ${o.X}]`
              );
            }
          }
        } catch (err) {
          console.warn("[UserDataStream] Error parsing WS message:", err);
        }
      };

      ws.onerror = (err) => {
        console.warn("[UserDataStream] WebSocket error:", err);
      };

      ws.onclose = () => {
        if (activeWs !== ws) return;
        isConnecting = false;
        activeWs = null;
        set({ isWsConnected: false });
        if (keepaliveTimer) {
          clearInterval(keepaliveTimer);
          keepaliveTimer = null;
        }

        // Auto-reconnect after 5 seconds if system is still active
        if (get().isSystemActive) {
          setTimeout(() => {
            get().startUserDataStream();
          }, 5000);
        }
      };
    } catch (e) {
      isConnecting = false;
      console.warn("[UserDataStream] Connection exception:", e);
    }
  },

  stopUserDataStream: () => {
    if (keepaliveTimer) {
      clearInterval(keepaliveTimer);
      keepaliveTimer = null;
    }
    if (activeWs) {
      const socket = activeWs;
      activeWs = null;
      socket.close();
    }
    currentListenKey = null;
    isConnecting = false;
    set({ isWsConnected: false });
  },

  placeLiveOrder: async (params, side, _amountUsd) => {
    const state = get();
    const isTestnet = state.activeMode === "testnet";
    const creds = isTestnet ? state.testnet : state.mainnet;
    const now = Date.now();

    if (state.circuitBreakerUntil && now < state.circuitBreakerUntil) {
      const waitMin = Math.ceil((state.circuitBreakerUntil - now) / 60000);
      botLogger.warn("COOLDOWN", `[CIRCUIT BREAKER] Pausing trading due to consecutive losses. Resting ${waitMin} minutes.`);
      return false;
    }

    const elapsed = (now - (state.lastTradeTimestamp || 0)) / 1000;
    if (elapsed < state.cooldownSeconds) {
      const remain = Math.ceil(state.cooldownSeconds - elapsed);
      botLogger.warn("COOLDOWN", `[TRADE COOLDOWN] Resting between trades (${remain}s remaining). Guarding rate limits.`);
      return false;
    }

    if (state.livePositions.length >= state.maxOpenPositions) {
      botLogger.warn("RISK GUARD", `[POSITION LIMIT] Currently holding ${state.livePositions.length}/${state.maxOpenPositions} open positions. Max limit reached.`);
      return false;
    }

    const payload = typeof params === "string" ? {
      symbol: params,
      side: side || "BUY",
      quantity: 0.01,
      leverage: state.defaultLeverage
    } : params;

    if (!isCryptoPerpetual(payload.symbol)) {
      botLogger.warn("EXECUTION", `Chặn đặt lệnh cho ${payload.symbol}: Hệ thống chỉ hỗ trợ Crypto, không giao dịch tài sản TradFi / cổ phiếu.`);
      return false;
    }

    try {
      botLogger.trade("EXECUTION", `Submitting live order to Binance: ${payload.side} ${payload.symbol} (Qty: ${payload.quantity})...`);
      const res = await fetch("/api/futures/order", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          apiKey: creds.apiKey || undefined,
          apiSecret: creds.apiSecret || undefined,
          isTestnet,
          symbol: payload.symbol,
          side: payload.side,
          quantity: payload.quantity,
          stopLoss: payload.stopLoss,
          takeProfit: payload.takeProfit,
          leverage: payload.leverage || state.defaultLeverage
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ detail: "Order execution failed" }));
        botLogger.error("EXECUTION", `Binance rejected order: ${errData.detail || "Unknown error"}`);
        return false;
      }

      const result = await res.json();
      const mainOrderId = result.entryOrder?.orderId || result.order?.orderId || result.orderId || "N/A";
      const avgPrice = Number(result.avgPrice || result.entryPrice || result.entryOrder?.avgPrice || 0);
      botLogger.trade("EXECUTION", `Order filled on Binance: ${payload.side} ${payload.symbol}! Fill Price: $${avgPrice > 0 ? avgPrice : "Market"} | Order ID: ${mainOrderId}. Cooldown ${state.cooldownSeconds}s started.`);

      set({ lastTradeTimestamp: Date.now() });
      await get().syncAccountData();
      return {
        success: true,
        avgPrice: avgPrice > 0 ? avgPrice : undefined,
        orderId: String(mainOrderId),
      };
    } catch (err: any) {
      botLogger.error("EXECUTION", `Network error placing Binance order: ${err?.message || err}`);
      return false;
    }
  },

  closeLivePosition: async (symbol: string) => {
    const state = get();
    const isTestnet = state.activeMode === "testnet";
    const creds = isTestnet ? state.testnet : state.mainnet;

    try {
      botLogger.trade("EXECUTION", `Closing live position on Binance for ${symbol}...`);
      const res = await fetch("/api/futures/close-position", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          apiKey: creds.apiKey || undefined,
          apiSecret: creds.apiSecret || undefined,
          isTestnet,
          symbol
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ detail: "Close position failed" }));
        botLogger.error("EXECUTION", `Error closing position ${symbol}: ${errData.detail || "Unknown error"}`);
        return false;
      }

      botLogger.trade("EXECUTION", `Position successfully closed on Binance: ${symbol}!`);
      await get().syncAccountData();
      return true;
    } catch (err: any) {
      botLogger.error("EXECUTION", `Network error closing position ${symbol}: ${err?.message || err}`);
      return false;
    }
  },

  updateStopLoss: async (symbol: string, stopPrice: number) => {
    const state = get();
    const isTestnet = state.activeMode === "testnet";
    const creds = isTestnet ? state.testnet : state.mainnet;

    try {
      const res = await fetch("/api/futures/update-stop-loss", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          apiKey: creds.apiKey || undefined,
          apiSecret: creds.apiSecret || undefined,
          isTestnet,
          symbol,
          stopPrice
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ detail: "Update stop loss failed" }));
        botLogger.error("EXECUTION", `Error updating exchange stop loss for ${symbol}: ${errData.detail || "Unknown error"}`);
        return false;
      }

      return true;
    } catch (err: any) {
      botLogger.error("EXECUTION", `Network error updating stop loss for ${symbol}: ${err?.message || err}`);
      return false;
    }
  },

  fetchRealizedPnl: async (symbol: string, startTime: number) => {
    const state = get();
    const isTestnet = state.activeMode === "testnet";
    const creds = isTestnet ? state.testnet : state.mainnet;

    try {
      const res = await fetch("/api/futures/realized-pnl", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          apiKey: creds.apiKey || undefined,
          apiSecret: creds.apiSecret || undefined,
          isTestnet,
          symbol,
          startTime
        })
      });

      if (!res.ok) return null;
      const data = await res.json();
      if (typeof data.realizedPnl !== "number" || typeof data.recordCount !== "number") return null;
      return { realizedPnl: data.realizedPnl, recordCount: data.recordCount };
    } catch (err: any) {
      botLogger.error("EXECUTION", `Network error fetching realized PnL for ${symbol}: ${err?.message || err}`);
      return null;
    }
  }
}));

// Synchronize Risk & Auto-Trading parameters across multiple browser tabs in real-time
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (!e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue);
      if (e.key === "qa-min-score") {
        useBinanceFuturesStore.setState({ minSetupScore: Number(parsed) });
      } else if (e.key === "qa-margin-trade") {
        useBinanceFuturesStore.setState({ marginPerTradeUsd: Number(parsed) });
      } else if (e.key === "qa-default-leverage") {
        useBinanceFuturesStore.setState({ defaultLeverage: Number(parsed) });
      } else if (e.key === "qa-max-positions") {
        useBinanceFuturesStore.setState({ maxOpenPositions: Number(parsed) });
      } else if (e.key === "qa-cooldown-seconds") {
        useBinanceFuturesStore.setState({ cooldownSeconds: Number(parsed) });
      } else if (e.key === "qa-max-consec-losses") {
        useBinanceFuturesStore.setState({ maxConsecutiveLosses: Number(parsed) });
      }
    } catch {}
  });
}
