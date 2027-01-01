import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { TrendingUp, Bot } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useTrackerStore } from "@/lib/trackerStore";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function EquityCurveCard() {
  const { t } = useTranslation();
  const { closedTrades } = useTrackerStore();
  const { autoTradingEnabled } = useBinanceFuturesStore();

  const stats = useMemo(() => {
    if (closedTrades.length === 0) {
      return {
        winRate: 0,
        totalPnl: 0,
        closedCount: 0,
        winCount: 0,
        lossCount: 0,
        status: autoTradingEnabled ? "Bot" : "Stopped",
      };
    }

    let wins = 0;
    let losses = 0;
    let totalPnl = 0;
    closedTrades.forEach((t) => {
      const p = t.realizedPnlUsd ?? 0;
      if (p > 0.001) {
        wins++;
      } else if (p < -0.001) {
        losses++;
      }
      totalPnl += p;
    });

    const evaluatedTrades = wins + losses;
    const winRate = evaluatedTrades > 0 ? Math.round((wins / evaluatedTrades) * 100) : 100;
    return {
      winRate,
      totalPnl,
      closedCount: closedTrades.length,
      winCount: wins,
      lossCount: losses,
      status: autoTradingEnabled ? "Bot" : "Active",
    };
  }, [closedTrades, autoTradingEnabled]);

  // Real Cumulative PnL series starting from $0.00 (Total cumulative profit/loss)
  const chartData = useMemo(() => {
    if (closedTrades.length === 0) {
      return [
        { name: "Start", date: "Start", pnl: 0, tradePnl: 0, label: "Start", symbol: "" },
      ];
    }

    let cumPnl = 0;
    const points = [{ name: "Start", date: "Start", pnl: 0, tradePnl: 0, label: "Start", symbol: "" }];
    const reversed = [...closedTrades].reverse();

    reversed.forEach((t) => {
      const p = t.realizedPnlUsd ?? 0;
      cumPnl += p;
      const date = new Date(t.closedAt || t.openedAt);
      const dateStr = !isNaN(date.getTime())
        ? date.toLocaleDateString("en-US", { month: "numeric", day: "numeric" })
        : "";
      points.push({
        name: `${t.symbol} (${dateStr})`,
        date: dateStr,
        pnl: Number(cumPnl.toFixed(2)),
        tradePnl: Number(p.toFixed(2)),
        label: t.symbol,
        symbol: t.symbol,
      });
    });

    return points;
  }, [closedTrades]);

  const isOverallProfit = stats.totalPnl >= 0;
  const strokeColor = isOverallProfit ? "#0ECB81" : "#F6465D";

  return (
    <Card variant="md" className="h-full p-3.5 sm:p-4 shadow-card flex flex-col justify-between overflow-hidden space-y-2">
      {/* Header + Horizontal Key Stats Strip */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0 pb-2 border-b border-border">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-pill bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30 flex items-center justify-center shadow-subtle">
            <TrendingUp className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-xs sm:text-sm font-extrabold tracking-tight text-foreground">
            {t("dashboard.equity.winLossRatio")}
          </h2>
        </div>

        {/* Key Stats Strip (Robinhood Pill Badges) */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap text-xs">
          <div className="px-2.5 py-1 rounded-pill bg-background border border-border flex items-center gap-1.5 shadow-subtle">
            <span className="font-sans font-medium text-muted-foreground text-2xs">
              {t("dashboard.equity.ratio")}:
            </span>
            <span className={`text-xs font-black tabular-nums ${stats.winRate >= 50 ? "text-financial-up" : "text-financial-down"}`}>
              {stats.winRate}%
            </span>
          </div>

          <div className="px-2.5 py-1 rounded-pill bg-background border border-border flex items-center gap-1.5 shadow-subtle">
            <span className="font-sans font-medium text-muted-foreground text-2xs">
              PnL:
            </span>
            <span className={`text-xs font-black tabular-nums ${stats.totalPnl >= 0 ? "text-financial-up" : "text-financial-down"}`}>
              {stats.totalPnl >= 0 ? "+" : ""}${stats.totalPnl.toFixed(2)}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-pill bg-background border border-border shadow-subtle">
            <span className="font-sans font-medium text-muted-foreground text-2xs">
              {t("dashboard.equity.totalTrades")}:
            </span>
            <span className="font-bold text-foreground text-xs tabular-nums">
              {stats.closedCount}
            </span>
            <span className="text-financial-up font-bold text-xs tabular-nums">({stats.winCount}W</span>
            <span className="text-financial-down font-bold text-xs tabular-nums">/{stats.lossCount}L)</span>
          </div>

          <div className="flex items-center">
            <Badge variant={autoTradingEnabled ? "success" : "neutral"} size="sm">
              <Bot className="w-3 h-3" />
              {autoTradingEnabled ? t("dashboard.botStatusRunning") : t("dashboard.botStatusStopped")}
            </Badge>
          </div>
        </div>
      </div>

      {/* Full-Width Recharts Area Chart: Cumulative Realized PnL */}
      <div className="flex-1 min-h-[140px] w-full pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 15, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="pnlGradientFull" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={strokeColor} stopOpacity={0.45} />
                <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.6} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 9, fontFamily: "'JetBrains Mono', monospace" }}
            />
            <YAxis
              domain={["auto", "auto"]}
              tickLine={false}
              axisLine={false}
              tickFormatter={(val) => `${val >= 0 ? "+" : ""}$${val.toFixed(0)}`}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10, fontFamily: "'JetBrains Mono', monospace" }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
                borderRadius: "16px",
                fontSize: "11px",
                fontFamily: "'JetBrains Mono', monospace",
                padding: "8px 12px",
                boxShadow: "0 16px 48px rgba(0,0,0,0.2)",
              }}
              labelFormatter={(_label, payload) => {
                const item = payload?.[0]?.payload;
                if (!item) return _label;
                if (item.symbol) {
                  return `${item.symbol} (${item.date})`;
                }
                return item.date || item.name || _label;
              }}
              formatter={(value: any, _name: any, item: any) => [
                `${Number(value) >= 0 ? "+" : ""}$${Number(value).toFixed(2)} USDT (${t("dashboard.tradePnl")}: ${Number(item.payload.tradePnl) >= 0 ? "+" : ""}$${Number(item.payload.tradePnl).toFixed(2)})`,
                t("dashboard.cumulativePnl")
              ]}
            />
            <Area
              type="monotone"
              dataKey="pnl"
              stroke={strokeColor}
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#pnlGradientFull)"
              dot={{ r: 3, fill: strokeColor, strokeWidth: 1.5, stroke: "hsl(var(--card))" }}
              activeDot={{ r: 5, fill: strokeColor }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
