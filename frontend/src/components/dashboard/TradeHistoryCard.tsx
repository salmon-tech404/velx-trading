import { useTranslation } from "react-i18next";
import { History, Trash2 } from "lucide-react";
import { useTrackerStore, type TrackedTrade } from "@/lib/trackerStore";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export function TradeHistoryCard() {
  const { t } = useTranslation();
  const { closedTrades, clearHistory, deleteTrade } = useTrackerStore();

  const handleClear = async () => {
    try {
      await clearHistory();
      toast.info(t("dashboard.toast.historyCleared"));
    } catch {
      toast.error(t("common.error"));
    }
  };

  const handleDelete = async (id: string, symbol: string) => {
    try {
      await deleteTrade(id);
      toast.info(t("dashboard.toast.tradeDeleted", { symbol }));
    } catch {
      toast.error(t("common.error"));
    }
  };

  const displayTrades: TrackedTrade[] = closedTrades;

  return (
    <Card variant="md" className="h-full p-3 sm:p-3.5 flex flex-col justify-between overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-full bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30">
            <History className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-xs font-bold tracking-tight text-foreground flex items-center gap-1.5">
            {t("dashboard.tradeHistory")}
            <span className="px-2 py-0.5 rounded-full bg-muted text-2xs tabular-nums font-medium text-muted-foreground">
              {displayTrades.length}
            </span>
          </h2>
        </div>

        {displayTrades.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleClear}
            className="text-muted-foreground hover:text-financial-down hover:bg-financial-down/10 border border-border"
          >
            {t("dashboard.clearHistory")}
          </Button>
        )}
      </div>

      {/* Compact Rows or Clean Empty State */}
      <div className="flex-1 min-h-[100px] overflow-y-auto space-y-1.5 pr-1 text-xs scrollbar-thin">
        {displayTrades.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[90px] text-center p-4 text-muted-foreground space-y-1.5">
            <History className="w-5 h-5 text-muted-foreground/60" />
            <p className="text-xs font-medium text-foreground">{t("dashboard.noTradeHistory")}</p>
            <p className="text-2xs text-muted-foreground">{t("dashboard.noTradeHistoryHint")}</p>
          </div>
        ) : (
          displayTrades.map((trade) => {
            const isWin = (trade.realizedPnlUsd ?? 0) >= 0;
            const pnlUsd = trade.realizedPnlUsd ?? 0;
            const pnlPct = trade.realizedPnlPct ?? 0;

            return (
              <div
                key={trade.id}
                className="flex items-center justify-between p-2.5 rounded-card-sm bg-background/70 hover:bg-muted/50 transition border border-border"
              >
                {/* Left Info */}
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-foreground text-xs font-sans">{trade.symbol}</span>
                    <Badge variant={trade.direction === "LONG" ? "success" : "danger"} size="xs">
                      {trade.direction === "LONG" ? "Long" : "Short"}
                    </Badge>
                    <Badge variant={isWin ? "success" : "danger"} size="xs">
                      {isWin ? t("dashboard.tradeWin") : t("dashboard.tradeLoss")}
                    </Badge>
                  </div>
                  <div className="text-2xs text-muted-foreground truncate">
                    {t("common.entryPrice")}{" "}
                    <b className="text-foreground tabular-nums">
                      ${trade.entryPrice.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 4 })}
                    </b>{" "}
                    → {t("common.closePrice")}{" "}
                    <b className="text-foreground tabular-nums">
                      ${(trade.closePrice ?? trade.entryPrice).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 4 })}
                    </b>
                    {trade.closeReason && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-muted text-2xs text-muted-foreground">
                        {trade.closeReason}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right PnL & Delete */}
                <div className="flex items-center gap-2.5 shrink-0 ml-2">
                  <div className="text-right tabular-nums">
                    <div className={`font-bold text-xs leading-tight ${isWin ? "text-financial-up" : "text-financial-down"}`}>
                      {isWin ? "+" : "-"}${Math.abs(pnlUsd).toFixed(2)} USDT
                    </div>
                    <div className={`text-2xs font-semibold leading-tight mt-0.5 ${isWin ? "text-financial-up" : "text-financial-down"}`}>
                      {isWin ? "+" : ""}{pnlPct.toFixed(2)}%
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(trade.id, trade.symbol)}
                    title={t("common.deleteRecord")}
                    aria-label={t("common.deleteRecord")}
                    className="p-1.5 rounded-full text-muted-foreground hover:text-financial-down hover:bg-financial-down/10 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
