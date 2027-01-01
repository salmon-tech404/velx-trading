import { create } from "zustand";
import { safeGet, safeSet } from "@/lib/storage";
import { strategyLabApi } from "@/features/strategy-lab/services/strategyLabApi";

export interface TrackedTrade {
  id: string;
  symbol: string;
  side?: "BUY" | "SELL";
  direction: "LONG" | "SHORT";
  entryPrice: number;
  currentPrice?: number;
  exitPrice?: number;
  closePrice?: number;
  stopLoss?: number;
  tp1?: number;
  tp2?: number;
  tp3?: number;
  pnl?: number;
  pnlPct?: number;
  realizedPnlUsd?: number;
  realizedPnlPct?: number;
  marginUsd: number;
  leverage?: number;
  positionSizeCoins?: number;
  sizeUsd?: number;
  notes?: string;
  openedAt: number;
  closedAt?: number;
  entryTime?: string;
  exitTime?: string;
  status: "OPEN" | "CLOSED_TP" | "CLOSED_SL" | "CLOSED_MANUAL" | string;
  closeReason?: string;
  // Quant Telemetry Snapshot at entry & exit (López de Prado & Perry Kaufman)
  marketScore?: number;
  marketRegime?: string;
  kaufmanEr?: number;
  marketBreadthPct?: number;
  takerBuyPct?: number;
  rsi?: number;
  zScore?: number;
  atrPct?: number;
  barrierHit?: "UPPER_TP" | "LOWER_SL" | "VERTICAL_TIME" | "MANUAL" | string;
  holdMinutes?: number;
}

export interface TrackerState {
  activeTrades: TrackedTrade[];
  closedTrades: TrackedTrade[];
  addTrade: (trade: Partial<TrackedTrade> & { symbol: string; direction: "LONG" | "SHORT"; entryPrice: number }) => void;
  closeTrade: (id: string, exitPrice: number, status: string) => void;
  recordManualClosedTrade: (trade: Partial<TrackedTrade> & { symbol: string; direction: "LONG" | "SHORT"; entryPrice: number }) => void;
  initClosedTrades: (trades: TrackedTrade[]) => void;
  closeAllActiveTrades: () => void;
  clearHistory: () => Promise<void>;
  deleteTrade: (id: string) => Promise<void>;
}

export const useTrackerStore = create<TrackerState>((set, get) => ({
  activeTrades: safeGet<TrackedTrade[]>("qa-active-trades", []) || [],
  closedTrades: (safeGet<TrackedTrade[]>("qa-closed-trades", []) || []).filter(
    (t) => !(t.closeReason === "MANUAL_CLOSE_ALL" && (t.realizedPnlUsd === 0 || t.pnl === 0) && t.entryPrice === (t.closePrice || t.exitPrice))
  ),
  addTrade: (trade) => {
    const fullTrade: TrackedTrade = {
      id: trade.id || `TR-${Date.now()}-${trade.symbol}`,
      openedAt: trade.openedAt || Date.now(),
      entryTime: trade.entryTime || new Date().toLocaleTimeString(),
      status: "OPEN",
      marginUsd: trade.marginUsd || 50,
      ...trade
    };
    const next = [fullTrade, ...get().activeTrades];
    safeSet("qa-active-trades", next);
    set({ activeTrades: next });
  },
  closeTrade: (id, exitPrice, status) => {
    const current = get().activeTrades;
    const target = current.find((t) => t.id === id || t.symbol === id);
    if (!target) return;
    const pnlPct = ((exitPrice - target.entryPrice) / target.entryPrice) * (target.direction === "LONG" ? 1 : -1) * (target.leverage || 1) * 100;
    const pnl = ((target.marginUsd || target.sizeUsd || 100) * pnlPct) / 100;
    const closed: TrackedTrade = {
      ...target,
      exitPrice,
      closePrice: exitPrice,
      pnl: Number(pnl.toFixed(2)),
      pnlPct: Number(pnlPct.toFixed(2)),
      realizedPnlUsd: Number(pnl.toFixed(2)),
      realizedPnlPct: Number(pnlPct.toFixed(2)),
      status,
      closeReason: status,
      closedAt: Date.now(),
      exitTime: new Date().toLocaleTimeString()
    };
    const nextActive = current.filter((t) => t.id !== target.id);
    const nextClosed = [closed, ...get().closedTrades.filter((t) => t.id !== closed.id)];
    safeSet("qa-active-trades", nextActive);
    safeSet("qa-closed-trades", nextClosed);
    set({ activeTrades: nextActive, closedTrades: nextClosed });
    strategyLabApi.syncTrades([closed]).catch(() => {});
  },
  recordManualClosedTrade: (trade) => {
    const id = trade.id || `TR-${Date.now()}-${trade.symbol}`;
    const exitPrice = trade.exitPrice ?? trade.closePrice ?? trade.entryPrice;
    const lev = trade.leverage || 10;
    const margin = trade.marginUsd || trade.sizeUsd || 50;
    const pnlPct = trade.realizedPnlPct ?? trade.pnlPct ?? (((exitPrice - trade.entryPrice) / trade.entryPrice) * (trade.direction === "LONG" ? 1 : -1) * lev * 100);
    const pnlUsd = trade.realizedPnlUsd ?? trade.pnl ?? ((margin * pnlPct) / 100);

    const closed: TrackedTrade = {
      openedAt: Date.now(),
      closedAt: Date.now(),
      entryTime: new Date().toLocaleTimeString(),
      exitTime: new Date().toLocaleTimeString(),
      status: "MANUAL",
      closeReason: "MANUAL",
      ...trade,
      id,
      exitPrice,
      closePrice: exitPrice,
      marginUsd: margin,
      leverage: lev,
      pnl: Number(pnlUsd.toFixed(2)),
      pnlPct: Number(pnlPct.toFixed(2)),
      realizedPnlUsd: Number(pnlUsd.toFixed(2)),
      realizedPnlPct: Number(pnlPct.toFixed(2)),
    };

    const nextActive = get().activeTrades.filter((t) => t.id !== id && t.symbol !== trade.symbol);
    const nextClosed = [closed, ...get().closedTrades.filter((t) => t.id !== id)];
    safeSet("qa-active-trades", nextActive);
    safeSet("qa-closed-trades", nextClosed);
    set({ activeTrades: nextActive, closedTrades: nextClosed });
    strategyLabApi.syncTrades([closed]).catch(() => {});
  },
  initClosedTrades: (trades) => {
    if (!trades || trades.length === 0) return;
    const existing = get().closedTrades;
    const existingIds = new Set(existing.map((t) => t.id));
    const newItems = trades.filter((t) => !existingIds.has(t.id));
    if (newItems.length === 0) return;
    const merged = [...existing, ...newItems];
    safeSet("qa-closed-trades", merged);
    set({ closedTrades: merged });
  },
  closeAllActiveTrades: () => {
    safeSet("qa-active-trades", []);
    set({ activeTrades: [] });
  },
  clearHistory: async () => {
    safeSet("qa-closed-trades", []);
    set({ closedTrades: [] });
    try {
      await strategyLabApi.clearTrades();
    } catch (err) {
      console.warn("Failed to clear backend trades:", err);
    }
  },
  deleteTrade: async (id) => {
    const nextClosed = get().closedTrades.filter((t) => t.id !== id);
    safeSet("qa-closed-trades", nextClosed);
    set({ closedTrades: nextClosed });
    try {
      await strategyLabApi.clearTrades(undefined, id);
    } catch (err) {
      console.warn("Failed to delete backend trade:", err);
    }
  }
}));
