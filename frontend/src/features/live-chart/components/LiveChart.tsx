import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { useSearchParams, Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Search, RefreshCw, Star, Sparkles, ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { echarts } from "@/lib/echarts";
import {
  fetchAllUsdtTickers,
  fetchKlines,
  fetchKlinesMultiTimeframe,
  subscribeKlineWebSocket,
  computeQuantSignals,
  type BinanceTicker,
  type QuantAnalysisResult,
  type KlineBar,
  type WsConnectionStatus,
} from "@/lib/binance";
import { calculatePositionRisk, type PositionRiskPlan } from "@/lib/riskEngine";
import { useWatchlistStore } from "@/lib/watchlistStore";
import { useThemeDark } from "@/lib/theme-store";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1D"] as const;
type Timeframe = (typeof TIMEFRAMES)[number];

const QUICK_TOKENS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "SUIUSDT", "PEPEUSDT", "NEARUSDT", "DOGEUSDT"];

export function LiveChart() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSymbol = (searchParams.get("symbol") || "BTCUSDT").replace("/", "").toUpperCase();

  const [symbol, setSymbol] = useState(initialSymbol);
  const [interval, setInterval] = useState<Timeframe>("5m");
  const [tickers, setTickers] = useState<BinanceTicker[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [quantData, setQuantData] = useState<QuantAnalysisResult | null>(null);
  const userEquity = 1000; // Default $1,000 capital
  const userRiskPct = 1.5; // Default 1.5% risk

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<ReturnType<typeof echarts.init> | null>(null);
  const searchDropdownRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<KlineBar[]>([]);
  const htfBarsRef = useRef<KlineBar[]>([]);
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>("DISCONNECTED");
  const [isTabVisible, setIsTabVisible] = useState(!document.hidden);
  const lastChartUpdateRef = useRef<number>(0);
  const pendingUpdateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userZoomRef = useRef<{ start: number; end: number } | null>(null);

  const dark = useThemeDark();
  const { hasSymbol, addSymbol, removeSymbol } = useWatchlistStore();
  const isFavorite = hasSymbol(symbol);

  const { isSystemActive } = useBinanceFuturesStore();

  // Sync URL search params
  const handleSelectSymbol = useCallback((newSym: string) => {
    const clean = newSym.replace("/", "").toUpperCase();
    userZoomRef.current = null;
    setSymbol(clean);
    setSearchParams({ symbol: clean });
    setSearchQuery("");
    setIsSearching(false);
  }, [setSearchParams]);

  // Page Visibility API: Pause streams when tab is hidden, resume when visible (TradingView model)
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Load all market tickers for search autocomplete & header metrics (Polled safely every 30s to preserve weight)
  useEffect(() => {
    if (!isSystemActive || !isTabVisible) {
      setTickers([]);
      return;
    }
    fetchAllUsdtTickers().then(setTickers);
    const timer = window.setInterval(() => {
      fetchAllUsdtTickers().then(setTickers);
    }, 30000);
    return () => clearInterval(timer);
  }, [isSystemActive, isTabVisible]);

  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreHistory, setHasMoreHistory] = useState(true);

  // Multi-Timeframe initial load & WebSocket real-time subscription
  useEffect(() => {
    if (!isSystemActive || !isTabVisible) {
      setLoading(false);
      setWsStatus("DISCONNECTED");
      return;
    }
    let isMounted = true;
    let unsubscribeWs: (() => void) | null = null;

    setLoading(true);
    setHasMoreHistory(true);
    fetchKlinesMultiTimeframe(symbol, interval, "1h", 1000).then(({ primaryBars, htfBars }) => {
      if (!isMounted) return;
      if (primaryBars.length > 0) {
        barsRef.current = primaryBars;
        htfBarsRef.current = htfBars;
        setLivePrice(primaryBars[primaryBars.length - 1].close);
        const result = computeQuantSignals(primaryBars, htfBars);
        setQuantData(result);
      }
      setLoading(false);

      // Start Real-Time WebSocket stream with Throttling & Status callback
      unsubscribeWs = subscribeKlineWebSocket(
        symbol,
        interval,
        (liveBar) => {
          if (!isMounted || barsRef.current.length === 0) return;

          // Immediate sub-second price update for header / HUD
          setLivePrice(liveBar.close);

          const currentBars = [...barsRef.current];
          const lastIdx = currentBars.length - 1;
          let isNewBar = false;

          if (currentBars[lastIdx].timestamp === liveBar.timestamp) {
            currentBars[lastIdx] = liveBar;
          } else if (liveBar.timestamp > currentBars[lastIdx].timestamp) {
            currentBars.push(liveBar);
            isNewBar = true;
          }

          barsRef.current = currentBars;

          // Throttled chart redraw & quant calculation to protect client CPU
          // Immediate render if a new candle opened, otherwise at most once every 800ms
          const now = Date.now();
          if (isNewBar || now - lastChartUpdateRef.current >= 800) {
            lastChartUpdateRef.current = now;
            if (pendingUpdateTimerRef.current) {
              clearTimeout(pendingUpdateTimerRef.current);
              pendingUpdateTimerRef.current = null;
            }
            const quant = computeQuantSignals(currentBars, htfBarsRef.current);
            setQuantData(quant);
          } else if (!pendingUpdateTimerRef.current) {
            pendingUpdateTimerRef.current = setTimeout(() => {
              lastChartUpdateRef.current = Date.now();
              pendingUpdateTimerRef.current = null;
              if (isMounted && barsRef.current.length > 0) {
                const quant = computeQuantSignals(barsRef.current, htfBarsRef.current);
                setQuantData(quant);
              }
            }, 800);
          }
        },
        (status) => {
          if (isMounted) {
            setWsStatus(status);
          }
        }
      );
    });

    return () => {
      isMounted = false;
      if (pendingUpdateTimerRef.current) {
        clearTimeout(pendingUpdateTimerRef.current);
        pendingUpdateTimerRef.current = null;
      }
      if (unsubscribeWs) unsubscribeWs();
    };
  }, [symbol, interval, isSystemActive, isTabVisible]);

  // Infinite Historical Lazy-Loading when panning left
  const fetchOlderKlines = useCallback(async () => {
    if (loadingOlder || !hasMoreHistory || barsRef.current.length === 0) return;

    const oldestBar = barsRef.current[0];
    if (!oldestBar) return;

    setLoadingOlder(true);
    try {
      const olderBars = await fetchKlines(symbol, interval, 1000, oldestBar.timestamp - 1);
      if (!olderBars || olderBars.length === 0) {
        setHasMoreHistory(false);
        setLoadingOlder(false);
        return;
      }

      const existingTs = new Set(barsRef.current.map((b: KlineBar) => b.timestamp));
      const uniqueOlder = olderBars.filter((b: KlineBar) => !existingTs.has(b.timestamp));

      if (uniqueOlder.length === 0) {
        setHasMoreHistory(false);
        setLoadingOlder(false);
        return;
      }

      const addedCount = uniqueOlder.length;
      const merged = [...uniqueOlder, ...barsRef.current];
      barsRef.current = merged;

      const quant = computeQuantSignals(merged, htfBarsRef.current);
      setQuantData(quant);

      // Seamless scroll repositioning: Keep viewing window steady
      if (chartInstanceRef.current) {
        const chart = chartInstanceRef.current;
        const total = merged.length;
        const newStart = Math.max(0, (addedCount / total) * 100);
        const newEnd = Math.min(100, newStart + (100 * 80) / total);

        chart.dispatchAction({
          type: "dataZoom",
          start: newStart,
          end: newEnd,
        });
      }
    } catch (err) {
      console.error("Failed to load older candles:", err);
    } finally {
      setLoadingOlder(false);
    }
  }, [symbol, interval, loadingOlder, hasMoreHistory]);

  const handleManualRefresh = async () => {
    setLoading(true);
    setHasMoreHistory(true);
    const { primaryBars, htfBars } = await fetchKlinesMultiTimeframe(symbol, interval, "1h", 1000);
    if (primaryBars.length > 0) {
      barsRef.current = primaryBars;
      htfBarsRef.current = htfBars;
      setLivePrice(primaryBars[primaryBars.length - 1].close);
      const result = computeQuantSignals(primaryBars, htfBars);
      setQuantData(result);
    }
    setLoading(false);
  };

  // Active ticker and price info
  const currentTicker = useMemo(() => {
    return tickers.find((t) => t.symbol === symbol) ?? null;
  }, [tickers, symbol]);

  const displayPrice = livePrice ?? currentTicker?.lastPrice ?? 0;

  // Calculate Real-time Risk & Position Sizing Plan
  const riskPlan: PositionRiskPlan | null = useMemo(() => {
    if (!quantData || displayPrice <= 0) return null;
    const lastSig = quantData.signals.length > 0 ? quantData.signals[quantData.signals.length - 1] : null;
    const sl = lastSig?.stopLossPrice ?? (quantData.currentStop ?? displayPrice * 0.98);

    return calculatePositionRisk({
      equity: userEquity,
      riskPct: userRiskPct,
      entryPrice: displayPrice,
      stopLossPrice: sl,
      direction: 1,
      leverage: 10,
    });
  }, [quantData, displayPrice, userEquity, userRiskPct]);

  // Filtered search list
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toUpperCase();
    return tickers.filter((t) => t.symbol.includes(q) || t.baseAsset.includes(q)).slice(0, 8);
  }, [tickers, searchQuery]);

  // Click outside to close search dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchDropdownRef.current && !searchDropdownRef.current.contains(e.target as Node)) {
        setIsSearching(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ECharts Rendering with Dynamic 4-Tier Exit Lines
  useEffect(() => {
    if (!chartContainerRef.current || !quantData || quantData.bars.length === 0) return;

    if (!chartInstanceRef.current) {
      chartInstanceRef.current = echarts.init(chartContainerRef.current, dark ? "dark" : undefined, {
        renderer: "canvas",
      });
    }

    const chart = chartInstanceRef.current;
    const { bars, kama, trailingStop, signals, partialTpLevel, breakEvenLevel } = quantData;

    // Preserve user's current zoom/pan state so real-time ticks don't snap the viewport back
    const prevOption = chart.getOption() as any;
    if (prevOption && prevOption.dataZoom && prevOption.dataZoom[0]) {
      const pStart = prevOption.dataZoom[0].start;
      const pEnd = prevOption.dataZoom[0].end;
      if (typeof pStart === "number" && typeof pEnd === "number") {
        userZoomRef.current = { start: pStart, end: pEnd };
      }
    }

    const defaultSpan = Math.min(100, (100 * 80) / bars.length);
    let zoomStart = Math.max(0, 100 - defaultSpan);
    let zoomEnd = 100;

    if (userZoomRef.current) {
      zoomStart = userZoomRef.current.start;
      zoomEnd = userZoomRef.current.end;
      // If user was following the latest live candle at the right edge (end >= 99),
      // preserve their custom zoom span while keeping the right edge anchored
      if (zoomEnd >= 99) {
        const userSpan = Math.max(0.5, zoomEnd - zoomStart);
        zoomEnd = 100;
        zoomStart = Math.max(0, 100 - userSpan);
      }
    }

    const dates = bars.map((b) => b.time);
    const candleData = bars.map((b) => [b.open, b.close, b.low, b.high]);
    const volumes = bars.map((b) => b.volume);

    // Generate Signal Markers
    const markPointData = signals.map((s) => {
      const xIdx = dates.indexOf(s.time);
      const xCoord = xIdx !== -1 ? xIdx : s.time;

      if (s.type === "buy") {
        return {
          name: s.reason || `▲ ${t("charts.buySignal")} (${s.score}${t("charts.pts")})`,
          coord: [xCoord, s.price],
          value: `▲ ${s.score}${t("charts.pts")}`,
          symbol: "triangle",
          symbolSize: 18,
          symbolRotate: 0,
          itemStyle: { color: "#0ECB81", borderColor: "#0ECB81", borderWidth: 2 },
          label: { show: true, position: "bottom", color: "#0ECB81", fontSize: 10, fontWeight: "bold" as const },
        };
      } else if (s.type === "take_profit") {
        return {
          name: s.reason || `◆ ${t("charts.takeProfit")}`,
          coord: [xCoord, s.price],
          value: "◆",
          symbol: "diamond",
          symbolSize: 20,
          itemStyle: { color: "#F0B90B", borderColor: "#F0B90B", borderWidth: 2 },
          label: { show: true, position: "top", color: "#F0B90B", fontSize: 11, fontWeight: "bold" as const },
        };
      } else {
        return {
          name: s.reason || `▼ ${t("charts.sellSignal")} (${s.score}${t("charts.pts")})`,
          coord: [xCoord, s.price],
          value: `▼ ${s.score}${t("charts.pts")}`,
          symbol: "triangle",
          symbolSize: 18,
          symbolRotate: 180,
          itemStyle: { color: "#F6465D", borderColor: "#F6465D", borderWidth: 2 },
          label: { show: true, position: "top", color: "#F6465D", fontSize: 10, fontWeight: "bold" as const },
        };
      }
    });

    // Mark lines for 4-Tier Exit Engine (TP 1.5R, Break-Even, Current Trailing Stop)
    const markLineData: any[] = [];
    if (partialTpLevel && partialTpLevel > 0) {
      markLineData.push({
        yAxis: partialTpLevel,
        name: "TP 50% (1.5R)",
        lineStyle: { color: "#0ECB81", type: "dashed", width: 1.5 },
        label: { show: true, position: "end", formatter: "TP 50% (+1.5R)", color: "#0ECB81", fontSize: 10 },
      });
    }
    if (breakEvenLevel && breakEvenLevel > 0) {
      markLineData.push({
        yAxis: breakEvenLevel,
        name: t("charts.breakEven"),
        lineStyle: { color: "#F0B90B", type: "dashed", width: 1.5 },
        label: { show: true, position: "end", formatter: `${t("charts.breakEven")} (B.E)`, color: "#F0B90B", fontSize: 10 },
      });
    }

    const option: any = {
      backgroundColor: "transparent",
      animation: false,
      textStyle: {
        fontFamily: "'JetBrains Mono', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      },
      grid: [
        { left: "3%", right: "4%", top: "4%", height: "72%" },
        { left: "3%", right: "4%", top: "80%", height: "14%" },
      ],
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
        backgroundColor: dark ? "#181A20" : "#FFFFFF",
        borderColor: dark ? "#2B313A" : "#EAECEF",
        textStyle: { color: dark ? "#EAECEF" : "#1E2329", fontSize: 11 },
      },
      xAxis: [
        {
          type: "category",
          data: dates,
          scale: true,
          boundaryGap: false,
          axisLine: { lineStyle: { color: dark ? "#2B313A" : "#EAECEF" } },
          splitLine: { show: false },
          axisLabel: { color: dark ? "#929AA5" : "#707A8A", fontSize: 10 },
        },
        {
          type: "category",
          gridIndex: 1,
          data: dates,
          scale: true,
          boundaryGap: false,
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
        },
      ],
      yAxis: [
        {
          scale: true,
          splitArea: { show: false },
          axisLine: { lineStyle: { color: dark ? "#2B313A" : "#EAECEF" } },
          splitLine: { lineStyle: { color: dark ? "#181A20" : "#F5F5F5" } },
          axisLabel: { color: dark ? "#929AA5" : "#707A8A", fontSize: 10 },
          position: "right",
        },
        {
          scale: true,
          gridIndex: 1,
          splitNumber: 2,
          axisLabel: { show: false },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          position: "right",
        },
      ],
      dataZoom: [
        {
          type: "inside",
          xAxisIndex: [0, 1],
          zoomOnMouseWheel: true,
          moveOnMouseMove: true,
          moveOnMouseWheel: true,
          preventDefaultMouseMove: true,
          start: zoomStart,
          end: zoomEnd,
          minSpan: 0.2,
          maxSpan: 100,
        },
        {
          show: true,
          xAxisIndex: [0, 1],
          type: "slider",
          top: "94%",
          height: 14,
          start: zoomStart,
          end: zoomEnd,
          borderColor: "transparent",
          backgroundColor: dark ? "#181A20" : "#F5F5F5",
          fillerColor: "rgba(240, 185, 11, 0.2)",
          handleStyle: { color: "#F0B90B" },
          textStyle: { color: "transparent" },
        },
      ],
      series: [
        {
          name: t("charts.candlestick"),
          type: "candlestick",
          data: candleData,
          itemStyle: {
            color: "#0ECB81",
            color0: "#F6465D",
            borderColor: "#0ECB81",
            borderColor0: "#F6465D",
          },
          markPoint: { data: markPointData },
          markLine: markLineData.length > 0 ? { data: markLineData, symbol: "none" } : undefined,
        },
        {
          name: t("charts.kama"),
          type: "line",
          data: kama,
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 2, color: "#F0B90B" },
        },
        {
          name: t("charts.trailingStop"),
          type: "line",
          data: trailingStop,
          step: "end",
          showSymbol: false,
          lineStyle: { width: 1.5, color: "#F6465D", type: "dashed" },
        },
        {
          name: t("charts.volume"),
          type: "bar",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: volumes,
          itemStyle: {
            color: (params: any) => {
              const i = params.dataIndex;
              const bar = bars[i];
              return bar && bar.close >= bar.open
                ? dark ? "rgba(14, 203, 129, 0.45)" : "rgba(14, 203, 129, 0.65)"
                : dark ? "rgba(246, 70, 93, 0.45)" : "rgba(246, 70, 93, 0.65)";
            },
          },
        },
      ],
    };

    chart.setOption(option, true);

    // Auto-fetch older history when dragging/zooming near left boundary (start <= 2%)
    // and remember user's zoom offset so incoming ticks don't snap the view
    const onDataZoom = (evt: any) => {
      let start: number | undefined;
      let end: number | undefined;

      if (evt.batch && evt.batch[0]) {
        start = evt.batch[0].start;
        end = evt.batch[0].end;
      } else if (evt.start !== undefined) {
        start = evt.start;
        end = evt.end;
      }

      if (typeof start === "number" && typeof end === "number") {
        userZoomRef.current = { start, end };
      }

      if (typeof start === "number" && start <= 2 && !loadingOlder && hasMoreHistory) {
        fetchOlderKlines();
      }
    };

    chart.off("datazoom");
    chart.on("datazoom", onDataZoom);

    const handleResize = () => chart.resize();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      chart.off("datazoom", onDataZoom);
    };
  }, [quantData, dark, loadingOlder, hasMoreHistory, fetchOlderKlines]);

  const htf = quantData?.htfTrend;
  const setupScore = quantData?.currentSetupScore;

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 bg-background text-foreground overflow-hidden">
      {/* 1. TOP QUICK SWITCHER & WATCHLIST BAR (Robinhood Pill Chips) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-2 border-b border-border/80 bg-card/60 backdrop-blur-md shrink-0">
        {/* Left: Quick Token Switcher Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Autocomplete Search Pill */}
          <div className="relative" ref={searchDropdownRef}>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-pill border border-border/80 bg-card/80 text-xs focus-within:border-brand-yellow/80 w-36 sm:w-48 transition-all">
              <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <input
                type="text"
                placeholder={t("actions.searchPlaceholder", "Search token...")}
                value={searchQuery}
                onFocus={() => setIsSearching(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearching(true);
                }}
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground text-xs font-medium text-foreground"
              />
            </div>

            {/* Dropdown list */}
            {isSearching && searchResults.length > 0 && (
              <div className="absolute left-0 top-full mt-2 w-64 bg-card/95 border border-border rounded-card-md shadow-floating z-50 overflow-hidden backdrop-blur-md animate-in fade-in">
                <div className="p-1.5 max-h-60 overflow-y-auto">
                  {searchResults.map((tItem) => (
                    <button
                      key={tItem.symbol}
                      onClick={() => handleSelectSymbol(tItem.symbol)}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs rounded-pill hover:bg-muted transition text-left cursor-pointer"
                    >
                      <span className="font-bold text-foreground">{tItem.baseAsset}</span>
                      <span className="text-muted-foreground tabular-nums">${tItem.lastPrice}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick Token Chips (Pill Design) */}
          <div className="hidden sm:flex items-center gap-1.5">
            {QUICK_TOKENS.map((tk) => {
              const isActive = symbol === tk;
              return (
                <button
                  key={tk}
                  onClick={() => handleSelectSymbol(tk)}
                  className={`px-3 py-1 text-xs font-bold rounded-pill border transition-all cursor-pointer ${
                    isActive
                      ? "bg-brand-yellow text-black border-brand-yellow shadow-subtle scale-105"
                      : "bg-card/70 hover:bg-muted text-muted-foreground hover:text-foreground border-border/60"
                  }`}
                >
                  {tk.replace("USDT", "")}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Watchlist & Refresh Actions */}
        <div className="flex items-center gap-2">
          {/* Watchlist Favorite Toggle (Pill) */}
          <button
            onClick={() => (isFavorite ? removeSymbol(symbol) : addSymbol(symbol))}
            title={isFavorite ? t("actions.removeWatchlist") : t("actions.addWatchlist")}
            aria-label={isFavorite ? t("actions.removeWatchlist") : t("actions.addWatchlist")}
            className={`p-2 rounded-pill border transition cursor-pointer shadow-subtle ${
              isFavorite
                ? "bg-brand-yellow/15 border-brand-yellow/40 text-brand-yellow"
                : "bg-card hover:bg-muted text-muted-foreground border-border/70"
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${isFavorite ? "fill-brand-yellow" : ""}`} />
          </button>

          {/* Refresh button (Pill) */}
          <button
            onClick={handleManualRefresh}
            title={t("actions.refresh")}
            aria-label={t("actions.refresh")}
            className="p-2 rounded-pill border border-border/70 bg-card hover:bg-muted text-muted-foreground transition cursor-pointer shadow-subtle"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-brand-yellow" : ""}`} />
          </button>
        </div>
      </div>

      {/* 2. ROBINHOOD ASSET DETAIL HERO SECTION (Clean, Bold, Tabular Price) */}
      <div className="px-4 sm:px-6 py-3 border-b border-border/70 bg-card/40 flex flex-wrap items-center justify-between gap-4 shrink-0">
        {/* Left: Asset Ticker, Full Name, Huge Live Price & 24h Change */}
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight font-sans flex items-center gap-2">
              {currentTicker ? currentTicker.baseAsset : symbol.replace("USDT", "")}
              <span className="text-xs font-semibold px-2 py-0.5 rounded-pill bg-card text-muted-foreground border border-border">
                PERPETUAL
              </span>
            </h1>

            {/* Live WebSocket Indicator */}
            <div
              className="flex items-center gap-1.5 px-2 py-0.5 rounded-pill border border-border bg-card text-2xs select-none"
              title={wsStatus}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  wsStatus === "CONNECTED"
                    ? "bg-financial-up shadow-[0_0_8px_rgba(14,203,129,0.8)] animate-pulse"
                    : wsStatus === "RECONNECTING"
                    ? "bg-brand-yellow animate-ping"
                    : wsStatus === "ERROR"
                    ? "bg-financial-down"
                    : "bg-muted-foreground"
                }`}
              />
              <span
                className={`font-bold ${
                  wsStatus === "CONNECTED"
                    ? "text-financial-up"
                    : wsStatus === "RECONNECTING"
                    ? "text-brand-yellow"
                    : "text-muted-foreground"
                }`}
              >
                {wsStatus === "CONNECTED" ? "LIVE" : wsStatus}
              </span>
            </div>
          </div>

          {/* Large Display Price & 24h PnL Pill */}
          <div className="flex items-baseline gap-3 mt-1 flex-wrap">
            <span className="text-3xl sm:text-4xl lg:text-display-mobile font-black tabular-nums tracking-tight text-foreground font-sans">
              ${displayPrice >= 1 ? displayPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : displayPrice}
            </span>

            {currentTicker && (
              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-pill text-xs font-extrabold tabular-nums ${
                  currentTicker.priceChangePercent >= 0
                    ? "bg-financial-up/15 text-financial-up border border-financial-up/30"
                    : "bg-financial-down/15 text-financial-down border border-financial-down/30"
                }`}
              >
                {currentTicker.priceChangePercent >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 stroke-[2.5]" />
                )}
                <span>
                  {currentTicker.priceChangePercent >= 0 ? "+" : ""}
                  {currentTicker.priceChangePercent.toFixed(2)}%
                </span>
              </span>
            )}

            {/* HTF Confluence Pill */}
            {htf && (
              <span
                className={`hidden md:inline-flex items-center gap-1 px-3 py-1 rounded-pill text-xs font-bold ${
                  htf.trend === "bullish"
                    ? "bg-financial-up/15 text-financial-up border border-financial-up/30"
                    : htf.trend === "bearish"
                    ? "bg-financial-down/15 text-financial-down border border-financial-down/30"
                    : "bg-card text-muted-foreground border border-border"
                }`}
              >
                {htf.trend === "bullish" ? <ArrowUpRight className="w-3 h-3" /> : htf.trend === "bearish" ? <ArrowDownRight className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                <span>HTF {htf.trend.toUpperCase()}</span>
              </span>
            )}

            {/* Setup Score Pill */}
            {setupScore && (
              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-pill text-xs font-bold ${
                  setupScore.quality === "STRONG"
                    ? "bg-financial-up/15 text-financial-up border border-financial-up/30"
                    : setupScore.quality === "WATCH"
                    ? "bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30"
                    : "bg-card text-muted-foreground border border-border"
                }`}
              >
                <Sparkles className="w-3 h-3 text-brand-yellow" />
                <span>Score: {setupScore.totalScore}/100</span>
              </span>
            )}
          </div>
        </div>

        {/* Right: Timeframe Selector (Robinhood Pill Bar) & Quick Trade Action CTA */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Robinhood Period Selector Pills */}
          <div className="flex items-center p-1 bg-card rounded-pill border border-border shadow-inner">
            {TIMEFRAMES.map((tf) => {
              const isActive = interval === tf;
              return (
                <button
                  key={tf}
                  onClick={() => {
                    userZoomRef.current = null;
                    setInterval(tf);
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-pill transition-all cursor-pointer ${
                    isActive
                      ? "bg-brand-yellow text-black shadow-subtle"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {tf}
                </button>
              );
            })}
          </div>

          {/* Robinhood Signature Pill Trade Button */}
          <Link
            to={`/tracker?symbol=${symbol}`}
            className="btn-pill-primary px-6 py-2.5 text-xs font-extrabold tracking-wide flex items-center gap-1.5 shadow-subtle hover:scale-105 active:scale-95 transition-all"
          >
            <span>Trade {symbol.replace("USDT", "")}</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* 3. RISK METRICS STRIP (4-Tier Exit Status & Plan) */}
      {riskPlan && (
        <div className="px-4 sm:px-6 py-2 border-b border-border/60 bg-card/40 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="px-3 py-1 rounded-pill bg-card border border-border text-muted-foreground">
              {t("order.stopLoss")}: <b className="text-financial-down tabular-nums font-bold">${riskPlan.stopLossPrice >= 1 ? riskPlan.stopLossPrice.toFixed(2) : riskPlan.stopLossPrice} (-{riskPlan.stopLossDistancePct.toFixed(2)}%)</b>
            </span>
            <span className="px-3 py-1 rounded-pill bg-card border border-border text-muted-foreground">
              {t("order.takeProfit")} 50%: <b className="text-financial-up tabular-nums font-bold">${riskPlan.partialTpPrice >= 1 ? riskPlan.partialTpPrice.toFixed(2) : riskPlan.partialTpPrice} (+1.5R)</b>
            </span>
            <span className="px-3 py-1 rounded-pill bg-card border border-border text-muted-foreground">
              R:R: <b className="text-foreground tabular-nums font-bold">1 : {riskPlan.riskRewardRatio}</b>
            </span>
            <span className="px-3 py-1 rounded-pill bg-card border border-border text-muted-foreground">
              {t("order.margin")}: <b className="text-brand-yellow tabular-nums font-bold">${riskPlan.marginRequiredUsd.toFixed(1)}</b>
            </span>
          </div>

          <div className="text-2xs text-muted-foreground font-sans">
            Auto Triple Barrier Defense Active
          </div>
        </div>
      )}

      {/* 4. CHART CANVAS CONTAINER WITH INFINITE PAN HUD */}
      <div className="flex-1 relative w-full h-full min-h-0 bg-background">
        {/* Floating Historical Info & Status */}
        <div className="absolute top-3 left-4 z-10 flex items-center gap-2 pointer-events-auto">
          {loadingOlder ? (
            <div className="px-3 py-1 rounded-pill bg-card/90 border border-brand-yellow/40 shadow-floating text-xs flex items-center gap-1.5 text-brand-yellow backdrop-blur animate-in fade-in">
              <RefreshCw className="w-3 h-3 animate-spin" />
              <span>{t("actions.loadingHistory")}</span>
            </div>
          ) : hasMoreHistory ? (
            <button
              type="button"
              onClick={fetchOlderKlines}
              className="px-3 py-1 rounded-pill bg-card/80 border border-border hover:border-brand-yellow text-2xs tabular-nums text-muted-foreground hover:text-foreground transition cursor-pointer backdrop-blur shadow-subtle"
            >
              + {t("actions.loadMoreHistory")} ({barsRef.current.length})
            </button>
          ) : (
            <div className="px-3 py-1 rounded-pill bg-card/60 border border-border text-2xs tabular-nums text-muted-foreground">
              {t("actions.historyStart")} ({barsRef.current.length})
            </div>
          )}
        </div>

        <div ref={chartContainerRef} className="w-full h-full cursor-grab active:cursor-grabbing select-none" />
      </div>
    </div>
  );
}
