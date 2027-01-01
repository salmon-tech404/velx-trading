import React from "react";
import { useTranslation } from "react-i18next";
import { Search, RefreshCw } from "lucide-react";
import { useSquareStudioStore, formatPrice } from "../store/squareStudioStore";

export const TokenScannerList: React.FC = () => {
  const { t } = useTranslation();
  const {
    tokens,
    selectedSymbol,
    setSelectedSymbol,
    addCustomToken,
    searchQuery,
    setSearchQuery,
    directionFilter,
    setDirectionFilter,
    isRefreshing,
    fetchLiveTokens,
    showToast,
  } = useSquareStudioStore();

  const handleRefresh = async () => {
    showToast(
      t("squareStudio.toasts.scannerRefreshedTitle"),
      t("squareStudio.toasts.scannerRefreshedMsg")
    );
    await fetchLiveTokens();
  };

  const query = searchQuery.trim().toUpperCase().replace("$", "");
  const filteredTokens = tokens.filter((token) => {
    const matchesSearch =
      !query ||
      token.symbol.toUpperCase().includes(query) ||
      token.key.toUpperCase().includes(query);

    if (!matchesSearch) return false;
    if (directionFilter === "long") return token.direction === "LONG";
    if (directionFilter === "short") return token.direction === "SHORT";
    return true;
  });

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col h-full min-h-0 overflow-hidden">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {t("squareStudio.scanner.title")}
            </h3>
            <p className="text-2xs text-muted-foreground">
              {t("squareStudio.scanner.subtitle")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-2xs px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-medium border border-emerald-200 dark:border-emerald-800">
            {t("squareStudio.scanner.realtime")}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-amber-600 transition-colors"
            title={t("squareStudio.scanner.refreshTooltip")}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="shrink-0 relative mb-2">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t("squareStudio.scanner.searchPlaceholder")}
          className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-400 dark:focus:border-amber-400 focus:bg-white dark:focus:bg-slate-800 transition-colors"
        />
      </div>

      {/* Direction Filters */}
      <div className="shrink-0 grid grid-cols-3 gap-1 mb-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-2xs">
        <button
          type="button"
          onClick={() => setDirectionFilter("all")}
          className={`py-1 px-1 rounded-lg text-center transition-all ${
            directionFilter === "all"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-normal"
          }`}
        >
          {t("squareStudio.scanner.all")} ({tokens.length})
        </button>
        <button
          type="button"
          onClick={() => setDirectionFilter("long")}
          className={`py-1 px-1 rounded-lg text-center transition-all ${
            directionFilter === "long"
              ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-semibold"
              : "text-emerald-600/80 hover:text-emerald-700 dark:text-emerald-400/80 font-normal"
          }`}
        >
          🟢 {t("squareStudio.scanner.long")}
        </button>
        <button
          type="button"
          onClick={() => setDirectionFilter("short")}
          className={`py-1 px-1 rounded-lg text-center transition-all ${
            directionFilter === "short"
              ? "bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-xs font-semibold"
              : "text-rose-600/80 hover:text-rose-700 dark:text-rose-400/80 font-normal"
          }`}
        >
          🔴 {t("squareStudio.scanner.short")}
        </button>
      </div>

      {/* Token List */}
      <div className="space-y-1 custom-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-1">
        {isRefreshing && filteredTokens.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground flex flex-col items-center justify-center">
            <RefreshCw className="w-5 h-5 animate-spin text-amber-500 mb-2" />
            <span>{t("squareStudio.scanner.loading")}</span>
          </div>
        ) : filteredTokens.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted-foreground flex flex-col items-center gap-2.5">
            <div>{t("squareStudio.scanner.noResults")}</div>
            {query.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  const clean = query.replace("USDT", "").replace("USDC", "");
                  const customKey = query.endsWith("USDC") ? `${clean}USDC` : `${clean}USDT`;
                  addCustomToken({
                    key: customKey,
                    symbol: `$${clean}`,
                    direction: "LONG",
                    rawPrice: 0,
                    change: "+0.00%",
                    score: 85,
                  });
                }}
                className="mt-1 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>➕ {t("squareStudio.scanner.selectCustomToken", { token: `$${query.replace("USDT", "").replace("USDC", "")}` })}</span>
              </button>
            )}
          </div>
        ) : (
          filteredTokens.map((token) => {
            const isSelected = token.key === selectedSymbol;
            const isLong = token.direction === "LONG";
            const badgeClass = isLong
              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800"
              : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800";
            const itemBorder = isSelected
              ? "border-2 border-amber-400 bg-amber-50/50 dark:bg-amber-950/20 shadow-xs"
              : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/80 dark:hover:bg-slate-800/40";

            return (
              <div
                key={token.key}
                style={{ contentVisibility: "auto", containIntrinsicSize: "42px" }}
                onClick={() => setSelectedSymbol(token.key)}
                className={`py-2 px-2.5 rounded-xl ${itemBorder} cursor-pointer transition-all flex items-center justify-between`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />}
                  <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-medium text-2xs text-slate-700 dark:text-slate-300 shrink-0">
                    {token.symbol.replace("$", "").slice(0, 1)}
                  </div>
                  <span className="text-xs font-semibold tracking-tight text-slate-800 dark:text-slate-200 truncate">
                    {token.symbol}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className={`px-1.5 py-0.5 rounded text-2xs font-semibold ${badgeClass}`}>
                    {token.direction}
                  </span>
                  <div className="text-right min-w-[68px]">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {formatPrice(token.rawPrice)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
