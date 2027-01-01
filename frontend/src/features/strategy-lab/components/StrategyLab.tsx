import { useState, useEffect } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Terminal,
  Copy,
  Download,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  Sparkles,
  History,
  SlidersHorizontal,
} from "lucide-react";
import { useTrackerStore } from "@/lib/trackerStore";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { toast } from "sonner";
import { StrategyAnalysisModal } from "./StrategyAnalysisModal";
import { StrategyHistoryDrawer } from "./StrategyHistoryDrawer";
import { strategyLabApi, type TraderOption } from "../services/strategyLabApi";

export function StrategyLab() {
  const { t } = useTranslation();
  const { isSystemActive } = useBinanceFuturesStore();
  const { closedTrades, clearHistory, initClosedTrades } = useTrackerStore();

  const [filterType, setFilterType] = useState<"ALL" | "WIN" | "LOSS">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);

  // AI Analysis Modal & History Drawer state
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [selectedTradeIds, setSelectedTradeIds] = useState<Set<string>>(new Set());

  // Admin trader picker: which account's history is on screen.
  const [traders, setTraders] = useState<TraderOption[]>([]);
  const [selectedTraderId, setSelectedTraderId] = useState<string>("");
  const [traderTrades, setTraderTrades] = useState<any[] | null>(null);

  // Hydrate initial closed trades from backend if local store is empty
  useEffect(() => {
    if (closedTrades.length === 0) {
      strategyLabApi.getTrades(100)
        .then((res) => {
          if (res && res.trades && res.trades.length > 0) {
            initClosedTrades(res.trades);
          }
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    strategyLabApi
      .getTraders()
      .then((res) => setTraders(res?.traders || []))
      .catch(() => setTraders([]));
  }, []);

  // Switching account replaces the whole view; histories are never merged.
  useEffect(() => {
    if (!selectedTraderId) {
      setTraderTrades(null);
      return;
    }
    let cancelled = false;
    strategyLabApi
      .getTrades(100, selectedTraderId)
      .then((res) => {
        if (!cancelled) setTraderTrades(res?.trades || []);
      })
      .catch(() => {
        if (!cancelled) setTraderTrades([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTraderId]);

  // Automatically sync closed trades to backend for MCP tools
  useEffect(() => {
    if (closedTrades.length > 0) {
      strategyLabApi.syncTrades(closedTrades).catch(() => {
        // Silent catch for dev mode
      });
    }
  }, [closedTrades]);

  // Source of truth for the table: the picked account, else this admin's own log.
  const sourceTrades = traderTrades !== null ? traderTrades : closedTrades;

  // Filter closed trades
  const filteredTrades = sourceTrades.filter((t) => {
    const pnl = t.realizedPnlUsd || t.pnl || 0;
    if (filterType === "WIN" && pnl <= 0) return false;
    if (filterType === "LOSS" && pnl >= 0) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchSym = t.symbol.toLowerCase().includes(q);
      const matchReason = (t.closeReason || "").toLowerCase().includes(q);
      const matchNotes = (t.notes || "").toLowerCase().includes(q);
      const matchDir = t.direction.toLowerCase().includes(q);
      if (!matchSym && !matchReason && !matchNotes && !matchDir) return false;
    }
    return true;
  });

  const totalWins = sourceTrades.filter((t) => (t.realizedPnlUsd || t.pnl || 0) > 0).length;
  const totalLosses = sourceTrades.filter((t) => (t.realizedPnlUsd || t.pnl || 0) < 0).length;
  const winRate = sourceTrades.length > 0 ? Math.round((totalWins / sourceTrades.length) * 100) : 0;
  const totalPnlUsd = sourceTrades.reduce((acc, t) => acc + (t.realizedPnlUsd || t.pnl || 0), 0);

  // Format single-line timestamp: YYYY-MM-DD HH:mm:ss
  const formatTimestamp = (ts?: number) => {
    if (!ts) return "N/A";
    const d = new Date(ts);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
  };

  // Export full closed trades in dense SINGLE-LINE log format with Full Quant Telemetry for LLM
  const handleCopyClosedTradesForAI = () => {
    if (closedTrades.length === 0) {
      toast.info(t("strategyLab.toastNoTrades"));
      return;
    }

    let totalWinPnl = 0;
    let totalLossPnl = 0;
    let totalHoldMin = 0;

    closedTrades.forEach((t) => {
      const p = t.realizedPnlUsd || t.pnl || 0;
      if (p > 0) totalWinPnl += p;
      else totalLossPnl += Math.abs(p);
      const hold = t.openedAt && t.closedAt ? Math.max(1, Math.round((t.closedAt - t.openedAt) / 60000)) : (t.holdMinutes || 1);
      totalHoldMin += hold;
    });

    const profitFactor = totalLossPnl > 0 ? (totalWinPnl / totalLossPnl).toFixed(2) : "N/A (No Losses)";
    const avgHoldMin = Math.round(totalHoldMin / closedTrades.length);

    const reportLines = [
      `=== [VELTRIX QUANT AI LAB] INSTITUTIONAL QUANT TELEMETRY LOG (${closedTrades.length} TRADES) ===`,
      `Exported: ${new Date().toISOString()} | WinRate: ${winRate}% (${totalWins}W / ${totalLosses}L) | Net PnL: ${totalPnlUsd >= 0 ? "+" : ""}$${totalPnlUsd.toFixed(2)} USDT | Profit Factor: ${profitFactor} | Avg Hold: ${avgHoldMin}m`,
      `Framework References: Marcos López de Prado (Triple Barrier & Meta-Labeling), Perry Kaufman (ER Adaptive), Dr. Ernest Chan (Mean Reversion Half-Life)`,
      `================================================================================`,
    ];

    closedTrades.forEach((t, idx) => {
      const pnl = t.realizedPnlUsd || t.pnl || 0;
      const roi = t.realizedPnlPct || t.pnlPct || 0;
      const tsClose = formatTimestamp(t.closedAt);
      const tsOpen = formatTimestamp(t.openedAt);
      const holdMin = t.openedAt && t.closedAt ? Math.max(1, Math.round((t.closedAt - t.openedAt) / 60000)) : (t.holdMinutes || 1);
      const exitP = t.closePrice || t.exitPrice || t.entryPrice;
      const barrier = t.barrierHit || (pnl > 0 ? "UPPER_TP" : "LOWER_SL");
      const regime = t.marketRegime || "N/A";
      const score = t.marketScore || "N/A";
      const er = t.kaufmanEr !== undefined ? t.kaufmanEr : "N/A";
      const breadth = t.marketBreadthPct !== undefined ? `${t.marketBreadthPct}%` : "N/A";
      const takerBuy = t.takerBuyPct !== undefined ? `${t.takerBuyPct}%` : "N/A";
      const rsi = t.rsi !== undefined ? t.rsi : "N/A";
      const zScore = t.zScore !== undefined ? t.zScore : "N/A";

      // ULTRA-DENSE INSTITUTIONAL QUANT LINE FOR LLM / MACHINE LEARNING
      reportLines.push(
        `[${tsClose}] #${idx + 1} ${t.symbol} | ${t.direction} ${t.leverage || 10}x | In: $${t.entryPrice} -> Out: $${exitP} | PnL: ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)} (${roi >= 0 ? "+" : ""}${roi.toFixed(2)}% ROI) | Dur: ${holdMin}m (${tsOpen.slice(11)}->${tsClose.slice(11)}) | Barrier: [${barrier}] ${t.closeReason || t.status || "MANUAL"} | Regime: ${regime} (${score} pts) | Breadth: ${breadth} | TakerBuy: ${takerBuy} | Kaufman_ER: ${er} | RSI: ${rsi} | ZScore: ${zScore} | Margin: $${t.marginUsd || 50} | SL: $${t.stopLoss || "N/A"} | TP1: $${t.tp1 || "N/A"} | Strategy: ${t.notes || "Scalping 5m"}`
      );
    });

    reportLines.push(`================================================================================`);
    reportLines.push(`INSTRUCTIONS FOR QUANT AI AGENT (Deep Attribution & Optimization):`);
    reportLines.push(`1. Analyze Win/Loss Patterns vs Market Regime (Score, ER, Breadth, Taker Buy Flow).`);
    reportLines.push(`2. Identify False Positive Triggers (e.g. Longs entered during Extreme Fear / Low ER).`);
    reportLines.push(`3. Evaluate Barrier Efficiency (Upper TP vs Lower SL vs Vertical Time Barrier Timeout).`);
    reportLines.push(`4. Propose concrete parameter modifications to boost Win Rate and Profit Factor.`);

    const fullText = reportLines.join("\n");
    navigator.clipboard.writeText(fullText);
    toast.success(t("strategyLab.toastCopiedAi"));
  };

  const handleDownloadTxt = () => {
    if (closedTrades.length === 0) {
      toast.info(t("strategyLab.toastNoTrades"));
      return;
    }
    const reportLines = closedTrades.map((t, idx) => {
      const pnl = t.realizedPnlUsd || t.pnl || 0;
      const roi = t.realizedPnlPct || t.pnlPct || 0;
      const tsClose = formatTimestamp(t.closedAt);
      const holdMin = t.openedAt && t.closedAt ? Math.max(1, Math.round((t.closedAt - t.openedAt) / 60000)) : (t.holdMinutes || 1);
      const exitP = t.closePrice || t.exitPrice || t.entryPrice;
      const barrier = t.barrierHit || (pnl > 0 ? "UPPER_TP" : "LOWER_SL");
      return `[${tsClose}] #${idx + 1} ${t.symbol} | ${t.direction} ${t.leverage || 10}x | In: $${t.entryPrice} -> Out: $${exitP} | PnL: ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)} (${roi.toFixed(2)}%) | Dur: ${holdMin}m | Barrier: [${barrier}] ${t.closeReason} | Regime: ${t.marketRegime || "N/A"} (${t.marketScore || "N/A"} pts) | ER: ${t.kaufmanEr || "N/A"} | RSI: ${t.rsi || "N/A"} | ZScore: ${t.zScore || "N/A"}`;
    });
    const blob = new Blob([reportLines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `strategy_lab_quant_telemetry_${new Date().toISOString().slice(0, 10)}.log`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("strategyLab.toastDownloaded"));
  };

  const handleToggleSelectAll = () => {
    if (selectedTradeIds.size === filteredTrades.length && filteredTrades.length > 0) {
      setSelectedTradeIds(new Set());
    } else {
      setSelectedTradeIds(new Set(filteredTrades.map((t) => t.id)));
    }
  };

  const handleToggleTrade = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(selectedTradeIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedTradeIds(next);
  };

  const selectedTradesList = closedTrades.filter((t) => selectedTradeIds.has(t.id));

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col bg-background text-foreground select-none overflow-hidden font-sans">
      {/* Constrained Max-Width Centered Container */}
      <div className="max-w-[1600px] mx-auto w-full h-full flex flex-col p-3 sm:p-4 space-y-3 min-h-0 overflow-hidden">
        {/* ========================================================================= */}
        {/* 1. TOP HEADER & PERFORMANCE STATS */}
        {/* ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card/90 backdrop-blur-md p-4 rounded-card-lg border border-border shadow-subtle shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-pill bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30 flex items-center justify-center shadow-subtle shrink-0">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-foreground flex items-center gap-2">
                {t("strategyLab.title")}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-xs font-bold bg-financial-up/10 text-financial-up border border-financial-up/25">
                <span className="w-1.5 h-1.5 rounded-full bg-financial-up animate-pulse" />
                {isSystemActive ? t("strategyLab.autoLogging") : t("strategyLab.paused")}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("strategyLab.singleLineLogDesc")}
            </p>
          </div>
        </div>

        {/* Trader scope picker: analysing one account at a time */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-2xs font-medium text-muted-foreground whitespace-nowrap">
            {t("strategyLab.traderScope", "Trader")}
          </span>
          <select
            value={selectedTraderId}
            onChange={(e) => setSelectedTraderId(e.target.value)}
            aria-label={t("strategyLab.traderScope", "Trader")}
            className="bg-background border border-border hover:border-brand-yellow/50 focus:border-brand-yellow rounded-pill px-3 py-1.5 text-xs font-medium text-foreground outline-none transition max-w-[240px]"
          >
            <option value="">{t("strategyLab.traderScopeSelf", "My own history")}</option>
            {traders.map((trader) => (
              <option key={trader.userId} value={trader.userId}>
                {trader.email} ({trader.tradeCount})
              </option>
            ))}
          </select>
        </div>

        {/* Aggregate Stats Terminal Badges */}
        <div className="flex items-center gap-2 text-xs tabular-nums shrink-0 whitespace-nowrap overflow-x-auto scrollbar-none">
          <div className="px-3.5 py-1.5 rounded-pill border border-border bg-background flex items-center gap-1.5 shadow-subtle">
            <span className="text-muted-foreground font-sans text-2xs font-medium">{t("strategyLab.closed")}</span>
            <span className="font-bold text-foreground tabular-nums">{closedTrades.length}</span>
          </div>

          <div className="px-3.5 py-1.5 rounded-pill border border-border bg-background flex items-center gap-1.5 shadow-subtle">
            <span className="text-muted-foreground font-sans text-2xs font-medium">{t("strategyLab.winRateLabel")}</span>
            <span className={`font-bold tabular-nums ${winRate >= 50 ? "text-financial-up" : "text-brand-yellow"}`}>
              {winRate}% ({totalWins}W/{totalLosses}L)
            </span>
          </div>

          <div className="px-3.5 py-1.5 rounded-pill border border-border bg-background flex items-center gap-1.5 shadow-subtle">
            <span className="text-muted-foreground font-sans text-2xs font-medium">{t("strategyLab.netProfit")}</span>
            <span className={`font-bold tabular-nums ${totalPnlUsd >= 0 ? "text-financial-up" : "text-financial-down"}`}>
              {totalPnlUsd >= 0 ? "+" : ""}${totalPnlUsd.toFixed(2)} USDT
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. FILTER & TERMINAL CONTROLS */}
      {/* ========================================================================= */}
      <div className="flex items-center justify-between gap-2.5 bg-card/60 px-3.5 py-2 rounded-card-md border border-border text-xs tabular-nums shrink-0 overflow-x-auto scrollbar-thin min-w-0">
        {/* Filter Buttons */}
        <div className="flex items-center gap-1.5 bg-card p-0.5 rounded-pill border border-border shrink-0">
          <button
            onClick={() => setFilterType("ALL")}
            className={`px-3 py-1 rounded-pill transition-all cursor-pointer flex items-center gap-1 text-xs font-bold whitespace-nowrap ${
              filterType === "ALL"
                ? "bg-brand-yellow text-black shadow-subtle"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>{t("strategyLab.all")}</span>
            <span className="opacity-80">({closedTrades.length})</span>
          </button>
          <button
            onClick={() => setFilterType("WIN")}
            className={`px-3 py-1 rounded-pill transition-all cursor-pointer flex items-center gap-1 text-xs font-bold whitespace-nowrap ${
              filterType === "WIN"
                ? "bg-financial-up text-white shadow-subtle"
                : "text-financial-up hover:bg-financial-up/10"
            }`}
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>{t("strategyLab.win")} ({totalWins})</span>
          </button>
          <button
            onClick={() => setFilterType("LOSS")}
            className={`px-3 py-1 rounded-pill transition-all cursor-pointer flex items-center gap-1 text-xs font-bold whitespace-nowrap ${
              filterType === "LOSS"
                ? "bg-financial-down text-white shadow-subtle"
                : "text-financial-down hover:bg-financial-down/10"
            }`}
          >
            <XCircle className="w-3 h-3" />
            <span>{t("strategyLab.loss")} ({totalLosses})</span>
          </button>
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder={t("strategyLab.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-pill border border-border bg-card focus:border-brand-yellow outline-none placeholder:text-muted-foreground text-foreground transition-all"
            />
          </div>

          {/* AI MCP Analysis Button */}
          <button
            onClick={() => setIsAnalysisModalOpen(true)}
            className="btn-pill-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-subtle whitespace-nowrap min-h-[32px]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t("strategyLab.runAiAnalysis")}</span>
            {selectedTradeIds.size > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-black/20 text-xs tabular-nums font-bold">
                {selectedTradeIds.size}
              </span>
            )}
          </button>

          {/* History Drawer Button */}
          <button
            onClick={() => setIsHistoryDrawerOpen(true)}
            title={t("strategyLab.reportHistory")}
            className="flex items-center gap-1 px-3 py-1.5 rounded-pill border border-border bg-card hover:bg-muted text-foreground transition cursor-pointer text-xs min-h-[32px] shadow-subtle"
          >
            <History className="w-3.5 h-3.5 text-brand-yellow" />
            <span className="hidden sm:inline">{t("strategyLab.reportHistory")}</span>
          </button>

          {/* Direct Quant Parameters Settings Shortcut */}
          <Link
            to="/settings?tab=strategy"
            title={t("strategyLab.quantSettings")}
            className="flex items-center gap-1 px-3 py-1.5 rounded-pill border border-border bg-card hover:bg-muted text-foreground transition cursor-pointer text-xs min-h-[32px] shadow-subtle"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="hidden sm:inline">{t("strategyLab.quantSettings")}</span>
          </Link>

          <button
            onClick={handleCopyClosedTradesForAI}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-brand-yellow text-black font-bold hover:bg-brand-yellow-hover transition cursor-pointer shadow-subtle whitespace-nowrap min-h-[32px]"
            title={t("strategyLab.copyAllLogs")}
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{t("strategyLab.copyAllLogs")}</span>
          </button>

          <button
            onClick={handleDownloadTxt}
            title={t("strategyLab.downloadLog")}
            aria-label={t("strategyLab.downloadLog")}
            className="p-1.5 rounded-pill border border-border bg-card hover:bg-muted text-foreground transition cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center shadow-subtle"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={async () => {
              try {
                await strategyLabApi.clearTrades(selectedTraderId || undefined);
                clearHistory();
                setTraderTrades([]);
                toast.info(t("strategyLab.toastTerminalCleared"));
              } catch (err: any) {
                toast.error(err?.message || "Failed to clear trades");
              }
            }}
            title={t("strategyLab.clearTerminal")}
            aria-label={t("strategyLab.clearTerminal")}
            className="p-1.5 rounded-pill border border-border bg-card hover:bg-financial-down/15 hover:text-financial-down text-muted-foreground transition cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center shadow-subtle"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. TERMINAL (CMD) LOG WINDOW — 1 LINE PER TRADE */}
      {/* ========================================================================= */}
      <div className="flex-1 rounded-card-md border border-border bg-card/90 text-foreground text-xs flex flex-col shadow-inner overflow-hidden min-h-0">
        {/* Terminal Title Bar */}
        <div className="px-3.5 py-2 bg-card border-b border-border flex items-center justify-between text-xs text-muted-foreground select-none shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-financial-down" />
            <span className="w-2.5 h-2.5 rounded-full bg-brand-yellow" />
            <span className="w-2.5 h-2.5 rounded-full bg-financial-up" />
            <span className="ml-2 font-bold text-foreground">veltrix-trading@quant-engine: ~/strategy-lab/closed-trades.log</span>
          </div>
          <div className="flex items-center gap-3 text-xs whitespace-nowrap">
            <span>{t("strategyLab.formatUtf8")}</span>
            <span className="px-2 py-0.5 rounded-pill bg-background border border-border text-foreground font-bold">{t("strategyLab.linesCount", { count: filteredTrades.length })}</span>
          </div>
        </div>

        {/* Terminal Unified Horizontal & Vertical Scroll Container */}
        <div className="flex-1 overflow-auto min-h-0">
          <div className="min-w-[950px] flex flex-col min-h-full">
            {/* Terminal Column Headers (Sticky Top) */}
            <div className="sticky top-0 z-10 px-3 py-2 bg-background border-b border-border text-xs text-muted-foreground font-semibold grid grid-cols-12 gap-2 select-none items-center shrink-0 whitespace-nowrap">
              <div className="col-span-2 flex items-center gap-2 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={selectedTradeIds.size === filteredTrades.length && filteredTrades.length > 0}
                  onChange={handleToggleSelectAll}
                  className="rounded border-border bg-card text-brand-yellow focus:ring-0 cursor-pointer w-3.5 h-3.5"
                  title={t("strategyLab.selectAll")}
                />
                <span>{t("strategyLab.colTime")}</span>
              </div>
              <div className="col-span-2 whitespace-nowrap">{t("strategyLab.colPairPosition")}</div>
              <div className="col-span-3 whitespace-nowrap">{t("strategyLab.colEntryExit")}</div>
              <div className="col-span-2 text-right whitespace-nowrap">{t("strategyLab.colPnlRoi")}</div>
              <div className="col-span-3 text-left pl-2 whitespace-nowrap">{t("strategyLab.colSetupReason")}</div>
            </div>

            {/* Terminal Log Lines Body */}
            <div className="p-2 divide-y divide-border/40 space-y-0.5 flex-1">
              {filteredTrades.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-muted-foreground py-16 space-y-2 px-4">
                  <p className="text-muted-foreground font-bold">&gt; {t("strategyLab.noClosedTrades")}</p>
                  <p className="text-xs text-muted-foreground/70 max-w-md text-center">
                    {t("strategyLab.noClosedTradesHint")}
                  </p>
                </div>
              ) : (
            filteredTrades.map((trade, idx) => {
              const pnl = trade.realizedPnlUsd || trade.pnl || 0;
              const roi = trade.realizedPnlPct || trade.pnlPct || 0;
              const isWin = pnl > 0;
              const isLong = trade.direction === "LONG";
              const tsClose = formatTimestamp(trade.closedAt);
              const holdMin = trade.openedAt && trade.closedAt ? Math.max(1, Math.round((trade.closedAt - trade.openedAt) / 60000)) : 1;
              const exitP = trade.closePrice || trade.exitPrice || trade.entryPrice;
              const isSelected = selectedTradeId === trade.id;
              const isChecked = selectedTradeIds.has(trade.id);

              return (
                <div
                  key={trade.id || `log-${idx}`}
                  onClick={() => setSelectedTradeId(isSelected ? null : (trade.id || `log-${idx}`))}
                  className={`grid grid-cols-12 gap-2 items-center px-2 py-1.5 rounded-pill hover:bg-muted/50 transition-colors cursor-pointer text-xs leading-tight tabular-nums min-w-[950px] whitespace-nowrap ${
                    isSelected ? "bg-brand-yellow/10 ring-1 ring-brand-yellow/50" : isChecked ? "bg-card" : ""
                  }`}
                >
                  {/* 1. Checkbox & Timestamp */}
                  <div className="col-span-2 text-muted-foreground font-normal truncate flex items-center gap-2 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onClick={(e) => handleToggleTrade(trade.id, e)}
                      onChange={() => {}}
                      className="rounded border-border bg-card text-brand-yellow focus:ring-0 cursor-pointer w-3.5 h-3.5"
                    />
                    <span className="text-muted-foreground font-bold">[{idx + 1}]</span>
                    <span>{tsClose}</span>
                  </div>

                  {/* 2. Symbol & Side */}
                  <div className="col-span-2 flex items-center gap-1.5 truncate whitespace-nowrap">
                    <span className="font-extrabold text-foreground tracking-tight">{trade.symbol}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-pill text-2xs font-bold whitespace-nowrap ${
                        isLong
                          ? "bg-financial-up/15 text-financial-up border border-financial-up/30"
                          : "bg-financial-down/15 text-financial-down border border-financial-down/30"
                      }`}
                    >
                      {isLong ? "Long" : "Short"} {trade.leverage || 10}x
                    </span>
                    <span
                      className={`px-1.5 py-0.2 rounded-pill text-2xs font-bold whitespace-nowrap ${
                        isWin ? "bg-financial-up/20 text-financial-up" : "bg-financial-down/20 text-financial-down"
                      }`}
                    >
                      {isWin ? t("strategyLab.winBadge") : t("strategyLab.lossBadge")}
                    </span>
                  </div>

                  {/* 3. Entry -> Exit Price & Duration */}
                  <div className="col-span-3 text-muted-foreground truncate flex items-center gap-1 whitespace-nowrap">
                    <span className="text-muted-foreground/70">In:</span>
                    <span className="text-foreground font-semibold tabular-nums">${trade.entryPrice}</span>
                    <span className="text-muted-foreground/70">→ Out:</span>
                    <span className="text-foreground font-semibold tabular-nums">${exitP}</span>
                    <span className="text-2xs text-muted-foreground/70 ml-1">({holdMin}m)</span>
                  </div>

                  {/* 4. Realized PnL & ROI */}
                  <div className="col-span-2 text-right font-bold truncate tabular-nums whitespace-nowrap">
                    <span className={isWin ? "text-financial-up" : "text-financial-down"}>
                      {pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} USDT ({roi >= 0 ? "+" : ""}{roi.toFixed(2)}%)
                    </span>
                  </div>

                  {/* 5. Setup & Exit Reason */}
                  <div className="col-span-3 text-left pl-2 truncate flex items-center justify-between gap-1 text-xs whitespace-nowrap">
                    <span className="text-brand-yellow font-medium truncate" title={trade.notes}>
                      {trade.notes || "Score 75 [Trend Flow]"}
                    </span>
                    <span className="px-2 py-0.5 rounded-pill bg-background text-muted-foreground text-2xs shrink-0 border border-border whitespace-nowrap">
                      {trade.closeReason || trade.status || t("strategyLab.manual")}
                    </span>
                  </div>
                </div>
              );
            })
          )}
            </div>
          </div>
        </div>

        {/* Terminal Prompt Footer */}
        <div className="px-3.5 py-2 bg-card border-t border-border flex items-center justify-between text-xs text-muted-foreground select-none shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-financial-up font-bold">&gt;</span>
            <span className="text-foreground font-bold">{t("strategyLab.system")}</span>
            <span className="text-muted-foreground">{t("strategyLab.promptFooter", { count: filteredTrades.length })}</span>
            <span className="w-1.5 h-3.5 bg-financial-up inline-block animate-pulse ml-1" />
          </div>
          <div className="text-xs text-muted-foreground">
            {selectedTradeIds.size > 0
              ? t("strategyLab.selectPrompt", { count: selectedTradeIds.size })
              : t("strategyLab.selectPromptDefault")}
          </div>
        </div>
      </div>
      </div>

      {/* AI Post-Mortem Analysis Modal */}
      <StrategyAnalysisModal
        isOpen={isAnalysisModalOpen}
        onClose={() => setIsAnalysisModalOpen(false)}
        allTrades={closedTrades}
        selectedTrades={selectedTradesList}
      />

      {/* Analysis History Drawer */}
      <StrategyHistoryDrawer
        isOpen={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
      />
    </div>
  );
}
