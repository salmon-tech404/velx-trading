import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Layers, TrendingUp, TrendingDown, X, Loader2, Trash2 } from "lucide-react";
import { useTrackerStore } from "@/lib/trackerStore";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

interface UnifiedPosition {
  id: string;
  symbol: string;
  direction: "LONG" | "SHORT";
  size: number | string;
  entryPrice: number;
  markPrice: number;
  pnlUsd: number;
  pnlPct: number;
  tpPrice?: number;
  tpPct?: number;
  leverage: number;
  isLive: boolean;
}

export function OrdersPositionsCard() {
  const { t } = useTranslation();
  const { activeTrades, closeTrade, recordManualClosedTrade, closeAllActiveTrades } = useTrackerStore();
  const {
    livePositions,
    closeLivePosition,
    syncAccountData,
  } = useBinanceFuturesStore();

  const [closingSymbols, setClosingSymbols] = useState<Set<string>>(new Set());
  const [isClosingAll, setIsClosingAll] = useState(false);

  const handleClosePosition = async (pos: UnifiedPosition) => {
    if (closingSymbols.has(pos.symbol)) return;

    try {
      setClosingSymbols((prev) => new Set(prev).add(pos.symbol));
      toast.loading(t("dashboard.toast.closingPosition", { symbol: pos.symbol, defaultValue: `Closing position for ${pos.symbol} on Binance...` }), { id: `close-${pos.symbol}` });

      const isClosed = await closeLivePosition(pos.symbol);
      if (!isClosed) {
        toast.error(
          t("dashboard.toast.closeError", {
            symbol: pos.symbol,
            message: "Binance rejected position close",
            defaultValue: `Failed to close position ${pos.symbol} on Binance.`
          }),
          { id: `close-${pos.symbol}` }
        );
        return;
      }

      const matchingTrade = activeTrades.find((t) => t.symbol === pos.symbol);
      const closePrice = pos.markPrice || pos.entryPrice;
      if (matchingTrade) {
        closeTrade(matchingTrade.id, closePrice, "MANUAL");
      } else {
        recordManualClosedTrade({
          symbol: pos.symbol,
          direction: pos.direction,
          entryPrice: pos.entryPrice,
          exitPrice: closePrice,
          closePrice: closePrice,
          realizedPnlUsd: pos.pnlUsd,
          realizedPnlPct: pos.pnlPct,
          leverage: pos.leverage,
          marginUsd: pos.entryPrice > 0 ? (Number(pos.size) * pos.entryPrice) / (pos.leverage || 10) : 50,
          status: "MANUAL",
          closeReason: "MANUAL",
        });
      }

      await syncAccountData();
      const pnlSign = pos.pnlUsd >= 0 ? "+" : "";
      toast.success(
        t("dashboard.toast.closeSuccess", {
          symbol: pos.symbol,
          pnlSign,
          pnlUsd: pos.pnlUsd.toFixed(2),
          pnlPct: pos.pnlPct.toFixed(2),
          defaultValue: `Position ${pos.symbol} closed successfully!`
        }),
        { id: `close-${pos.symbol}` }
      );
    } catch (err: any) {
      console.error(`Close position error for ${pos.symbol}:`, err);
      toast.error(t("dashboard.toast.closeError", { symbol: pos.symbol, message: err?.message || String(err), defaultValue: `Error closing position ${pos.symbol}` }), { id: `close-${pos.symbol}` });
    } finally {
      setClosingSymbols((prev) => {
        const next = new Set(prev);
        next.delete(pos.symbol);
        return next;
      });
    }
  };

  const handleCloseAllPositions = async () => {
    if (displayPositions.length === 0 || isClosingAll) return;

    try {
      setIsClosingAll(true);
      toast.loading(t("dashboard.toast.closingAll", "Closing all active positions on Binance..."), { id: "close-all" });

      for (const pos of displayPositions) {
        try {
          const isClosed = await closeLivePosition(pos.symbol);
          if (!isClosed) continue;
          const matchingTrade = activeTrades.find((t) => t.symbol === pos.symbol);
          const closePrice = pos.markPrice || pos.entryPrice;
          if (matchingTrade) {
            closeTrade(matchingTrade.id, closePrice, "MANUAL_CLOSE_ALL");
          } else {
            recordManualClosedTrade({
              symbol: pos.symbol,
              direction: pos.direction,
              entryPrice: pos.entryPrice,
              exitPrice: closePrice,
              closePrice: closePrice,
              realizedPnlUsd: pos.pnlUsd,
              realizedPnlPct: pos.pnlPct,
              leverage: pos.leverage,
              marginUsd: pos.entryPrice > 0 ? (Number(pos.size) * pos.entryPrice) / (pos.leverage || 10) : 50,
              status: "MANUAL_CLOSE_ALL",
              closeReason: "MANUAL_CLOSE_ALL",
            });
          }
        } catch (err) {
          console.error(`Failed to close position ${pos.symbol}:`, err);
        }
      }

      closeAllActiveTrades();
      await syncAccountData();
      toast.success(t("dashboard.toast.closeAllSuccess", "All positions closed successfully!"), { id: "close-all" });
    } catch (err: any) {
      toast.error(t("dashboard.toast.closeAllError", { message: err?.message || String(err), defaultValue: "Error closing all positions" }), { id: "close-all" });
    } finally {
      setIsClosingAll(false);
    }
  };

  // 1. Strictly 100% Real Binance Live Positions (Source of Truth)
  const displayPositions: UnifiedPosition[] = (livePositions || []).map((lp, idx) => {
    const isLong = lp.direction === "LONG" || Number(lp.positionAmt) > 0;
    const amt = Math.abs(Number(lp.positionAmt));
    const formattedSize = amt >= 10 ? amt.toFixed(1) : amt >= 1 ? amt.toFixed(2) : amt.toFixed(3);
    const entryP = Number(lp.entryPrice || 0);
    const markP = Number(lp.markPrice || entryP);
    const matchingTrade = activeTrades.find((t) => t.symbol === lp.symbol);
    const tpPrice = matchingTrade?.tp1;
    const lev = Number(lp.leverage || matchingTrade?.leverage || 10);
    const pnlUsd = Number(lp.unRealizedProfit || 0);

    // Calculate True ROI % exactly as Binance does
    const pnlPct = entryP > 0
      ? (isLong ? (markP - entryP) / entryP : (entryP - markP) / entryP) * lev * 100
      : 0;

    const tpPct = tpPrice && entryP > 0
      ? (isLong ? (tpPrice - entryP) / entryP : (entryP - tpPrice) / entryP) * lev * 100
      : undefined;

    return {
      id: `live-pos-${lp.symbol}-${idx}`,
      symbol: lp.symbol,
      direction: isLong ? "LONG" : "SHORT",
      size: formattedSize,
      entryPrice: entryP,
      markPrice: markP,
      pnlUsd,
      pnlPct,
      tpPrice,
      tpPct,
      leverage: lev,
      isLive: true,
    };
  });

  return (
    <Card variant="md" className="h-full p-3.5 shadow-card flex flex-col justify-between overflow-hidden">
      {/* Header + Close All Button */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-pill bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30 flex items-center justify-center shadow-subtle">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-xs sm:text-sm font-extrabold tracking-tight text-foreground flex items-center gap-1.5">
            {t("dashboard.ordersPositions")}
            <span className="text-2xs text-muted-foreground font-normal px-2 py-0.5 rounded-pill bg-background border border-border tabular-nums">
              {displayPositions.length}
            </span>
          </h2>
        </div>

        {/* Close All Button */}
        {displayPositions.length > 0 && (
          <button
            type="button"
            onClick={handleCloseAllPositions}
            disabled={isClosingAll}
            className="flex items-center gap-1 px-3 py-1 rounded-pill text-2xs font-bold bg-financial-down/15 hover:bg-financial-down/25 text-financial-down border border-financial-down/30 transition cursor-pointer disabled:opacity-50 shadow-subtle min-h-[30px]"
            title={t("dashboard.closeAllPositions")}
            aria-label={t("dashboard.closeAllPositions")}
          >
            {isClosingAll ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Trash2 className="w-3 h-3" />
            )}
            <span>{t("dashboard.closeAllPositions")}</span>
          </button>
        )}
      </div>

      {/* Flat Table Layout with flex scroll */}
      <div className="flex-1 min-h-[90px] overflow-y-auto scrollbar-thin">
        {displayPositions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[85px] text-center p-3 text-muted-foreground space-y-1">
            <Layers className="w-5 h-5 text-muted-foreground/60 mb-1" />
            <p className="text-xs font-bold text-foreground">{t("dashboard.noActivePositions")}</p>
            <p className="text-2xs text-muted-foreground">{t("dashboard.noActivePositionsHint")}</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-2xs font-sans font-bold text-muted-foreground">
                <th className="pb-2 font-semibold">{t("dashboard.symbol")}</th>
                <th className="pb-2 font-semibold">{t("dashboard.type")}</th>
                <th className="pb-2 text-right font-semibold">{t("dashboard.size")}</th>
                <th className="pb-2 text-right font-semibold">{t("dashboard.entry")}</th>
                <th className="pb-2 text-right font-semibold">{t("dashboard.takeProfit")}</th>
                <th className="pb-2 text-right font-semibold">PNL (ROI %)</th>
                <th className="pb-2 text-right font-semibold">{t("dashboard.action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {displayPositions.map((pos) => {
                const isLong = pos.direction === "LONG";
                const isProfit = pos.pnlUsd >= 0;
                const isClosing = closingSymbols.has(pos.symbol);

                return (
                  <tr key={pos.id} className="hover:bg-muted/40 transition">
                    <td className="py-2 font-extrabold text-foreground tracking-tight">
                      {pos.symbol}
                    </td>
                    <td className="py-2">
                      <Badge variant={isLong ? "success" : "danger"} size="xs">
                        {isLong ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                        {isLong ? "Long" : "Short"}
                      </Badge>
                    </td>
                    <td className="py-2 text-right font-medium text-muted-foreground tabular-nums">
                      {pos.size}
                    </td>
                    <td className="py-2 text-right text-foreground font-semibold tabular-nums">
                      ${pos.entryPrice.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 4 })}
                    </td>
                    {/* TP Column (Take Profit & Target %) */}
                    <td className="py-2 text-right">
                      {pos.tpPrice ? (
                        <div className="space-y-0.5">
                          <div className="font-bold text-foreground tabular-nums">
                            ${pos.tpPrice.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 4 })}
                          </div>
                          {pos.tpPct !== undefined && (
                            <div className="text-2xs text-financial-up font-bold tabular-nums">
                              +{pos.tpPct.toFixed(1)}%
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground/60">—</span>
                      )}
                    </td>
                    {/* PnL Column (ROI %) Binance Standard */}
                    <td className="py-2 text-right">
                      <div className={`font-bold text-xs tabular-nums leading-tight ${isProfit ? "text-financial-up" : "text-financial-down"}`}>
                        {isProfit ? "+" : ""}${pos.pnlUsd.toFixed(2)} USDT
                      </div>
                      <div className={`text-2xs font-bold tabular-nums leading-tight ${isProfit ? "text-financial-up" : "text-financial-down"}`}>
                        {isProfit ? "+" : ""}{pos.pnlPct.toFixed(2)}%
                      </div>
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleClosePosition(pos)}
                        disabled={isClosing}
                        title={t("dashboard.closePosition")}
                        aria-label={t("dashboard.closePosition")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill text-2xs font-bold bg-financial-down/15 hover:bg-financial-down/25 text-financial-down border border-financial-down/30 transition cursor-pointer disabled:opacity-50 min-h-[28px]"
                      >
                        {isClosing ? (
                          <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        ) : (
                          <X className="w-2.5 h-2.5" />
                        )}
                        <span>{t("dashboard.close")}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}
