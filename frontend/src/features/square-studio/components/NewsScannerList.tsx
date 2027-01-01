import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Search,
  RefreshCw,
  Newspaper,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  Filter,
  Star,
  RotateCcw,
} from "lucide-react";
import { useSquareStudioStore } from "../store/squareStudioStore";
import type { NewsTopicCategory } from "../types/squareStudio.types";

const AVAILABLE_SOURCES = [
  "Binance Official",
  "CoinDesk",
  "Cointelegraph",
  "Decrypt",
  "The Block",
  "DefiLlama / On-Chain",
];

const TOPIC_CATEGORIES: { id: NewsTopicCategory; labelKey: string }[] = [
  { id: "all", labelKey: "squareStudio.news.catAll" },
  { id: "macro_btc", labelKey: "squareStudio.news.catMacroBtc" },
  { id: "ai_crypto", labelKey: "squareStudio.news.catAiCrypto" },
  { id: "trading_intel", labelKey: "squareStudio.news.catTradingIntel" },
  { id: "eth_l2", labelKey: "squareStudio.news.catEthL2" },
  { id: "defi_rwa", labelKey: "squareStudio.news.catDefiRwa" },
  { id: "regulation", labelKey: "squareStudio.news.catRegulation" },
  { id: "security", labelKey: "squareStudio.news.catSecurity" },
  { id: "altcoins", labelKey: "squareStudio.news.catAltcoins" },
];

const TIME_RANGES = [
  { hours: 6, labelKey: "squareStudio.news.last6h" },
  { hours: 12, labelKey: "squareStudio.news.last12h" },
  { hours: 24, labelKey: "squareStudio.news.last24h" },
  { hours: 48, labelKey: "squareStudio.news.last48h" },
];

export const NewsScannerList: React.FC = () => {
  const { t } = useTranslation();
  const [showSourceFilters, setShowSourceFilters] = useState(false);

  const {
    newsTopics,
    selectedNewsTopicId,
    setSelectedNewsTopicId,
    newsConfig,
    setNewsConfig,
    isFetchingNews,
    fetchNewsTopics,
    toggleExcludeSource,
    togglePrioritySource,
    resetSourceFilters,
    showToast,
  } = useSquareStudioStore();

  const handleRefresh = async () => {
    showToast(
      t("squareStudio.news.refreshingTitle"),
      t("squareStudio.news.refreshingMsg")
    );
    await fetchNewsTopics(true);
  };

  const query = newsConfig.searchKeywords.trim().toLowerCase();
  const hasActiveSourceFilter =
    newsConfig.prioritySources.length > 0 || newsConfig.excludedSources.length > 0;

  const filteredStories = newsTopics
    .filter((story) => {
      // Excluded sources filter: if all sources in the story are excluded, hide the story
      if (newsConfig.excludedSources.length > 0) {
        const hasActiveSource = story.sources.some(
          (s) => !newsConfig.excludedSources.includes(s.name)
        );
        if (!hasActiveSource) return false;
      }
      if (!query) return true;
      const inTitle = story.title.toLowerCase().includes(query);
      const inSummary = story.summary.toLowerCase().includes(query);
      const inSource = story.sources.some((s) => s.name.toLowerCase().includes(query));
      return inTitle || inSummary || inSource;
    })
    .sort((a, b) => {
      // Prioritize stories containing prioritySources
      if (newsConfig.prioritySources.length > 0) {
        const aHasPriority = a.sources.some((s) => newsConfig.prioritySources.includes(s.name));
        const bHasPriority = b.sources.some((s) => newsConfig.prioritySources.includes(s.name));
        if (aHasPriority && !bHasPriority) return -1;
        if (!aHasPriority && bHasPriority) return 1;
      }
      return 0;
    });

  const formatTimeAgo = (isoStr: string) => {
    try {
      const diffMs = Date.now() - new Date(isoStr).getTime();
      const mins = Math.max(1, Math.floor(diffMs / 60000));
      if (mins < 60) {
        return t("squareStudio.news.minsAgo", { count: mins });
      }
      const hours = Math.floor(mins / 60);
      if (hours < 24) {
        return t("squareStudio.news.hoursAgo", { count: hours });
      }
      const days = Math.floor(hours / 24);
      return t("squareStudio.news.daysAgo", { count: days });
    } catch {
      return t("squareStudio.news.justNow");
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col h-full min-h-0 overflow-hidden">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between mb-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <Newspaper className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <span>{t("squareStudio.news.scannerTitle")}</span>
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("squareStudio.news.scannerSubtitle")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isFetchingNews}
            onClick={handleRefresh}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-400 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            title={t("squareStudio.news.refreshTooltip")}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingNews ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{t("squareStudio.news.findNewsBtn")}</span>
          </button>
        </div>
      </div>

      {/* Search Input & Source Filter Button */}
      <div className="shrink-0 flex items-center gap-1.5 mb-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={newsConfig.searchKeywords}
            onChange={(e) => setNewsConfig({ searchKeywords: e.target.value })}
            placeholder={t("squareStudio.news.searchPlaceholder")}
            className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-400 dark:focus:border-blue-400 focus:bg-white dark:focus:bg-slate-800 transition-colors"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowSourceFilters((prev) => !prev)}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
            showSourceFilters || hasActiveSourceFilter
              ? "bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300"
              : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
          title={t("squareStudio.news.filterSourcesBtn")}
        >
          <Filter className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t("squareStudio.news.filterSourcesBtn")}</span>
          {hasActiveSourceFilter && (
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
          )}
        </button>
      </div>

      {/* Expandable Source Filter Panel */}
      {showSourceFilters && (
        <div className="shrink-0 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 mb-2.5 text-2xs animate-fadeIn">
          <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-slate-200/60 dark:border-slate-700/60">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {t("squareStudio.news.sourceFilterTitle")}
            </span>
            {hasActiveSourceFilter && (
              <button
                type="button"
                onClick={resetSourceFilters}
                className="flex items-center gap-1 text-2xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>{t("squareStudio.news.resetSourcesBtn")}</span>
              </button>
            )}
          </div>
          <p className="text-muted-foreground mb-2 leading-tight">
            {t("squareStudio.news.sourceFilterHint")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {AVAILABLE_SOURCES.map((src) => {
              const isExcluded = newsConfig.excludedSources.includes(src);
              const isPriority = newsConfig.prioritySources.includes(src);
              return (
                <div
                  key={src}
                  className={`inline-flex items-center rounded-lg border text-2xs transition-all ${
                    isExcluded
                      ? "bg-slate-100 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-400 opacity-60 line-through"
                      : isPriority
                      ? "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-600 text-amber-900 dark:text-amber-200 font-semibold shadow-2xs"
                      : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => togglePrioritySource(src)}
                    className="p-1 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-l-lg transition-colors cursor-pointer"
                    title={isPriority ? t("squareStudio.news.sourceFilterUnpriority") : t("squareStudio.news.sourceFilterPriority")}
                  >
                    <Star
                      className={`w-2.5 h-2.5 ${
                        isPriority ? "fill-amber-400 text-amber-500" : "text-slate-400"
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleExcludeSource(src)}
                    className="px-1.5 py-1 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                    title={isExcluded ? t("squareStudio.news.sourceFilterInclude") : t("squareStudio.news.sourceFilterExclude")}
                  >
                    {src}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Category Filter Chips */}
      <div className="shrink-0 flex items-center gap-1 overflow-x-auto pb-1.5 mb-2 no-scrollbar">
        {TOPIC_CATEGORIES.map((cat) => {
          const isActive = newsConfig.selectedTopicCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setNewsConfig({ selectedTopicCategory: cat.id })}
              className={`shrink-0 px-2.5 py-1 rounded-lg text-2xs font-medium transition-all cursor-pointer ${
                isActive
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              {t(cat.labelKey as any)}
            </button>
          );
        })}
      </div>

      {/* Time Range Filter Bar */}
      <div className="shrink-0 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1 rounded-xl mb-2 text-2xs border border-slate-200/60 dark:border-slate-700/60">
        <span className="text-muted-foreground flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-400" />
          <span>{t("squareStudio.news.timeRangeLabel")}</span>
        </span>
        <div className="flex items-center gap-1">
          {TIME_RANGES.map((tr) => {
            const isActive = newsConfig.timeRangeHours === tr.hours;
            return (
              <button
                key={tr.hours}
                type="button"
                onClick={() => setNewsConfig({ timeRangeHours: tr.hours })}
                className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {t(tr.labelKey as any)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Clustered News Story Cards List */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
        {isFetchingNews && filteredStories.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center text-center p-4">
            <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mb-2" />
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("squareStudio.news.loadingStories")}
            </p>
            <p className="text-2xs text-muted-foreground mt-1">
              {t("squareStudio.news.loadingStoriesTip")}
            </p>
          </div>
        ) : filteredStories.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center text-center p-4">
            <Layers className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t("squareStudio.news.emptyStories")}
            </p>
            <p className="text-2xs text-muted-foreground mt-1">
              {t("squareStudio.news.emptyStoriesTip")}
            </p>
          </div>
        ) : (
          filteredStories.map((story) => {
            const isSelected = story.id === selectedNewsTopicId;
            const isVerified = story.verification_status === "verified" || story.verified_source_count >= 2;

            return (
              <div
                key={story.id}
                onClick={() => setSelectedNewsTopicId(story.id)}
                className={`p-3 rounded-xl border transition-all cursor-pointer text-left ${
                  isSelected
                    ? "bg-blue-50/60 dark:bg-blue-950/40 border-blue-400 dark:border-blue-600 shadow-2xs"
                    : "bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                {/* Story Title & Badge */}
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                    {story.title}
                  </h4>
                </div>

                {/* Summary */}
                <p className="text-2xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-2 leading-relaxed">
                  {story.summary}
                </p>

                {/* Verification Badge & Source Tags */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-slate-200/50 dark:border-slate-700/50 text-2xs">
                  <div className="flex items-center gap-1.5">
                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium text-2xs border border-emerald-300/60 dark:border-emerald-700">
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                        <span>{story.badge_text || t("squareStudio.news.multiSources", { count: story.verified_source_count })}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-2xs border border-slate-300 dark:border-slate-700">
                        <AlertTriangle className="w-2.5 h-2.5 text-amber-500" />
                        <span>{story.badge_text || t("squareStudio.news.singleSource")}</span>
                      </span>
                    )}

                    {/* Source Name Badges */}
                    <div className="flex items-center gap-1">
                      {story.sources.slice(0, 3).map((s, idx) => {
                        const isPrioritized = newsConfig.prioritySources.includes(s.name);
                        return (
                          <span
                            key={`${s.name}-${idx}`}
                            className={`px-1.5 py-0.5 rounded-md text-2xs font-medium flex items-center gap-0.5 ${
                              isPrioritized
                                ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700"
                                : "bg-slate-200/60 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {isPrioritized && <Star className="w-2 h-2 fill-amber-400 text-amber-500 shrink-0" />}
                            <span>{s.name}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <span className="text-slate-400 dark:text-slate-500 text-2xs whitespace-nowrap">
                    {formatTimeAgo(story.published_at)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
