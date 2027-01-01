import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CalendarDays,
  RefreshCw,
  AlertTriangle,
  LayoutGrid,
  List,
  Clock,
} from "lucide-react";
import { useCalendarStore } from "./store/calendarStore";
import { FilterBar } from "./components/FilterBar";
import { CalendarGrid } from "./components/CalendarGrid";
import { EventDetailPanel } from "./components/EventDetailPanel";
import { VerificationBadge, AnnouncementBadge } from "./components/VerificationBadge";
import { formatEventValue } from "./services/formatEventValue";
import { cn } from "@/lib/utils";

export function MacroCalendarPage() {
  const { t, i18n } = useTranslation();
  const {
    isLoading,
    error,
    sync,
    fetchEvents,
    selectedEvent,
    setSelectedEvent,
    timezone,
    getFilteredEvents,
  } = useCalendarStore();

  const [layoutMode, setLayoutMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // Unified filtered events shared across both Grid and List views
  const filteredEvents = getFilteredEvents();

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col bg-background text-foreground select-none overflow-hidden font-sans">
      {/* Constrained Max-Width Centered Container (Unified with Tracker, Screener, StrategyLab) */}
      <div className="max-w-[1600px] mx-auto w-full h-full flex flex-col p-3 sm:p-4 space-y-3 min-h-0 overflow-hidden">
        {/* 1. Page Top Header Strip */}
        <div className="flex items-center justify-between gap-3 p-3 rounded-card-lg border border-border bg-card/60 backdrop-blur shrink-0 shadow-subtle">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-pill bg-brand-yellow/10 border border-brand-yellow/30 flex items-center justify-center text-brand-yellow shadow-subtle shrink-0">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-foreground flex items-center gap-2 truncate">
                <span>{t("macroCalendar.title")}</span>
                <span className="hidden sm:inline text-2xs font-normal px-2 py-0.5 rounded-pill bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30 shrink-0">
                  {t("macroCalendar.badge")}
                </span>
              </h1>
              <p className="text-2xs text-muted-foreground hidden sm:block truncate">
                {t("macroCalendar.subtitle")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Switch Grid vs List Layout */}
            <div className="flex items-center p-0.5 rounded-pill bg-card border border-border shadow-inner">
              <button
                type="button"
                onClick={() => setLayoutMode("grid")}
                className={cn(
                  "px-2.5 py-1 rounded-pill text-2xs font-bold transition-all cursor-pointer flex items-center gap-1",
                  layoutMode === "grid"
                    ? "bg-brand-yellow text-black shadow-subtle"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title={t("macroCalendar.viewGridTooltip")}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t("macroCalendar.grid")}</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode("list")}
                className={cn(
                  "px-2.5 py-1 rounded-pill text-2xs font-bold transition-all cursor-pointer flex items-center gap-1",
                  layoutMode === "list"
                    ? "bg-brand-yellow text-black shadow-subtle"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title={t("macroCalendar.viewListTooltip")}
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t("macroCalendar.list")}</span>
              </button>
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => fetchEvents()}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-card border border-border hover:border-brand-yellow/50 text-2xs font-semibold transition cursor-pointer text-muted-foreground hover:text-foreground shadow-subtle disabled:opacity-50"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin text-brand-yellow")} />
              <span className="hidden sm:inline">{t("macroCalendar.refresh")}</span>
            </button>
          </div>
        </div>

        {/* 2. Compact Integrated Filter Bar */}
        <FilterBar />

        {/* 3. Sync Status Banner / Store Error Alert */}
        {(() => {
          const isError = error || sync?.macro?.status === "error" || sync?.crypto?.status === "error";
          const isStale = !isError && (sync?.macro?.status === "stale" || sync?.crypto?.status === "stale");

          if (isError) {
            return (
              <div className="p-2.5 rounded-card-sm bg-financial-down/10 border border-financial-down/30 text-financial-down flex items-center justify-between gap-2 text-xs shrink-0 shadow-subtle">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error || t("calendar.sync.errorBanner")}</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchEvents()}
                  disabled={isLoading}
                  className="px-2.5 py-1 rounded bg-financial-down/20 hover:bg-financial-down/30 text-financial-down text-2xs font-bold border border-financial-down/40 transition cursor-pointer"
                >
                  {t("calendar.sync.retry")}
                </button>
              </div>
            );
          }

          if (isStale) {
            const rawTime = sync?.macro?.last_synced_at || sync?.crypto?.last_synced_at;
            let formattedSyncTime = rawTime || "--:--";
            if (rawTime) {
              try {
                formattedSyncTime = new Date(rawTime).toLocaleTimeString(
                  i18n.language.startsWith("vi") ? "vi-VN" : "en-US",
                  { timeZone: timezone, hour: "2-digit", minute: "2-digit" }
                );
              } catch {
                formattedSyncTime = rawTime;
              }
            }

            return (
              <div className="p-2.5 rounded-card-sm bg-amber-500/10 border border-amber-500/30 text-amber-500 flex items-center justify-between gap-2 text-xs shrink-0 shadow-subtle">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{t("calendar.sync.staleBanner", { time: formattedSyncTime })}</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchEvents()}
                  disabled={isLoading}
                  className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 text-2xs font-bold border border-amber-500/40 transition cursor-pointer"
                >
                  {t("calendar.sync.retry")}
                </button>
              </div>
            );
          }

          return null;
        })()}

        {/* 4. Master-Detail Interactive Stage (Split View from lg >= 1024px) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
          {/* Left Panel: Calendar Grid or Tabular List (7 cols on lg, 8 cols on xl) */}
          <div className="lg:col-span-7 xl:col-span-8 h-full min-h-0 flex flex-col overflow-hidden">
            {layoutMode === "grid" ? (
              <CalendarGrid />
            ) : (
              // Enhanced Tabular List View
              <div className="flex-1 min-h-0 flex flex-col bg-card/70 border border-border/80 rounded-card-lg shadow-subtle overflow-hidden">
                <div className="flex items-center justify-between text-2xs text-muted-foreground font-semibold px-3.5 py-2.5 border-b border-border/80 bg-card/80 shrink-0">
                  <span>{t("macroCalendar.eventsCount")} ({filteredEvents.length})</span>
                  <span>{t("macroCalendar.orderChronological")}</span>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                  {isLoading && filteredEvents.length === 0 ? (
                    <div className="flex items-center justify-center p-12 text-xs text-muted-foreground">
                      <RefreshCw className="w-4 h-4 animate-spin text-brand-yellow mr-2" />
                      {t("macroCalendar.loading")}
                    </div>
                  ) : filteredEvents.length === 0 ? (
                    <div className="p-12 text-center text-xs text-muted-foreground">
                      {t("macroCalendar.noEvents")}
                    </div>
                  ) : (
                    filteredEvents.map((event) => {
                      const isSelected = selectedEvent?.id === event.id;
                      const isHigh = event.impact_level === "high";
                      const isMed = event.impact_level === "medium";
                      const isVi = i18n.language.startsWith("vi");
                      const eventName = isVi ? (event.name_vi || event.name) : event.name;
                      const whyItMatters = isVi ? (event.why_it_matters_vi || event.why_it_matters) : (event.why_it_matters || event.why_it_matters_vi);
                      const eventDate = new Date(event.scheduled_at);
                      const formattedTime = eventDate.toLocaleString(isVi ? "vi-VN" : "en-US", {
                        timeZone: timezone,
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      });

                      return (
                        <div
                          key={event.id}
                          onClick={() => setSelectedEvent(event)}
                          className={cn(
                            "p-3 rounded-card-md border transition-all cursor-pointer bg-card/80 hover:bg-card hover:border-brand-yellow/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-subtle",
                            isSelected
                              ? "border-brand-yellow bg-brand-yellow/5 ring-1 ring-brand-yellow/30"
                              : "border-border/70"
                          )}
                        >
                          <div className="flex flex-col gap-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded text-2xs font-bold bg-muted text-foreground border border-border">
                                {event.country_or_org}
                              </span>
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-bold border",
                                  isHigh
                                    ? "bg-financial-down/15 text-financial-down border-financial-down/30"
                                    : isMed
                                    ? "bg-brand-yellow/15 text-brand-yellow border-brand-yellow/30"
                                    : "bg-muted text-muted-foreground border-border"
                                )}
                              >
                                <span
                                  className={cn(
                                    "w-1.5 h-1.5 rounded-full",
                                    isHigh ? "bg-financial-down animate-pulse" : isMed ? "bg-brand-yellow" : "bg-muted-foreground"
                                  )}
                                />
                                {event.impact_level.toUpperCase()}
                              </span>
                              <span className="text-2xs tabular-nums text-brand-yellow font-semibold flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formattedTime}
                              </span>
                              <AnnouncementBadge dateBasis={event.date_basis} />
                              <VerificationBadge verification={event.verification} sourcesMatched={event.sources_matched} />
                            </div>
                            <h4 className="text-xs font-bold text-foreground truncate">{eventName}</h4>
                            {whyItMatters && whyItMatters.trim() !== "" && (
                              <p className="text-2xs text-muted-foreground line-clamp-1">{whyItMatters}</p>
                            )}
                          </div>

                          <div className="flex sm:flex-col items-end justify-between sm:justify-center border-t sm:border-t-0 sm:border-l border-border/60 pt-2 sm:pt-0 sm:pl-3 min-w-[130px] text-right shrink-0">
                            <span className="text-2xs text-muted-foreground">{event.period || t("macroCalendar.currentPeriod")}</span>
                            {event.actual !== null && event.actual !== undefined ? (
                              <span className="text-xs font-bold text-financial-up tabular-nums">
                                {t("macroCalendar.actual")}: {formatEventValue(event.actual, event.scale, event.unit)}
                              </span>
                            ) : (
                              <span className="text-2xs text-brand-yellow font-semibold tabular-nums">
                                {t("macroCalendar.consensus")}: {formatEventValue(event.consensus, event.scale, event.unit)}
                              </span>
                            )}
                            <span className="text-2xs text-muted-foreground tabular-nums">
                              {t("macroCalendar.previous")}: {formatEventValue(event.previous_revised ?? event.previous_original, event.scale, event.unit)}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Dedicated Event Detail Inspector (5 cols on lg, 4 cols on xl) */}
          <div className="hidden lg:flex lg:col-span-5 xl:col-span-4 h-full min-h-0 flex-col overflow-hidden">
            <EventDetailPanel
              event={selectedEvent}
              onClose={() => setSelectedEvent(null)}
            />
          </div>
        </div>

        {/* 5. Mobile / Tablet Drawer (<lg) when an event is selected */}
        {selectedEvent && (
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-card border-t border-border rounded-t-card-lg max-h-[85vh] h-[85vh] flex flex-col overflow-hidden shadow-floating animate-in slide-in-from-bottom">
              <div className="p-2 flex justify-center border-b border-border/40 shrink-0">
                <div className="w-12 h-1 rounded-full bg-muted-foreground/40" />
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <EventDetailPanel
                  event={selectedEvent}
                  onClose={() => setSelectedEvent(null)}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
