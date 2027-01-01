import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  TrendingUp,
  Award,
  Flame,
  ShieldCheck,
  BarChart3,
  Percent,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  CartesianGrid,
} from "recharts";
import { useAdminStore } from "../stores/adminStore";
import { useAuthStore } from "@/features/auth";

export function TradeAnalyticsTab() {
  const { t, i18n } = useTranslation();
  const { accessToken } = useAuthStore();
  const {
    loadAnalyticsOverview,
    leaderboard,
    loadLeaderboard,
    selectedUserAnalytics,
    loadUserAnalytics,
  } = useAdminStore();

  const isVi = i18n.language === "vi";
  const localeStr = isVi ? "vi-VN" : "en-US";

  useEffect(() => {
    loadAnalyticsOverview(accessToken);
    loadLeaderboard(accessToken);
    loadUserAnalytics(accessToken, "");
  }, [accessToken, loadAnalyticsOverview, loadLeaderboard, loadUserAnalytics]);

  const stats = selectedUserAnalytics || {
    total_trades: 0,
    win_rate: 0,
    total_pnl: 0,
    max_drawdown: 0,
    profit_factor: 0,
    longest_win_streak: 0,
    longest_loss_streak: 0,
    equity_curve: [],
    weekly_bars: [],
    recent_trades: [],
  };

  const isPositivePnl = stats.total_pnl >= 0;

  return (
    <div className="space-y-6">
      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-card border border-border rounded-card-md p-3.5 space-y-1 shadow-subtle">
          <div className="flex items-center justify-between text-muted-foreground text-2xs">
            <span>{t("admin.analytics.kpiWinRate")}</span>
            <Percent className="w-3.5 h-3.5 text-brand-yellow" />
          </div>
          <div className="text-lg font-bold tabular-nums text-foreground">{stats.win_rate}%</div>
          <div className="text-2xs text-muted-foreground tabular-nums">
            {stats.win_count || 0} {t("admin.analytics.wins")} / {stats.loss_count || 0} {t("admin.analytics.losses")}
          </div>
        </div>

        <div className="bg-card border border-border rounded-card-md p-3.5 space-y-1 shadow-subtle">
          <div className="flex items-center justify-between text-muted-foreground text-2xs">
            <span>{t("admin.analytics.kpiTotalPnl")}</span>
            <DollarSign className="w-3.5 h-3.5 text-financial-up" />
          </div>
          <div
            className={`text-lg font-bold tabular-nums ${
              isPositivePnl ? "text-financial-up" : "text-financial-down"
            }`}
          >
            {isPositivePnl ? "+" : ""}
            {stats.total_pnl} $
          </div>
          <div className="text-2xs text-muted-foreground tabular-nums">
            {stats.total_trades} {t("admin.analytics.closedTradesUnit")}
          </div>
        </div>

        <div className="bg-card border border-border rounded-card-md p-3.5 space-y-1 shadow-subtle">
          <div className="flex items-center justify-between text-muted-foreground text-2xs">
            <span>{t("admin.analytics.kpiProfitFactor")}</span>
            <TrendingUp className="w-3.5 h-3.5 text-brand-yellow" />
          </div>
          <div className="text-lg font-bold tabular-nums text-foreground">{stats.profit_factor}</div>
          <div className="text-2xs text-muted-foreground">
            {t("admin.analytics.profitFactorDesc")}
          </div>
        </div>

        <div className="bg-card border border-border rounded-card-md p-3.5 space-y-1 shadow-subtle">
          <div className="flex items-center justify-between text-muted-foreground text-2xs">
            <span>{t("admin.analytics.kpiMaxDrawdown")}</span>
            <ShieldCheck className="w-3.5 h-3.5 text-financial-down" />
          </div>
          <div className="text-lg font-bold tabular-nums text-financial-down">
            -{stats.max_drawdown} $
          </div>
          <div className="text-2xs text-muted-foreground">
            {t("admin.analytics.maxDrawdownDesc")}
          </div>
        </div>

        <div className="bg-card border border-border rounded-card-md p-3.5 space-y-1 shadow-subtle">
          <div className="flex items-center justify-between text-muted-foreground text-2xs">
            <span>{t("admin.analytics.kpiWinStreak")}</span>
            <Flame className="w-3.5 h-3.5 text-financial-up" />
          </div>
          <div className="text-lg font-bold tabular-nums text-financial-up">
            {stats.longest_win_streak} {t("admin.analytics.tradesUnit")}
          </div>
          <div className="text-2xs text-muted-foreground">
            {t("admin.analytics.winStreakDesc")}
          </div>
        </div>

        <div className="bg-card border border-border rounded-card-md p-3.5 space-y-1 shadow-subtle">
          <div className="flex items-center justify-between text-muted-foreground text-2xs">
            <span>{t("admin.analytics.kpiLossStreak")}</span>
            <ShieldCheck className="w-3.5 h-3.5 text-financial-down" />
          </div>
          <div className="text-lg font-bold tabular-nums text-financial-down">
            {stats.longest_loss_streak} {t("admin.analytics.tradesUnit")}
          </div>
          <div className="text-2xs text-muted-foreground">
            {t("admin.analytics.lossStreakDesc")}
          </div>
        </div>
      </div>

      {/* Visual Charts: Equity Curve & Weekly Win/Loss */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Equity Curve */}
        <div className="lg:col-span-2 bg-card border border-border rounded-card-md p-4 space-y-3 shadow-card">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-foreground">
                {t("admin.analytics.equityTitle")}
              </h3>
              <p className="text-2xs text-muted-foreground">
                {t("admin.analytics.equitySubtitle")}
              </p>
            </div>
            <span
              className={`font-bold tabular-nums text-xs px-2.5 py-0.5 rounded-full ${
                isPositivePnl ? "bg-financial-up/10 text-financial-up" : "bg-financial-down/10 text-financial-down"
              }`}
            >
              {isPositivePnl ? "+" : ""}
              {stats.total_pnl} USD
            </span>
          </div>

          <div className="h-64 w-full">
            {stats.equity_curve && stats.equity_curve.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.equity_curve}>
                  <defs>
                    <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ECB81" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#0ECB81" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2B313A" opacity={0.5} />
                  <XAxis dataKey="date" stroke="#848E9C" fontSize={10} tickLine={false} />
                  <YAxis stroke="#848E9C" fontSize={10} tickLine={false} unit="$" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#181A20",
                      borderColor: "#2B313A",
                      borderRadius: "8px",
                      fontSize: "11px",
                    }}
                    formatter={(val: any) => [`${val} $`, t("admin.analytics.cumulativePnl")]}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativePnl"
                    stroke="#0ECB81"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#equityGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-xs">
                {t("admin.analytics.noTradesYet")}
              </div>
            )}
          </div>
        </div>

        {/* Weekly Win/Loss Bar Chart */}
        <div className="bg-card border border-border rounded-card-md p-4 space-y-3 shadow-card">
          <div>
            <h3 className="text-xs font-bold text-foreground">
              {t("admin.analytics.weeklyChartTitle")}
            </h3>
            <p className="text-2xs text-muted-foreground">
              {t("admin.analytics.weeklyChartDesc")}
            </p>
          </div>

          <div className="h-64 w-full">
            {stats.weekly_bars && stats.weekly_bars.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.weekly_bars}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2B313A" opacity={0.5} />
                  <XAxis dataKey="week" stroke="#848E9C" fontSize={10} tickLine={false} />
                  <YAxis stroke="#848E9C" fontSize={10} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#181A20",
                      borderColor: "#2B313A",
                      borderRadius: "8px",
                      fontSize: "11px",
                    }}
                  />
                  <Bar dataKey="wins" name={t("admin.analytics.wins")} fill="#0ECB81" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="losses" name={t("admin.analytics.losses")} fill="#F6465D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-xs">
                {t("admin.analytics.noWeeklyData")}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Leaderboard Table */}
      <div className="bg-card border border-border rounded-card-md p-4 space-y-3 shadow-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-brand-yellow" />
            <h3 className="text-xs font-bold text-foreground">
              {t("admin.analytics.leaderboardTitle")}
            </h3>
          </div>
          <span className="text-2xs text-muted-foreground">
            {t("admin.analytics.topTraders")}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-muted-foreground text-2xs">
                <th className="py-2.5 px-3">{t("admin.analytics.colRank")}</th>
                <th className="py-2.5 px-3">{t("admin.analytics.colTrader")}</th>
                <th className="py-2.5 px-3 font-semibold">{t("admin.analytics.colTrades")}</th>
                <th className="py-2.5 px-3 font-semibold">{t("admin.analytics.colWinRate")}</th>
                <th className="py-2.5 px-3 font-semibold">{t("admin.analytics.avgRoi")}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{t("admin.analytics.colPnL")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {leaderboard.map((item, idx) => (
                <tr key={item.user_id} className="hover:bg-muted/20 transition">
                  <td className="py-2.5 px-3 font-bold tabular-nums">
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-2xs tabular-nums ${
                        idx === 0
                          ? "bg-brand-yellow text-brand-dark"
                          : idx === 1
                          ? "bg-muted-foreground/30 text-foreground"
                          : idx === 2
                          ? "bg-amber-700/30 text-amber-500"
                          : "text-muted-foreground"
                      }`}
                    >
                      {item.rank}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-foreground">{item.email}</td>
                  <td className="py-2.5 px-3 tabular-nums">{item.trade_count}</td>
                  <td className="py-2.5 px-3 text-foreground font-semibold tabular-nums">{item.win_rate}%</td>
                  <td className="py-2.5 px-3 text-financial-up tabular-nums">+{item.avg_roi}%</td>
                  <td className="py-2.5 px-3 font-bold text-right tabular-nums">
                    <span className={item.total_pnl >= 0 ? "text-financial-up" : "text-financial-down"}>
                      {item.total_pnl >= 0 ? "+" : ""}
                      {item.total_pnl} $
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Trades Table */}
      <div className="bg-card border border-border rounded-card-md p-4 space-y-3 shadow-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-brand-yellow" />
            <h3 className="text-xs font-bold text-foreground">
              {t("admin.analytics.recentTradesTitle")}
            </h3>
          </div>
          <span className="text-2xs text-muted-foreground tabular-nums">
            {stats.recent_trades?.length || 0} {t("admin.analytics.recentTradesCount")}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-muted-foreground text-2xs">
                <th className="py-2.5 px-3">{t("admin.analytics.colTime")}</th>
                <th className="py-2.5 px-3">{t("admin.analytics.colSymbol")}</th>
                <th className="py-2.5 px-3">{t("admin.analytics.colSide")}</th>
                <th className="py-2.5 px-3">{t("admin.analytics.colEntry")}</th>
                <th className="py-2.5 px-3">{t("admin.analytics.colExit")}</th>
                <th className="py-2.5 px-3">{t("admin.analytics.colLeverage")}</th>
                <th className="py-2.5 px-3">{t("admin.analytics.colStatus")}</th>
                <th className="py-2.5 px-3 text-right">P&L ($)</th>
                <th className="py-2.5 px-3 text-right">ROI %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(stats.recent_trades || []).map((tItem: any) => {
                const isLong = tItem.side === "LONG";
                const isWin = (tItem.pnl || 0) > 0;
                return (
                  <tr key={tItem.id} className="hover:bg-muted/20 transition">
                    <td className="py-2 px-3 text-muted-foreground text-2xs tabular-nums">
                      {tItem.opened_at ? new Date(tItem.opened_at).toLocaleTimeString(localeStr) : "--"}
                    </td>
                    <td className="py-2 px-3 font-bold text-foreground">{tItem.symbol}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`inline-flex items-center gap-0.5 font-bold text-2xs ${
                          isLong ? "text-financial-up" : "text-financial-down"
                        }`}
                      >
                        {isLong ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                        {tItem.side}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-foreground tabular-nums">{tItem.entry_price}</td>
                    <td className="py-2 px-3 text-foreground tabular-nums">{tItem.exit_price || "--"}</td>
                    <td className="py-2 px-3 text-muted-foreground tabular-nums">{tItem.leverage}x</td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-1.5 py-0.5 rounded text-2xs font-semibold ${
                          isWin ? "bg-financial-up/10 text-financial-up" : "bg-financial-down/10 text-financial-down"
                        }`}
                      >
                        {tItem.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">
                      <span className={isWin ? "text-financial-up" : "text-financial-down"}>
                        {isWin ? "+" : ""}
                        {tItem.pnl} $
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">
                      <span className={isWin ? "text-financial-up" : "text-financial-down"}>
                        {isWin ? "+" : ""}
                        {tItem.roi_pct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
