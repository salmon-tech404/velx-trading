import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Search,
  Flame,
  Zap,
  Star,
  Plus,
  X,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  BarChart2,
  TrendingUp,
  AlertTriangle,
  Radio,
  Sparkles,
  ShieldCheck,
  Target,
  Power,
  Info,
} from "lucide-react";
import { fetchAllUsdtTickers, fetchKlinesMultiTimeframe, computeQuantSignals, type BinanceTicker } from "@/lib/binance";
import { useWatchlistStore } from "@/lib/watchlistStore";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { toast } from "sonner";

type FilterMode = "high_score" | "buy_signals" | "tp_signals" | "gainers" | "volume" | "all";

interface TokenSignalState {
  symbol: string;
  signal: "buy" | "sell" | "take_profit" | "neutral";
  score: number;
  quality: "STRONG" | "WATCH" | "IGNORE";
  reason: string;
  exitTier: 0 | 1 | 2 | 3 | 4;
  lastPrice: number;
}

export function Screener() {
  const { t } = useTranslation();
  const [tickers, setTickers] = useState<BinanceTicker[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<FilterMode>("high_score");
  const [searchFilter, setSearchFilter] = useState("");
  const [signalsMap, setSignalsMap] = useState<Record<string, TokenSignalState>>({});
  const [isScanning, setIsScanning] = useState(false);
  const [isTableHovered, setIsTableHovered] = useState(false);
  const frozenOrderRef = useRef<string[]>([]);

  // Watchlist autocomplete search state
  const [watchlistSearch, setWatchlistSearch] = useState("");
  const [isWatchlistSearching, setIsWatchlistSearching] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const { symbols: watchlist, addSymbol, removeSymbol, hasSymbol, syncFromServer } = useWatchlistStore();

  const tickersRef = useRef<BinanceTicker[]>([]);
  const watchlistRef = useRef<string[]>([]);
  const isScanningRef = useRef(false);
  const isCancelledRef = useRef(false);

  useEffect(() => {
    tickersRef.current = tickers;
  }, [tickers]);

  useEffect(() => {
    watchlistRef.current = watchlist;
  }, [watchlist]);

  // Pull the account's server-side watchlist once the page opens.
  useEffect(() => {
    syncFromServer();
  }, [syncFromServer]);
  const { isSystemActive, toggleSystemActive } = useBinanceFuturesStore();

  const handleToggleSystem = () => {
    toggleSystemActive();
    if (isSystemActive) {
      toast.error(t("dashboard.toast.systemOffSuccess"));
    } else {
      toast.success(t("dashboard.toast.systemOnSuccess"));
    }
  };

  // 1. Multi-Timeframe Quant Scanner (5m + 1h)
  const scanAllSignals = useCallback(async (customTickers?: BinanceTicker[]) => {
    const currentTickers = (customTickers && customTickers.length > 0) ? customTickers : tickersRef.current;
    if (!useBinanceFuturesStore.getState().isSystemActive || currentTickers.length === 0) return;
    if (isScanningRef.current) return;
    isScanningRef.current = true;
    setIsScanning(true);

    try {
      const topGainers = [...currentTickers].sort((a, b) => b.priceChangePercent - a.priceChangePercent).slice(0, 25).map((t) => t.symbol);
      const topVolume = [...currentTickers].sort((a, b) => b.quoteVolume - a.quoteVolume).slice(0, 15).map((t) => t.symbol);
      const uniqueSymbols = Array.from(new Set([...topGainers, ...topVolume, ...watchlistRef.current])).slice(0, 40);

      const results: Record<string, TokenSignalState> = {};
      const batchSize = 6;

      for (let i = 0; i < uniqueSymbols.length; i += batchSize) {
        if (!useBinanceFuturesStore.getState().isSystemActive || isCancelledRef.current) {
          break;
        }
        const batch = uniqueSymbols.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (sym) => {
            try {
              const { primaryBars, htfBars } = await fetchKlinesMultiTimeframe(sym, "5m", "1h", 60);
              if (primaryBars.length >= 20) {
                const quant = computeQuantSignals(primaryBars, htfBars);
                const lastSig = quant.signals.length > 0 ? quant.signals[quant.signals.length - 1] : null;
                results[sym] = {
                  symbol: sym,
                  signal: quant.currentSignal,
                  score: quant.currentSetupScore.totalScore,
                  quality: quant.currentSetupScore.quality,
                  reason: lastSig?.reason || (quant.efficiencyRatio > 0.35 ? "1H Trend + Volume Inflow" : "Range Accumulation"),
                  exitTier: quant.exitTier,
                  lastPrice: primaryBars[primaryBars.length - 1].close,
                };
              }
            } catch {
              // ignore error
            }
          })
        );
      }

      if (useBinanceFuturesStore.getState().isSystemActive && !isCancelledRef.current) {
        setSignalsMap((prev) => ({ ...prev, ...results }));
      }
    } finally {
      isScanningRef.current = false;
      setIsScanning(false);
    }
  }, []);

  // 2. Fetch Market 24hr Tickers & Scan Signals
  const refreshScreener = useCallback(async () => {
    if (!useBinanceFuturesStore.getState().isSystemActive) {
      setTickers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchAllUsdtTickers();
      if (!isCancelledRef.current) {
        setTickers(data);
        tickersRef.current = data;
        if (data.length > 0) {
          await scanAllSignals(data);
        }
      }
    } finally {
      if (!isCancelledRef.current) {
        setLoading(false);
      }
    }
  }, [scanAllSignals]);

  // Periodic 1-minute (60s) auto-reload while user stays on this page, or on initial mount
  useEffect(() => {
    isCancelledRef.current = false;
    if (!isSystemActive) {
      setTickers([]);
      setIsScanning(false);
      setLoading(false);
      return;
    }

    refreshScreener();
    const timer = window.setInterval(() => {
      refreshScreener();
    }, 60000);

    return () => {
      isCancelledRef.current = true;
      clearInterval(timer);
    };
  }, [isSystemActive, refreshScreener]);

  // 3. Filter and Sort Market Data
  const displayedTickers = useMemo(() => {
    let list = [...tickers];

    if (searchFilter.trim()) {
      const q = searchFilter.toUpperCase();
      list = list.filter((t) => t.symbol.includes(q) || t.baseAsset.includes(q));
    }

    if (filterMode === "high_score") {
      // Prioritize tokens with Setup Score >= 65
      list.sort((a, b) => {
        const scoreA = signalsMap[a.symbol]?.score ?? (a.priceChangePercent > 10 ? 70 : 40);
        const scoreB = signalsMap[b.symbol]?.score ?? (b.priceChangePercent > 10 ? 70 : 40);
        return scoreB - scoreA;
      });
    } else if (filterMode === "buy_signals") {
      list = list.filter((t) => signalsMap[t.symbol]?.signal === "buy" || t.priceChangePercent > 10);
      list.sort((a, b) => {
        const scoreA = signalsMap[a.symbol]?.score ?? 50;
        const scoreB = signalsMap[b.symbol]?.score ?? 50;
        return scoreB - scoreA;
      });
    } else if (filterMode === "tp_signals") {
      list = list.filter((t) => signalsMap[t.symbol]?.signal === "take_profit" || (signalsMap[t.symbol]?.exitTier ?? 0) >= 1 || t.priceChangePercent > 20);
      list.sort((a, b) => b.priceChangePercent - a.priceChangePercent);
    } else if (filterMode === "gainers") {
      list.sort((a, b) => b.priceChangePercent - a.priceChangePercent);
    } else if (filterMode === "volume") {
      list.sort((a, b) => b.quoteVolume - a.quoteVolume);
    }

    const top50 = list.slice(0, 50);

    // Freeze list row order while user is actively hovering or interacting with the table
    if (isTableHovered && frozenOrderRef.current.length > 0) {
      const symbolMap = new Map(top50.map((item) => [item.symbol, item]));
      const preserved: typeof top50 = [];
      for (const sym of frozenOrderRef.current) {
        const item = symbolMap.get(sym);
        if (item) {
          preserved.push(item);
          symbolMap.delete(sym);
        }
      }
      for (const remaining of symbolMap.values()) {
        preserved.push(remaining);
      }
      return preserved;
    }

    frozenOrderRef.current = top50.map((t) => t.symbol);
    return top50;
  }, [tickers, filterMode, searchFilter, signalsMap, isTableHovered]);

  const watchlistSearchResults = useMemo(() => {
    const q = watchlistSearch.trim().toUpperCase();
    if (!q) return [];
    return tickers
      .filter((tItem) => tItem.symbol.includes(q) || tItem.baseAsset.includes(q))
      .slice(0, 8);
  }, [tickers, watchlistSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsWatchlistSearching(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectWatchlistToken = (sym: string) => {
    addSymbol(sym);
    setWatchlistSearch("");
    setIsWatchlistSearching(false);
  };

  const handleAddWatchlist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!watchlistSearch.trim()) return;
    let s = watchlistSearch.trim().toUpperCase();
    if (!s.endsWith("USDT")) s += "USDT";
    addSymbol(s);
    setWatchlistSearch("");
    setIsWatchlistSearching(false);
  };

  const handleOpenChart = (sym: string) => {
    const clean = sym.toUpperCase().replace("$", "").replace(/USDT$/i, "");
    const tvUrl = `https://www.tradingview.com/chart/?symbol=BINANCE:${clean}USDT.P`;
    window.open(tvUrl, "_blank", "noopener,noreferrer");
  };

  const totalHighScoreCount = useMemo(() => {
    return Object.values(signalsMap).filter((s) => s.score >= 75).length;
  }, [signalsMap]);

  const totalBuyCount = useMemo(() => {
    return Object.values(signalsMap).filter((s) => s.signal === "buy").length;
  }, [signalsMap]);

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col bg-background text-foreground select-none overflow-hidden font-sans">
      {/* Constrained Max-Width Centered Container */}
      <div className="max-w-[1600px] mx-auto w-full h-full flex flex-col p-3 sm:p-4 space-y-3 min-h-0 overflow-hidden">
        {/* Unified Card Container */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row rounded-card-lg border border-border bg-card/40 overflow-hidden shadow-subtle">
          {/* ========================================================================= */}
          {/* LEFT SECTION: LIVE QUANT RADAR */}
          {/* ========================================================================= */}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            {/* Screener Header */}
            <div className="flex items-center justify-between gap-3 p-3 border-b border-border bg-card/60 backdrop-blur shrink-0 min-w-0">
              <div className="flex items-center gap-3 min-w-0 overflow-x-auto scrollbar-none py-0.5">
                <div className="flex items-center gap-1.5 font-bold text-sm tracking-tight text-foreground shrink-0 whitespace-nowrap">
                  <Radio className="w-4 h-4 text-financial-up animate-pulse" />
                  <span>{t("screener.title")}</span>
                </div>

                {/* Filter Tabs (Robinhood Pill Bar) */}
                <div className="flex items-center bg-card p-1 rounded-pill border border-border text-xs gap-1 shadow-inner shrink-0 whitespace-nowrap">
                  <button
                    onClick={() => setFilterMode("high_score")}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-pill transition-all cursor-pointer font-bold whitespace-nowrap shrink-0 ${
                      filterMode === "high_score" ? "bg-brand-yellow text-black shadow-subtle" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t("screener.highScore")} (≥75)</span>
                    {totalHighScoreCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-black/20 text-2xs tabular-nums">
                        {totalHighScoreCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => setFilterMode("buy_signals")}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-pill transition-all cursor-pointer font-bold whitespace-nowrap shrink-0 ${
                      filterMode === "buy_signals" ? "bg-financial-up text-white shadow-subtle" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{t("screener.buySignals")}</span>
                    {totalBuyCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-black/20 text-2xs tabular-nums">
                        {totalBuyCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => setFilterMode("tp_signals")}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-pill transition-all cursor-pointer font-bold whitespace-nowrap shrink-0 ${
                      filterMode === "tp_signals" ? "bg-brand-yellow text-black shadow-subtle" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{t("screener.takeProfit")}</span>
                  </button>

                  <button
                    onClick={() => setFilterMode("gainers")}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-pill transition-all cursor-pointer font-bold whitespace-nowrap shrink-0 ${
                      filterMode === "gainers" ? "bg-brand-yellow text-black shadow-subtle" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>{t("screener.gainers")}</span>
                  </button>

                  <button
                    onClick={() => setFilterMode("volume")}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-pill transition-all cursor-pointer font-bold whitespace-nowrap shrink-0 ${
                      filterMode === "volume" ? "bg-brand-yellow text-black shadow-subtle" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{t("screener.volume")}</span>
                  </button>

                  <button
                    onClick={() => setFilterMode("all")}
                    className={`px-3 py-1 rounded-pill transition-all cursor-pointer font-bold whitespace-nowrap shrink-0 ${
                      filterMode === "all" ? "bg-brand-yellow text-black shadow-subtle" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }`}
                  >
                    {t("screener.all")}
                  </button>
                </div>
              </div>

              {/* Search Filter & Refresh */}
              <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
                <div className="relative shrink-0">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <input
                    type="text"
                    placeholder={t("actions.searchPlaceholder")}
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs rounded-pill border border-border bg-card focus:border-brand-yellow outline-none w-36 sm:w-48 font-medium text-foreground transition-all placeholder:text-muted-foreground"
                  />
                </div>

                <button
                  onClick={() => {
                    refreshScreener();
                  }}
                  title={`${t("actions.refresh")} (1m)`}
                  aria-label={`${t("actions.refresh")} (1m)`}
                  className="p-2 rounded-pill border border-border bg-card hover:bg-muted text-muted-foreground transition flex items-center justify-center cursor-pointer shadow-subtle min-h-[34px] min-w-[34px] shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning || loading ? "animate-spin text-brand-yellow" : ""}`} />
                </button>

                {/* Master API Killswitch: System On / System Off with Tooltip */}
                <div className="relative group ml-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleSystem}
                    aria-label={isSystemActive ? t("dashboard.systemOn") : t("dashboard.systemOff")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-bold transition-all cursor-pointer border shadow-subtle min-h-[34px] whitespace-nowrap ${
                      isSystemActive
                        ? "bg-financial-up/15 border-financial-up/40 text-financial-up hover:bg-financial-up/25"
                        : "bg-financial-down/20 border-financial-down/50 text-financial-down animate-pulse"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{isSystemActive ? t("dashboard.systemOn") : t("dashboard.systemOff")}</span>
                  </button>

                  {/* Tooltip on hover */}
                  <div className="absolute right-0 top-full mt-1.5 hidden group-hover:block z-50 w-64 p-2.5 bg-card/95 backdrop-blur-md text-foreground text-2xs rounded-card-md shadow-floating border border-border pointer-events-none transition-all">
                    <div className="flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 text-brand-yellow shrink-0 mt-0.5" />
                      <span className="leading-snug text-muted-foreground">{t("dashboard.systemTooltip")}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Screener Table */}
            <div
              className="flex-1 overflow-y-auto overflow-x-auto min-h-0"
              onMouseEnter={() => setIsTableHovered(true)}
              onMouseLeave={() => {
                setIsTableHovered(false);
                frozenOrderRef.current = [];
              }}
            >
              <table className="w-full min-w-[950px] text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-card/95 backdrop-blur border-b border-border text-muted-foreground text-xs font-semibold z-10">
                  <tr>
                    <th className="py-2.5 px-3 sm:px-4 font-semibold whitespace-nowrap">{t("screener.symbol")}</th>
                    <th className="py-2.5 px-2 sm:px-3 text-right font-semibold whitespace-nowrap">{t("screener.price")}</th>
                    <th className="py-2.5 px-2 sm:px-3 text-right font-semibold whitespace-nowrap">{t("screener.change24h")}</th>
                    <th className="py-2.5 px-2 sm:px-3 text-center font-semibold whitespace-nowrap hidden sm:table-cell">{t("signals.setupScore")}</th>
                    <th className="py-2.5 px-2 sm:px-4 text-left font-semibold whitespace-nowrap">{t("signals.strategySignal")}</th>
                    <th className="py-2.5 px-3 text-left font-semibold whitespace-nowrap hidden lg:table-cell">{t("runDashboard.colReason")}</th>
                    <th className="py-2.5 px-2 text-center font-semibold whitespace-nowrap hidden sm:table-cell">{t("nav.watchlist")}</th>
                    <th className="sticky right-0 bg-card/95 backdrop-blur py-2.5 px-3 sm:px-4 text-right font-semibold whitespace-nowrap shadow-[-6px_0_10px_-3px_rgba(0,0,0,0.1)]">{t("nav.charts")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 tabular-nums">
                  {displayedTickers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-muted-foreground font-sans font-normal whitespace-nowrap">
                        {isScanning ? t("screener.scanInProgress") : t("charts.noPriceData")}
                      </td>
                    </tr>
                  ) : (
                    displayedTickers.map((tItem) => {
                      const isPos = tItem.priceChangePercent >= 0;
                      const isFav = hasSymbol(tItem.symbol);
                      const sigInfo = signalsMap[tItem.symbol];
                      const curScore = sigInfo?.score ?? (tItem.priceChangePercent > 12 ? 75 : 45);
                      const curSig = sigInfo?.signal || (tItem.priceChangePercent > 12 ? "buy" : "neutral");
                      const curTier = sigInfo?.exitTier ?? 0;
                      const rawReason = sigInfo?.reason || (tItem.priceChangePercent > 15 ? "Strong Flow Breakout" : "Consolidation");
                      const reason = rawReason
                        .replace(/^TAKE PROFIT/i, t("screener.takeProfitBadge"))
                        .replace(/^BUY:/i, `${t("screener.buyLabel")}:`)
                        .replace(/^SELL:/i, `${t("screener.sellLabel")}:`);

                      return (
                        <tr
                          key={tItem.symbol}
                          onClick={() => handleOpenChart(tItem.symbol)}
                          className="hover:bg-muted/40 transition cursor-pointer group"
                        >
                          {/* 1. Symbol */}
                          <td className="py-2.5 px-3 sm:px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="text-foreground text-sm font-sans font-bold">{tItem.baseAsset}</span>
                              <span className="text-2xs text-muted-foreground font-normal px-1.5 py-0.5 rounded-pill bg-background border border-border">Perp</span>
                            </div>
                          </td>

                          {/* 2. Price */}
                          <td className="py-2.5 px-2 sm:px-3 text-right font-medium tabular-nums text-foreground whitespace-nowrap">
                            ${tItem.lastPrice >= 1 ? tItem.lastPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : tItem.lastPrice}
                          </td>

                          {/* 3. 24h Change */}
                          <td className="py-2.5 px-2 sm:px-3 text-right whitespace-nowrap">
                            <span className={`inline-flex items-center font-bold px-2 py-0.5 rounded-pill tabular-nums text-xs ${isPos ? "bg-financial-up/15 text-financial-up border border-financial-up/30" : "bg-financial-down/15 text-financial-down border border-financial-down/30"}`}>
                              {isPos ? <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" /> : <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />}
                              {Math.abs(tItem.priceChangePercent).toFixed(2)}%
                            </span>
                          </td>

                          {/* 4. Setup Score (0 - 100) */}
                          <td className="py-2.5 px-2 sm:px-3 text-center hidden sm:table-cell whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill text-xs font-bold ${
                              curScore >= 75 ? "bg-financial-up/20 text-financial-up border border-financial-up/40" : curScore >= 60 ? "bg-brand-yellow/20 text-brand-yellow border border-brand-yellow/40" : "bg-card text-muted-foreground border border-border"
                            }`}>
                              {curScore >= 75 && <Sparkles className="w-3 h-3 text-financial-up" />}
                              {curScore}
                            </span>
                          </td>

                          {/* 5. POSITION & EXIT STATUS BADGE */}
                          <td className="py-2.5 px-2 sm:px-4 whitespace-nowrap">
                            {curTier >= 2 ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-2xs font-bold bg-brand-yellow/15 border border-brand-yellow/40 text-brand-yellow shadow-subtle whitespace-nowrap">
                                <ShieldCheck className="w-3 h-3" />
                                <span className="hidden sm:inline">{t("screener.breakEven")}</span>
                                <span className="sm:hidden">{t("screener.breakEvenShort")}</span>
                              </span>
                            ) : curTier === 1 ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-2xs font-bold bg-financial-up/15 border border-financial-up/40 text-financial-up shadow-subtle whitespace-nowrap">
                                <Target className="w-3 h-3" />
                                <span>TP 1</span>
                              </span>
                            ) : curSig === "buy" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-2xs font-bold bg-financial-up/15 border border-financial-up/40 text-financial-up shadow-subtle whitespace-nowrap">
                                <ArrowUpRight className="w-3 h-3" />
                                <span>{t("signals.longSignal")}</span>
                              </span>
                            ) : curSig === "take_profit" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-2xs font-bold bg-brand-yellow/15 border border-brand-yellow/40 text-brand-yellow shadow-subtle whitespace-nowrap">
                                <Sparkles className="w-3 h-3" />
                                <span>{t("screener.takeProfit")}</span>
                              </span>
                            ) : curSig === "sell" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-2xs font-bold bg-financial-down/15 border border-financial-down/40 text-financial-down shadow-subtle whitespace-nowrap">
                                <ArrowDownRight className="w-3 h-3" />
                                <span>{t("signals.shortSignal")}</span>
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs font-sans font-normal whitespace-nowrap">—</span>
                            )}
                          </td>

                          {/* 6. QUANT REASON */}
                          <td className="py-2.5 px-3 text-muted-foreground text-xs font-sans hidden lg:table-cell font-normal whitespace-nowrap max-w-[340px] truncate" title={reason}>
                            {reason}
                          </td>

                          {/* 7. Watchlist Toggle */}
                          <td className="py-2.5 px-2 text-center hidden sm:table-cell whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => (isFav ? removeSymbol(tItem.symbol) : addSymbol(tItem.symbol))}
                              title={isFav ? t("actions.removeWatchlist") : t("actions.addWatchlist")}
                              aria-label={isFav ? t("actions.removeWatchlist") : t("actions.addWatchlist")}
                              className={`p-1.5 rounded-pill transition cursor-pointer min-h-[30px] min-w-[30px] inline-flex items-center justify-center ${
                                isFav ? "text-brand-yellow hover:bg-brand-yellow/10" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${isFav ? "fill-brand-yellow" : ""}`} />
                            </button>
                          </td>

                          {/* 8. Action Button (Sticky Right) */}
                          <td className="sticky right-0 bg-card/95 backdrop-blur py-2.5 px-3 sm:px-4 text-right whitespace-nowrap shadow-[-6px_0_10px_-3px_rgba(0,0,0,0.06)]">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenChart(tItem.symbol);
                              }}
                              className="px-3 py-1.5 rounded-pill border border-border bg-card hover:border-brand-yellow/60 hover:text-brand-yellow text-muted-foreground transition inline-flex items-center gap-1.5 text-xs font-sans font-bold shadow-subtle cursor-pointer min-h-[32px] whitespace-nowrap shrink-0"
                            >
                              <BarChart2 className="w-3 h-3" />
                              <span className="whitespace-nowrap">{t("nav.charts")}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

      {/* ========================================================================= */}
      {/* RIGHT SECTION: USER CUSTOM WATCHLIST & LIVE SCANNER */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-72 xl:w-80 flex flex-col bg-card/10 overflow-hidden border-t lg:border-t-0 lg:border-l border-border shrink-0">
        {/* Watchlist Header */}
        <div className="p-3 border-b border-border bg-card/40 backdrop-blur space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-brand-yellow fill-brand-yellow" />
              <span className="font-bold text-sm tracking-tight text-foreground">{t("nav.watchlist")}</span>
              {watchlist.length > 0 && (
                <span className="text-xs px-2 py-0.2 rounded-pill bg-card border border-border tabular-nums text-muted-foreground font-bold">
                  {watchlist.length}
                </span>
              )}
            </div>

            {/* Scanning indicator */}
            <div className="flex items-center min-h-[22px]">
              {watchlist.length > 0 && isScanning && (
                <div
                  title={t("screener.scanInProgress")}
                  className="flex items-center justify-center p-1 rounded-pill bg-brand-yellow/15 text-brand-yellow cursor-help transition"
                >
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                </div>
              )}
            </div>
          </div>

          {/* Quick Search & Add with Autocomplete */}
          <div ref={searchContainerRef} className="relative">
            <form onSubmit={handleAddWatchlist} className="relative flex items-center">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder={t("screener.searchTokenToAdd", "Tìm mã để thêm (VD: BTC, ETH...)")}
                value={watchlistSearch}
                onFocus={() => setIsWatchlistSearching(true)}
                onChange={(e) => {
                  setWatchlistSearch(e.target.value);
                  setIsWatchlistSearching(true);
                }}
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-pill border border-border bg-card focus:border-brand-yellow outline-none font-medium text-foreground transition-all placeholder:text-muted-foreground"
              />
              {watchlistSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setWatchlistSearch("");
                    setIsWatchlistSearching(false);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </form>

            {/* Dropdown Results */}
            {isWatchlistSearching && watchlistSearch.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-card/95 border border-border rounded-card-md shadow-floating z-50 overflow-hidden backdrop-blur-md animate-in fade-in max-h-60 overflow-y-auto divide-y divide-border/30">
                {watchlistSearchResults.length === 0 ? (
                  <div className="px-3 py-2.5 text-xs text-muted-foreground text-center">
                    {t("screener.noMatchingTokens", "Không tìm thấy token phù hợp")}
                  </div>
                ) : (
                  watchlistSearchResults.map((tItem) => {
                    const isAdded = hasSymbol(tItem.symbol);
                    const isPos = tItem.priceChangePercent >= 0;
                    return (
                      <button
                        key={tItem.symbol}
                        type="button"
                        onClick={() => handleSelectWatchlistToken(tItem.symbol)}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs transition text-left cursor-pointer hover:bg-muted/60 ${
                          isAdded ? "bg-muted/20 opacity-75" : ""
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-foreground">{tItem.baseAsset}</span>
                          <span className="text-2xs text-muted-foreground px-1 py-0.2 rounded-pill bg-background border border-border">Perp</span>
                        </div>
                        <div className="flex items-center gap-2 tabular-nums">
                          <span className="text-foreground font-medium text-xs">
                            ${tItem.lastPrice >= 1 ? tItem.lastPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : tItem.lastPrice}
                          </span>
                          <span className={`text-2xs font-semibold ${isPos ? "text-financial-up" : "text-financial-down"}`}>
                            {isPos ? "+" : ""}{tItem.priceChangePercent.toFixed(2)}%
                          </span>
                          {isAdded ? (
                            <span className="text-2xs text-brand-yellow font-bold ml-1">
                              ✓
                            </span>
                          ) : (
                            <Plus className="w-3.5 h-3.5 text-muted-foreground hover:text-brand-yellow ml-1" />
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Watchlist Items */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {watchlist.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-14 px-4 text-xs text-muted-foreground font-sans space-y-2">
              <Star className="w-7 h-7 text-muted-foreground/20" />
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground/80">
                  {t("screener.emptyWatchlistTitle", "Chưa có token theo dõi")}
                </p>
                <p className="text-2xs text-muted-foreground">
                  {t("screener.emptyWatchlistHint", "Tìm kiếm và thêm token để bắt đầu")}
                </p>
              </div>
            </div>
          ) : (
            watchlist.map((sym) => {
              const ticker = tickers.find((tItem) => tItem.symbol === sym);
              const sigState = signalsMap[sym];
              const price = ticker?.lastPrice ?? sigState?.lastPrice ?? 0;
              const change = ticker?.priceChangePercent ?? 0;
              const isPos = change >= 0;

              return (
                <div
                  key={sym}
                  onClick={() => handleOpenChart(sym)}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-card-sm border border-border/40 bg-card/50 hover:bg-muted/50 hover:border-brand-yellow/40 transition cursor-pointer group shadow-2xs text-xs"
                >
                  {/* Left: Symbol & Badge */}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-bold text-foreground text-xs truncate">
                      {sym.replace("USDT", "")}
                    </span>
                    <span className="text-2xs px-1 py-0.2 rounded-pill bg-background/80 border border-border/60 text-muted-foreground font-normal">
                      Perp
                    </span>
                  </div>

                  {/* Right: Price, % Change, and Quick Delete */}
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-semibold text-foreground text-xs tabular-nums">
                      ${price >= 1 ? price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : price}
                    </span>

                    <span
                      className={`inline-flex items-center text-2xs font-bold tabular-nums min-w-[50px] justify-end ${
                        isPos ? "text-financial-up" : "text-financial-down"
                      }`}
                    >
                      {isPos ? (
                        <ArrowUpRight className="w-3 h-3 mr-0.5" />
                      ) : (
                        <ArrowDownRight className="w-3 h-3 mr-0.5" />
                      )}
                      {Math.abs(change).toFixed(2)}%
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeSymbol(sym);
                      }}
                      title={t("actions.removeWatchlist")}
                      aria-label={t("actions.removeWatchlist")}
                      className="p-1 rounded-pill text-muted-foreground/50 hover:text-financial-down hover:bg-financial-down/10 transition cursor-pointer ml-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
        </div>
      </div>
    </div>
  );
}
