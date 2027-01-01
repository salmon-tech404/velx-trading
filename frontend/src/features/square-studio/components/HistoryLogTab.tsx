import React from "react";
import { useTranslation } from "react-i18next";
import { Eye, Heart, ExternalLink, FileText, Trash2, Loader2 } from "lucide-react";
import { useSquareStudioStore, cleanNum } from "../store/squareStudioStore";
import type { SignalStatus } from "../types/squareStudio.types";

export function formatPublishedTime(val: string, t: (key: any) => string): string {
  if (!val) return t("squareStudio.history.justNow");
  if (val === "V\u1eeba xong" || val === "Just now" || val === "justNow") {
    return t("squareStudio.history.justNow");
  }
  if (val.startsWith("H\u00f4m nay, ") || val.startsWith("Today, ")) {
    const timePart = val.split(", ")[1];
    return `${t("squareStudio.history.today")}, ${timePart}`;
  }
  if (val.startsWith("H\u00f4m qua, ") || val.startsWith("Yesterday, ")) {
    const timePart = val.split(", ")[1];
    return `${t("squareStudio.history.yesterday")}, ${timePart}`;
  }
  const date = new Date(val);
  if (!isNaN(date.getTime())) {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    if (diffMs >= 0 && diffMs < 2 * 60 * 1000) {
      return t("squareStudio.history.justNow");
    }
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();

    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    const timeStr = `${hh}:${mm}`;

    if (isToday) return `${t("squareStudio.history.today")}, ${timeStr}`;
    if (isYesterday) return `${t("squareStudio.history.yesterday")}, ${timeStr}`;
    return `${date.toLocaleDateString()}, ${timeStr}`;
  }
  return val;
}

export const HistoryLogTab: React.FC = () => {
  const { t } = useTranslation();
  const { history, historyFilter, setHistoryFilter, clearHistory, showToast } =
    useSquareStudioStore();
  const [isClearing, setIsClearing] = React.useState(false);

  const handleClearHistory = async () => {
    if (!window.confirm(t("squareStudio.history.clearConfirm"))) {
      return;
    }
    setIsClearing(true);
    try {
      await clearHistory();
      showToast(
        t("squareStudio.history.clearSuccessTitle"),
        t("squareStudio.history.clearSuccessMsg")
      );
    } finally {
      setIsClearing(false);
    }
  };

  const totalPosts = history.length;
  const winCount = history.filter((h) => h.status.includes("tp")).length;
  const lossCount = history.filter((h) => h.status === "sl_hit").length;
  const signalPosts = history.filter((h) => h.status !== "published").length;
  const winRate = signalPosts > 0 ? ((winCount / signalPosts) * 100).toFixed(1) : "0.0";
  const totalViews = history.reduce((acc, h) => acc + h.views, 0);
  const formattedViews =
    totalViews > 1000 ? `${(totalViews / 1000).toFixed(1)}K` : totalViews.toString();

  const filteredHistory = history.filter((item) => {
    if (historyFilter === "win") return item.status.includes("tp");
    if (historyFilter === "loss") return item.status === "sl_hit";
    return true;
  });

  const renderStatusBadge = (status: SignalStatus) => {
    switch (status) {
      case "tp1_hit":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {t("squareStudio.history.statusTp1")}
          </span>
        );
      case "tp2_hit":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {t("squareStudio.history.statusTp2")}
          </span>
        );
      case "tp3_hit":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {t("squareStudio.history.statusTp3")}
          </span>
        );
      case "published":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs bg-slate-50 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            {t("squareStudio.history.statusPublished")}
          </span>
        );
      case "sl_hit":
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            {t("squareStudio.history.statusSl")}
          </span>
        );
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {/* 4 Minimal KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-2xs">
          <div className="text-xs text-muted-foreground font-normal">
            {t("squareStudio.history.kpiTotal")}
          </div>
          <div className="text-lg font-medium tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {totalPosts}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              {t("squareStudio.history.kpiTotalUnit")}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-2xs">
          <div className="text-xs text-muted-foreground font-normal">
            {t("squareStudio.history.kpiWinrate")}
          </div>
          <div className="text-lg font-medium tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {winRate}%{" "}
            <span className="text-xs font-normal text-emerald-600/80 dark:text-emerald-400/80">
              ({winCount} {t("squareStudio.history.kpiWinUnit")})
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-2xs">
          <div className="text-xs text-muted-foreground font-normal">
            {t("squareStudio.history.kpiLoss")}
          </div>
          <div className="text-lg font-medium tabular-nums text-rose-600 dark:text-rose-400 mt-0.5">
            {lossCount}{" "}
            <span className="text-xs font-normal text-rose-600/80 dark:text-rose-400/80">
              {t("squareStudio.history.kpiLossUnit")}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-2xs">
          <div className="text-xs text-muted-foreground font-normal">
            {t("squareStudio.history.kpiViews")}
          </div>
          <div className="text-lg font-medium tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
            {formattedViews}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              {t("squareStudio.history.kpiViewsUnit")}
            </span>
          </div>
        </div>
      </div>

      {/* Main List Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3.5">
        {/* Header & Quick Filter Pills */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              {t("squareStudio.history.listTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("squareStudio.history.listSubtitle")}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            {/* Filters: All | Target Hit | Stop Loss */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-normal">
              <button
                type="button"
                onClick={() => setHistoryFilter("all")}
                className={`px-3 py-1.5 rounded-lg transition-all font-normal ${
                  historyFilter === "all"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {t("squareStudio.history.filterAll")} ({totalPosts})
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter("win")}
                className={`px-3 py-1.5 rounded-lg transition-all font-normal ${
                  historyFilter === "win"
                    ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 shadow-2xs"
                    : "text-emerald-700 dark:text-emerald-400 hover:text-emerald-900"
                }`}
              >
                🟢 {t("squareStudio.history.filterWin")} ({winCount})
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter("loss")}
                className={`px-3 py-1.5 rounded-lg transition-all font-normal ${
                  historyFilter === "loss"
                    ? "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 shadow-2xs"
                    : "text-rose-700 dark:text-rose-400 hover:text-rose-900"
                }`}
              >
                🔴 {t("squareStudio.history.filterLoss")} ({lossCount})
              </button>
            </div>

            {/* Clear History Button */}
            {totalPosts > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                disabled={isClearing}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/80 transition-all cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                title={t("squareStudio.history.clearBtn")}
              >
                {isClearing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                )}
                <span>{t("squareStudio.history.clearBtn")}</span>
              </button>
            )}
          </div>
        </div>

        {/* Responsive Table Container (No Horizontal Scroll) */}
        <div className="overflow-x-hidden pb-2 w-full">
          {/* Table Header with Grid Layout */}
          <div className="grid grid-cols-12 items-center gap-2 sm:gap-4 px-3 sm:px-4 py-2 mb-1 text-2xs text-muted-foreground font-normal tracking-wider w-full">
            <div className="col-span-4 sm:col-span-3">{t("squareStudio.history.thTokenTime")}</div>
            <div className="col-span-5 sm:col-span-4">{t("squareStudio.history.thPricePlan")}</div>
            <div className="hidden lg:block col-span-2 text-center">{t("squareStudio.history.thEngagement")}</div>
            <div className="col-span-3 sm:col-span-2 text-center">{t("squareStudio.history.thStatus")}</div>
            <div className="hidden sm:block sm:col-span-1 text-right pr-2">{t("squareStudio.history.thActions")}</div>
          </div>

          {/* List Rows */}
          <div className="w-full space-y-2">
            {filteredHistory.length === 0 ? (
              <div className="py-12 px-4 text-center flex flex-col items-center justify-center bg-slate-50/50 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <FileText className="w-8 h-8 text-slate-400 mb-2 opacity-60" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t("squareStudio.history.emptyTitle")}
                </p>
                <p className="text-xs text-muted-foreground mt-1 max-w-md">
                  {t("squareStudio.history.emptySubtitle")}
                </p>
              </div>
            ) : (
              filteredHistory.map((item) => {
                const isLong = item.direction === "LONG";
                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 items-center gap-2 sm:gap-4 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 rounded-xl px-3 sm:px-4 py-3 transition-colors text-xs font-normal w-full"
                  >
                    {/* Col 1: Token & Time */}
                    <div className="col-span-4 sm:col-span-3 flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.symbol}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-2xs font-normal shrink-0 ${
                          isLong
                            ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800"
                            : "text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800"
                        }`}
                      >
                        {item.direction}
                      </span>
                      <span className="text-muted-foreground text-2xs hidden sm:inline truncate">
                        {formatPublishedTime(item.publishedAt, t)}
                      </span>
                    </div>

                    {/* Col 2: Price Plan */}
                    <div className="col-span-5 sm:col-span-4 min-w-0">
                      <div className="inline-flex flex-wrap items-center gap-1 sm:gap-1.5 tabular-nums text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-slate-100 dark:border-slate-800 text-2xs sm:text-xs shadow-2xs">
                        <span>E: {cleanNum(item.entry, item.symbol)}</span>
                        <span className="text-slate-300 dark:text-slate-600">➔</span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          TP1: {cleanNum(item.tp1, item.symbol)}
                        </span>
                        {item.tp2 != null && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600 hidden md:inline">|</span>
                            <span
                              className={`hidden md:inline ${
                                item.status.includes("tp2") || item.status.includes("tp3")
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-slate-500"
                              }`}
                            >
                              TP2: {cleanNum(item.tp2, item.symbol)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Col 3: Engagement */}
                    <div className="hidden lg:flex col-span-2 items-center justify-center gap-2.5 text-muted-foreground">
                      <span className="flex items-center gap-1" title="Views">
                        <Eye className="w-3.5 h-3.5 text-slate-400" />
                        <span className="tabular-nums text-xs">{item.views.toLocaleString()}</span>
                      </span>
                      <span className="flex items-center gap-1" title="Likes">
                        <Heart className="w-3.5 h-3.5 text-rose-400" />
                        <span className="tabular-nums text-xs">{item.likes}</span>
                      </span>
                    </div>

                    {/* Col 4: Status */}
                    <div className="col-span-3 sm:col-span-2 flex items-center justify-center">
                      {renderStatusBadge(item.status)}
                    </div>

                    {/* Col 5: Action Button */}
                    <div className="hidden sm:flex sm:col-span-1 items-center justify-end pr-1">
                      <a
                        href={item.squareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-slate-100 transition-colors text-xs font-medium shadow-2xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
