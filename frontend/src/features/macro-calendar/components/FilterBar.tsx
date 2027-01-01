import { Search, Flame, Star, SlidersHorizontal, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCalendarStore } from "../store/calendarStore";
import type { EventCategory, ImpactLevel } from "../types/macroCalendar.types";
import { cn } from "@/lib/utils";

export function FilterBar() {
  const { t } = useTranslation();
  const {
    filters,
    setFilter,
    resetFilters,
    focusMode,
    setFocusMode,
    followedEventIds,
  } = useCalendarStore();

  const categories: { id: EventCategory | "all"; label: string }[] = [
    { id: "all", label: t("macroCalendar.allEvents") },
    { id: "macro", label: t("macroCalendar.macroEvents") },
    { id: "crypto", label: t("macroCalendar.cryptoEvents") },
  ];

  const impactLevels: { id: ImpactLevel | "all"; label: string }[] = [
    { id: "all", label: t("macroCalendar.allImpacts") },
    { id: "high", label: t("macroCalendar.highImpact") },
    { id: "medium", label: t("macroCalendar.mediumImpact") },
    { id: "low", label: t("macroCalendar.lowImpact") },
  ];

  const countries = [
    { id: "all", label: t("macroCalendar.allCountries") },
    { id: "US", label: t("macroCalendar.countryUS") },
    { id: "EU", label: t("macroCalendar.countryEU") },
    { id: "GB", label: t("macroCalendar.countryGB") },
    { id: "JP", label: t("macroCalendar.countryJP") },
    { id: "Binance", label: t("macroCalendar.countryBinance") },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 p-2 sm:px-3 sm:py-2 rounded-card-lg bg-card/70 border border-border/80 shadow-subtle shrink-0">
      {/* Left: Category Tabs + Focus Mode + Followed */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {/* Category Tabs */}
        <div className="flex items-center p-0.5 rounded-pill bg-background border border-border shadow-inner">
          {categories.map((cat) => {
            const isActive = filters.category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilter("category", cat.id)}
                className={cn(
                  "px-2.5 py-1 rounded-pill text-2xs font-bold transition-all cursor-pointer",
                  isActive
                    ? "bg-brand-yellow text-black shadow-subtle"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Focus Mode Pill Toggle */}
        <button
          type="button"
          onClick={() => setFocusMode(!focusMode)}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-2xs font-bold transition-all cursor-pointer border shadow-subtle",
            focusMode
              ? "bg-financial-down/20 text-financial-down border-financial-down/50 ring-1 ring-financial-down/30"
              : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-brand-yellow/40"
          )}
          title={t("macroCalendar.focusModeDesc")}
        >
          <Flame className={cn("w-3 h-3", focusMode && "animate-pulse text-financial-down")} />
          <span>{t("macroCalendar.focusMode")}</span>
        </button>

        {/* Followed Only Pill Toggle */}
        <button
          type="button"
          onClick={() => setFilter("onlyFollowed", !filters.onlyFollowed)}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-2xs font-bold transition-all cursor-pointer border shadow-subtle",
            filters.onlyFollowed
              ? "bg-brand-yellow/20 text-brand-yellow border-brand-yellow/50"
              : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-brand-yellow/40"
          )}
        >
          <Star className={cn("w-3 h-3", filters.onlyFollowed && "fill-brand-yellow text-brand-yellow")} />
          <span>{t("macroCalendar.followed")} ({followedEventIds.length})</span>
        </button>
      </div>

      {/* Right: Impact + Country Selects + Search Input + Reset Button */}
      <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
        {/* Impact Level Dropdown */}
        <div className="flex items-center gap-1 px-2 py-1 rounded-pill bg-background border border-border text-2xs">
          <SlidersHorizontal className="w-3 h-3 text-brand-yellow shrink-0" />
          <select
            value={filters.impact_level}
            onChange={(e) => setFilter("impact_level", e.target.value as ImpactLevel | "all")}
            aria-label={t("macroCalendar.allImpacts")}
            className="bg-transparent text-foreground font-semibold outline-none cursor-pointer text-2xs pr-1"
          >
            {impactLevels.map((lvl) => (
              <option key={lvl.id} value={lvl.id} className="bg-card text-foreground">
                {lvl.label}
              </option>
            ))}
          </select>
        </div>

        {/* Country / Organization Dropdown */}
        <div className="flex items-center gap-1 px-2 py-1 rounded-pill bg-background border border-border text-2xs">
          <select
            value={filters.country}
            onChange={(e) => setFilter("country", e.target.value)}
            aria-label={t("macroCalendar.allCountries")}
            className="bg-transparent text-foreground font-semibold outline-none cursor-pointer text-2xs pr-1 max-w-[130px] truncate"
          >
            {countries.map((c) => (
              <option key={c.id} value={c.id} className="bg-card text-foreground">
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* Search Input */}
        <div className="relative w-32 sm:w-40">
          <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            placeholder={t("macroCalendar.searchPlaceholder")}
            value={filters.searchQuery}
            onChange={(e) => setFilter("searchQuery", e.target.value)}
            className="w-full bg-background border border-border hover:border-brand-yellow/50 focus:border-brand-yellow text-xs rounded-pill pl-7 pr-2.5 py-1 text-foreground placeholder:text-muted-foreground outline-none transition font-medium"
          />
        </div>

        {/* Reset Filters Button */}
        <button
          type="button"
          onClick={resetFilters}
          className="p-1.5 rounded-pill bg-card border border-border text-muted-foreground hover:text-foreground transition cursor-pointer shrink-0"
          title={t("macroCalendar.resetFilter")}
          aria-label={t("macroCalendar.resetFilter")}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
