import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  RefreshCw,
  Camera,
  TrendingUp,
  TrendingDown,
  Activity,
  Maximize2,
  Minimize2,
  Sliders,
  AlertTriangle,
} from "lucide-react";
import { echarts } from "@/lib/echarts";
import { useSquareStudioStore, formatPrice } from "../store/squareStudioStore";
import type { LiquidationPalette } from "../types/squareStudio.types";

const PALETTES: Record<LiquidationPalette, { name: string; colors: string[]; preview: string }> = {
  classic: {
    name: "Classic",
    colors: [
      "#120a2a", // 0% deep dark void
      "#1a1b4b", // 11% dark navy
      "#134b73", // 22% ocean blue
      "#0f766e", // 33% rich teal
      "#16a34a", // 44% vibrant green
      "#84cc16", // 55% bright lime
      "#eab308", // 66% rich warm yellow
      "#facc15", // 77% vivid sun yellow
      "#fff847", // 88% radiant neon yellow
      "#ffffff", // 100% peak intense core
    ],
    preview: "from-purple-950 via-emerald-500 to-yellow-300",
  },
  magma: {
    name: "Magma",
    colors: [
      "#0b0914",
      "#2d114d",
      "#51127c",
      "#832681",
      "#b73779",
      "#e05c5c",
      "#f18e54",
      "#f6c56f",
      "#fcfdbf",
    ],
    preview: "from-purple-950 via-rose-600 to-amber-200",
  },
  cyber: {
    name: "Cyber",
    colors: [
      "#020617",
      "#0f172a",
      "#1e293b",
      "#0369a1",
      "#0284c7",
      "#06b6d4",
      "#38bdf8",
      "#7dd3fc",
      "#e0f2fe",
    ],
    preview: "from-slate-950 via-sky-600 to-cyan-200",
  },
  gold: {
    name: "Gold",
    colors: [
      "#0c0a09",
      "#1c1917",
      "#292524",
      "#78350f",
      "#92400e",
      "#b45309",
      "#d97706",
      "#f59e0b",
      "#fef08a",
    ],
    preview: "from-stone-950 via-amber-700 to-yellow-300",
  },
};

function formatCompactUsd(val: number): string {
  if (!val || val === 0) return "$0";
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
  if (val >= 1e3) return `$${(val / 1e3).toFixed(0)}K`;
  return `$${val.toFixed(0)}`;
}

export const LiquidationHeatmapPanel: React.FC = () => {
  const { t } = useTranslation();
  const {
    selectedSymbol,
    tokens,
    heatmapData,
    isLoadingHeatmap,
    heatmapError,
    heatmapTimeframe,
    setHeatmapTimeframe,
    heatmapThreshold,
    setHeatmapThreshold,
    heatmapPalette,
    setHeatmapPalette,
    heatmapShowCandles,
    setHeatmapShowCandles,
    fetchLiquidationHeatmap,
    showToast,
    addAttachedImage,
  } = useSquareStudioStore();

  const chartRef = useRef<HTMLDivElement>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<echarts.ECharts | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Active Symbol resolution
  const activeKey = selectedSymbol || (tokens[0]?.key ?? "BTCUSDT");
  const cleanSymbol = activeKey.toUpperCase().replace("$", "").replace("USDT", "");
  const pairTitle = `Binance ${cleanSymbol}/USDT Liquidation Heatmap`;

  // 1-Hour Auto-Refresh Lifecycle (only when page is active)
  useEffect(() => {
    // Initial fetch if no data
    if (!heatmapData || heatmapData.symbol !== `${cleanSymbol}USDT`) {
      fetchLiquidationHeatmap(false);
    }

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchLiquidationHeatmap(false);
      }
    }, 3600000); // 1 hour

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && heatmapData) {
        // If age exceeds 1h upon tab revisit, refresh
        const lastUpdated = new Date(heatmapData.updated_at).getTime();
        if (Date.now() - lastUpdated > 3600000) {
          fetchLiquidationHeatmap(false);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [cleanSymbol, fetchLiquidationHeatmap]);

  // CoinGlass Dynamic Scaling & Rich Yellow Density Contrast
  const processedMatrix = useMemo(() => {
    if (!heatmapData || !heatmapData.matrix) return [];
    const maxVal = heatmapData.max_intensity || 1;
    // Threshold (0.0 to 1.0, default 0.5) filters background noise
    const cutoff = maxVal * (heatmapThreshold * 0.08);
    // Square-root contrast boost: expands mid/high volume walls into vibrant lime and glowing yellow
    // At default 0.5: gamma ~ 0.52, elevating medium-to-large liquidation walls into vibrant yellow
    const gamma = 0.42 + heatmapThreshold * 0.20;
    const result: [number, number, number, number][] = [];

    for (const [tIdx, pIdx, val] of heatmapData.matrix) {
      if (val >= cutoff) {
        const norm = Math.min(1, Math.max(0, val / maxVal));
        const displayVal = Math.pow(norm, gamma) * maxVal;
        result.push([tIdx, pIdx, displayVal, val]);
      }
    }
    return result;
  }, [heatmapData, heatmapThreshold]);

  // Dedicated ECharts initialization & ResizeObserver lifecycle effect (runs once on mount)
  useEffect(() => {
    if (!chartRef.current) return;

    if (!chartInstanceRef.current) {
      chartInstanceRef.current = echarts.init(chartRef.current, "dark", {
        renderer: "canvas",
      });
    }

    const handleResize = () => {
      const chart = chartInstanceRef.current;
      if (!chart) return;
      chart.resize();
      if (chartContainerRef.current) {
        const h = chartContainerRef.current.clientHeight;
        if (h > 220) {
          chart.setOption({
            visualMap: {
              itemHeight: Math.max(250, Math.min(550, Math.round(h * 0.72))),
            },
          });
        }
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        handleResize();
      });
      if (chartContainerRef.current) {
        resizeObserver.observe(chartContainerRef.current);
      }
      if (chartRef.current && chartRef.current !== chartContainerRef.current) {
        resizeObserver.observe(chartRef.current);
      }
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (chartInstanceRef.current) {
        chartInstanceRef.current.dispose();
        chartInstanceRef.current = null;
      }
    };
  }, []);

  // ECharts Option Update
  useEffect(() => {
    if (!chartRef.current) return;

    if (!chartInstanceRef.current) {
      chartInstanceRef.current = echarts.init(chartRef.current, "dark", {
        renderer: "canvas",
      });
    }

    const chart = chartInstanceRef.current;
    if (!heatmapData || !heatmapData.timestamps || heatmapData.timestamps.length === 0) {
      chart.clear();
      return;
    }

    const timestamps = heatmapData.timestamps;
    const prices = heatmapData.prices;
    const maxVal = heatmapData.max_intensity || 100;
    const activeColors = PALETTES[heatmapPalette]?.colors || PALETTES.classic.colors;

    const formattedPriceLabels = prices.map((p) => {
      return p >= 100 ? Math.round(p).toLocaleString() : p.toFixed(2);
    });

    const priceMin = heatmapData.price_min;
    const priceMax = heatmapData.price_max;

    // Convert klines for candlestick overlay: [open, close, lowest, highest]
    const candleData = heatmapData.klines.map((k) => [
      k[1], // open
      k[2], // close
      k[3], // lowest
      k[4], // highest
    ]);

    const containerH = chartRef.current?.clientHeight || 0;
    const vmHeight =
      containerH > 220
        ? Math.max(250, Math.min(550, Math.round(containerH * 0.72)))
        : 260;

    const option: echarts.EChartsOption = {
      backgroundColor: "#0b0f19",
      animation: false,
      grid: {
        top: 20,
        bottom: 26,
        left: 58,
        right: 68,
      },
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(15, 23, 42, 0.95)",
        borderColor: "#334155",
        borderWidth: 1,
        textStyle: {
          color: "#f8fafc",
          fontSize: 12,
        },
        formatter: (params: any) => {
          if (params.seriesType === "heatmap") {
            const timeStr = timestamps[params.value[0]] || "";
            const priceVal = prices[params.value[1]] || 0;
            const volVal = params.value[3] ?? params.value[2];
            return `
              <div style="font-size: 11px; line-height: 1.4;">
                <div style="color: #94a3b8; margin-bottom: 2px;">${timeStr}</div>
                <div>Price: <strong style="color: #f59e0b;">${formatPrice(priceVal)}</strong></div>
                <div>Liquidation Vol: <strong style="color: #38bdf8;">${formatCompactUsd(volVal)}</strong></div>
              </div>
            `;
          } else if (params.seriesType === "candlestick") {
            const timeStr = timestamps[params.dataIndex] || "";
            const o = params.value[1];
            const c = params.value[2];
            const l = params.value[3];
            const h = params.value[4];
            return `
              <div style="font-size: 11px; line-height: 1.4;">
                <div style="color: #94a3b8; margin-bottom: 2px;">${timeStr} (Supercharts)</div>
                <div>Open: ${formatPrice(o)}</div>
                <div>High: ${formatPrice(h)}</div>
                <div>Low: ${formatPrice(l)}</div>
                <div>Close: <strong style="color: ${c >= o ? "#22c55e" : "#ef4444"};">${formatPrice(c)}</strong></div>
              </div>
            `;
          }
          return "";
        },
      },
      xAxis: {
        type: "category",
        data: timestamps,
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: {
          color: "#94a3b8",
          fontSize: 10,
          interval: Math.max(1, Math.floor(timestamps.length / 14)),
          showMinLabel: true,
          showMaxLabel: true,
        },
        splitLine: { show: false },
      },
      yAxis: [
        {
          type: "category",
          data: formattedPriceLabels,
          show: false,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
        {
          type: "value",
          min: priceMin,
          max: priceMax,
          position: "right",
          axisLine: { lineStyle: { color: "#334155" } },
          axisLabel: {
            color: "#94a3b8",
            fontSize: 10,
            formatter: (v: number) => formatPrice(v),
          },
          splitLine: {
            show: true,
            lineStyle: { color: "rgba(51, 65, 85, 0.20)", type: "dashed" },
          },
        },
      ],
      visualMap: {
        min: 0,
        max: maxVal,
        calculable: false,
        orient: "vertical",
        left: 4,
        top: "center",
        itemWidth: 16,
        itemHeight: vmHeight,
        text: [formatCompactUsd(maxVal), "$0"],
        textGap: 8,
        textStyle: { color: "#94a3b8", fontSize: 10, fontWeight: "bold" },
        inRange: {
          color: activeColors,
        },
      },
      series: [
        {
          name: "Liquidation Leverage",
          type: "heatmap",
          data: processedMatrix,
          progressive: 0,
          itemStyle: {
            borderWidth: 0,
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 8,
              shadowColor: "rgba(0, 0, 0, 0.8)",
            },
          },
        },
        ...(heatmapShowCandles
          ? [
              {
                name: "Supercharts",
                type: "candlestick" as const,
                yAxisIndex: 1,
                data: candleData,
                itemStyle: {
                  color: "rgba(34, 197, 94, 0.85)",
                  color0: "rgba(239, 68, 68, 0.85)",
                  borderColor: "#22c55e",
                  borderColor0: "#ef4444",
                },
                barMaxWidth: 5,
              },
            ]
          : []),
      ],
    };

    chart.setOption(option, true);
    chart.resize();
  }, [heatmapData, processedMatrix, heatmapPalette, heatmapShowCandles]);

  // Capture Heatmap to Clipboard & Attach to Post (RAM-only, zero disk download)
  const handleCapture = useCallback(async () => {
    if (!chartInstanceRef.current) return;
    setIsCapturing(true);

    try {
      const dataUrl = chartInstanceRef.current.getDataURL({
        type: "png",
        pixelRatio: 2,
        backgroundColor: "#0b0f19",
      });

      // 1. Copy directly to clipboard as PNG Blob (no disk download)
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
        }
      } catch {
        // Fallback if clipboard write permission is restricted
      }

      // 2. Automatically attach to active post editor draft in RAM
      addAttachedImage(dataUrl);

      showToast(
        t("squareStudio.toasts.heatmapCapturedTitle"),
        t("squareStudio.toasts.heatmapCapturedMsg")
      );
    } catch (err: any) {
      showToast(
        t("squareStudio.toasts.publishErrorTitle"),
        err.message || "Failed to capture heatmap"
      );
    } finally {
      setIsCapturing(false);
    }
  }, [addAttachedImage, showToast, t]);

  const stats = heatmapData?.stats;
  const currentPrice = stats?.current_price ?? (tokens.find((t) => t.key === activeKey)?.rawPrice ?? 0);
  const upside = stats?.upside_magnet;
  const downside = stats?.downside_magnet;

  return (
    <div
      ref={containerRef}
      className={`bg-slate-950 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col min-h-0 overflow-hidden transition-all duration-200 ${
        isFullscreen ? "fixed inset-3 z-50 shadow-2xl bg-slate-950" : "h-full"
      }`}
    >
      {/* Top Header & Controls Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-semibold text-slate-100 tracking-tight">
                {pairTitle}
              </h3>
              <span className="text-2xs px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-medium">
                Live Futures
              </span>
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <span>{t("squareStudio.editor.realtimePriceLabel")}: <strong className="text-amber-400 tabular-nums">{currentPrice > 0 ? formatPrice(currentPrice) : "--"}</strong></span>
              {heatmapData?.stale ? (
                <span className="text-2xs text-amber-500">
                  (Stale data • {Math.round((heatmapData.age_seconds ?? 0) / 60)}m ago)
                </span>
              ) : heatmapData?.cached ? (
                <span className="text-2xs text-slate-500">
                  (Cached 1h • {heatmapData.age_seconds ?? 0}s ago)
                </span>
              ) : null}
            </p>
          </div>
        </div>

        {/* Right Controls: Timeframe, Palette, Threshold Slider, Supercharts, Screenshot, Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Timeframe Selector (Default 1 Week) */}
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
            {(["24h", "3d", "1w"] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setHeatmapTimeframe(tf)}
                className={`px-2 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  heatmapTimeframe === tf
                    ? "bg-amber-400 text-slate-950 font-semibold shadow-2xs"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tf === "1w" ? "1 week" : tf === "24h" ? "24h" : "3d"}
              </button>
            ))}
          </div>

          {/* Color Palette Switcher */}
          <div className="hidden sm:flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-1">
            {(Object.keys(PALETTES) as LiquidationPalette[]).map((p) => {
              const pal = PALETTES[p];
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setHeatmapPalette(p)}
                  title={`Color: ${pal.name}`}
                  className={`w-4 h-4 rounded-full bg-gradient-to-r ${pal.preview} transition-all cursor-pointer ${
                    heatmapPalette === p
                      ? "ring-2 ring-amber-400 scale-110"
                      : "opacity-70 hover:opacity-100"
                  }`}
                />
              );
            })}
          </div>

          {/* Liquidity Threshold Slider (Default 0.5) */}
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-lg text-xs text-slate-300">
            <Sliders className="w-3 h-3 text-slate-400" />
            <span className="text-xs tabular-nums text-slate-300 whitespace-nowrap">
              Threshold: <strong className="text-amber-400">{heatmapThreshold.toFixed(2)}</strong>
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={heatmapThreshold}
              onChange={(e) => setHeatmapThreshold(parseFloat(e.target.value))}
              className="w-14 sm:w-20 accent-amber-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              title="Filter liquidation noise (Default: 0.5)"
            />
          </div>

          {/* Supercharts Candlestick Overlay Toggle */}
          <label className="flex items-center gap-1 text-xs text-slate-400 cursor-pointer select-none bg-slate-900 border border-slate-800 px-2 py-1 rounded-lg hover:text-slate-200">
            <input
              type="checkbox"
              checked={heatmapShowCandles}
              onChange={(e) => setHeatmapShowCandles(e.target.checked)}
              className="rounded accent-amber-400 w-3 h-3 cursor-pointer"
            />
            <span className="hidden md:inline">Supercharts</span>
          </label>

          {/* Quick Capture Button (for Clipboard & Post Attachment) */}
          <button
            type="button"
            onClick={handleCapture}
            disabled={isCapturing || isLoadingHeatmap}
            className="p-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 hover:text-amber-200 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium shadow-2xs"
            title={t("squareStudio.editor.captureTooltip")}
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden lg:inline text-xs">{t("squareStudio.editor.captureBtn")}</span>
          </button>

          {/* Manual Refresh Button (Bypass cache) */}
          <button
            type="button"
            onClick={() => fetchLiquidationHeatmap(true)}
            disabled={isLoadingHeatmap}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Refresh Liquidation Data (Force update)"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHeatmap ? "animate-spin text-amber-400" : ""}`} />
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title={isFullscreen ? "Minimize" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Attribution Magnet Statistics Bar */}
      <div className="shrink-0 py-1.5 px-2 mt-1.5 bg-slate-900/70 border border-slate-800/60 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {upside && (
            <div className="flex items-center gap-1 text-rose-400">
              <TrendingUp className="w-3 h-3" />
              <span>Upside Magnet:</span>
              <strong className="tabular-nums font-semibold text-rose-300">{formatPrice(upside.price)}</strong>
              <span className="text-2xs text-rose-400/80 tabular-nums">({upside.distance_pct > 0 ? `+${upside.distance_pct}` : upside.distance_pct}%)</span>
              <span className="text-2xs text-slate-400">[{formatCompactUsd(upside.volume_usd)}]</span>
            </div>
          )}

          {downside && (
            <div className="flex items-center gap-1 text-emerald-400">
              <TrendingDown className="w-3 h-3" />
              <span>Downside Magnet:</span>
              <strong className="tabular-nums font-semibold text-emerald-300">{formatPrice(downside.price)}</strong>
              <span className="text-2xs text-emerald-400/80 tabular-nums">({downside.distance_pct}%)</span>
              <span className="text-2xs text-slate-400">[{formatCompactUsd(downside.volume_usd)}]</span>
            </div>
          )}
        </div>

        {stats?.magnet_bias && (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 text-2xs">Net Bias:</span>
            <span
              className={`px-2 py-0.5 rounded-md text-2xs font-semibold tracking-wide ${
                stats.magnet_bias === "BULLISH_MAGNET"
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  : stats.magnet_bias === "BEARISH_MAGNET"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-slate-800 text-slate-300 border border-slate-700"
              }`}
            >
              {stats.magnet_bias === "BULLISH_MAGNET"
                ? "UPWARD MAGNET (Short Squeeze Hunt)"
                : stats.magnet_bias === "BEARISH_MAGNET"
                ? "DOWNWARD MAGNET (Long Cascade Hunt)"
                : "BALANCED CLUSTERS"}
            </span>
          </div>
        )}
      </div>

      {/* Main ECharts Heatmap Container */}
      <div
        ref={chartContainerRef}
        className="flex-1 min-h-[190px] relative mt-1.5 overflow-hidden rounded-xl border border-slate-900 bg-[#0b0f19]"
      >
        {isLoadingHeatmap && !heatmapData && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-xs gap-2">
            <RefreshCw className="w-6 h-6 text-amber-400 animate-spin" />
            <span className="text-xs text-slate-300">
              Calculating Binance Futures Liquidation Heatmap...
            </span>
          </div>
        )}

        {heatmapError && !heatmapData && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/90 gap-2 p-4 text-center">
            <AlertTriangle className="w-6 h-6 text-rose-400" />
            <span className="text-xs text-rose-300">{heatmapError}</span>
            <button
              type="button"
              onClick={() => fetchLiquidationHeatmap(true)}
              className="mt-1 px-3 py-1 bg-amber-400 text-slate-950 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <div ref={chartRef} className="absolute inset-0 w-full h-full" />
      </div>
    </div>
  );
};
