import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  isSameMonth,
  isToday,
} from "date-fns";
import { vi, enUS } from "date-fns/locale";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
} from "lucide-react";
import { useCalendarStore } from "../store/calendarStore";
import type { MacroCalendarEvent, CalendarViewMode } from "../types/macroCalendar.types";
import { DenseDayGroup } from "./DenseDayGroup";
import { TimezoneSelector } from "./TimezoneSelector";
import { VerificationBadge, AnnouncementBadge } from "./VerificationBadge";
import { formatEventValue } from "../services/formatEventValue";
import { cn } from "@/lib/utils";

export function CalendarGrid() {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language.startsWith("vi") ? vi : enUS;

  const {
    viewMode,
    setViewMode,
    anchorDate,
    setAnchorDate,
    setViewAndAnchor,
    navigateAnchor,
    selectedEvent,
    setSelectedEvent,
    timezone,
    isLoading,
    getFilteredEvents,
  } = useCalendarStore();

  const anchor = useMemo(() => new Date(`${anchorDate}T12:00:00`), [anchorDate]);

  // Use the unified getFilteredEvents from store
  const filteredEvents = getFilteredEvents();

  // Helper to format event time in chosen timezone
  const formatEventTime = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleTimeString(i18n.language.startsWith("vi") ? "vi-VN" : "en-US", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "--:--";
    }
  };

  // Days interval generation based on viewMode
  const { days, headerTitle } = useMemo(() => {
    if (viewMode === "month") {
      const monthStart = startOfMonth(anchor);
      const monthEnd = endOfMonth(anchor);
      const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
      const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
      const interval = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
      const title = format(anchor, "LLLL yyyy", { locale: dateLocale });
      return { days: interval, headerTitle: title };
    }

    if (viewMode === "week") {
      const weekStart = startOfWeek(anchor, { weekStartsOn: 1 });
      const weekEnd = endOfWeek(anchor, { weekStartsOn: 1 });
      const interval = eachDayOfInterval({ start: weekStart, end: weekEnd });
      const title = `${format(weekStart, "dd/MM", { locale: dateLocale })} - ${format(weekEnd, "dd/MM/yyyy", { locale: dateLocale })}`;
      return { days: interval, headerTitle: title };
    }

    // Day mode
    const title = format(anchor, "PPPP", { locale: dateLocale });
    return { days: [anchor], headerTitle: title };
  }, [viewMode, anchor, dateLocale]);

  // Number of grid rows for month view to calculate exact proportional heights
  const numRows = useMemo(() => {
    return Math.max(1, Math.ceil(days.length / 7));
  }, [days.length]);

  // Weekday names based on locale
  const weekdayNames = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(start);
      day.setDate(day.getDate() + i);
      return format(day, "EEEEEE", { locale: dateLocale });
    });
  }, [dateLocale]);

  // Map events to day string key (YYYY-MM-DD)
  const eventsByDay = useMemo(() => {
    const map = new Map<string, MacroCalendarEvent[]>();
    for (const e of filteredEvents) {
      try {
        const d = new Date(e.scheduled_at);
        // Date key according to the active timezone
        const dateKey = d.toLocaleDateString("sv-SE", { timeZone: timezone });
        const existing = map.get(dateKey) || [];
        existing.push(e);
        map.set(dateKey, existing);
      } catch {
        const fallbackKey = e.scheduled_at.slice(0, 10);
        const existing = map.get(fallbackKey) || [];
        existing.push(e);
        map.set(fallbackKey, existing);
      }
    }
    return map;
  }, [filteredEvents, timezone]);

  const viewModes: { id: CalendarViewMode; label: string }[] = [
    { id: "month", label: t("macroCalendar.month") },
    { id: "week", label: t("macroCalendar.week") },
    { id: "day", label: t("macroCalendar.day") },
  ];

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 bg-card/70 border border-border/80 rounded-card-lg shadow-subtle overflow-hidden">
      {/* Calendar Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 sm:px-3 sm:py-2 border-b border-border/80 bg-card/80 shrink-0">
        <div className="flex items-center gap-2">
          {/* Today Button */}
          <button
            type="button"
            onClick={() => navigateAnchor("today")}
            className="px-3 py-1.5 rounded-pill bg-card hover:bg-muted border border-border text-xs font-bold text-foreground transition cursor-pointer shadow-subtle"
          >
            {t("macroCalendar.today")}
          </button>

          {/* Prev / Next Nav */}
          <div className="flex items-center rounded-pill bg-card border border-border">
            <button
              type="button"
              onClick={() => navigateAnchor("prev")}
              className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground transition rounded-l-pill cursor-pointer"
              title={t("macroCalendar.prevPeriod")}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigateAnchor("next")}
              className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground transition rounded-r-pill cursor-pointer"
              title={t("macroCalendar.nextPeriod")}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Current Date Title */}
          <div className="flex items-center gap-1.5 pl-1">
            <span className="text-sm font-bold text-foreground tabular-nums capitalize">
              {headerTitle}
            </span>
            {isLoading && (
              <span className="inline-flex items-center text-brand-yellow animate-spin" title={t("macroCalendar.loading")}>
                <RefreshCw className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher */}
          <div className="flex items-center p-0.5 rounded-pill bg-background border border-border shadow-inner">
            {viewModes.map((mode) => {
              const isActive = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={cn(
                    "px-3 py-1 rounded-pill text-2xs font-bold transition-all cursor-pointer",
                    isActive
                      ? "bg-brand-yellow text-black shadow-subtle"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          {/* Timezone Selector */}
          <TimezoneSelector />
        </div>
      </div>

      {/* Grid View Content */}
      {viewMode === "day" ? (
        // Single Day Detailed View
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
          {(() => {
            const dayKey = format(anchor, "yyyy-MM-dd");
            const dayEvents = eventsByDay.get(dayKey) || [];

            if (dayEvents.length === 0) {
              return (
                <div className="p-12 text-center text-xs text-muted-foreground border border-dashed border-border/80 rounded-xl bg-background/50">
                  {t("macroCalendar.noEventsDay")}
                </div>
              );
            }

            return (
              <div className="flex flex-col gap-3 max-w-2xl">
                <span className="text-xs font-bold text-muted-foreground">
                  {t("macroCalendar.eventsCount")}: {dayEvents.length}
                </span>
                {dayEvents.map((e) => {
                  const isHigh = e.impact_level === "high";
                  const isMed = e.impact_level === "medium";
                  const isSelected = selectedEvent?.id === e.id;
                  const isVi = i18n.language.startsWith("vi");
                  const eventName = isVi ? (e.name_vi || e.name) : e.name;
                  const whyItMatters = isVi ? (e.why_it_matters_vi || e.why_it_matters) : (e.why_it_matters || e.why_it_matters_vi);

                  return (
                    <div
                      key={e.id}
                      onClick={() => setSelectedEvent(e)}
                      className={cn(
                        "p-4 rounded-xl border transition-all cursor-pointer bg-card hover:border-brand-yellow/50 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3",
                        isSelected ? "border-brand-yellow ring-1 ring-brand-yellow/30 bg-brand-yellow/5" : "border-border"
                      )}
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded text-2xs font-bold bg-muted text-foreground border border-border">
                            {e.country_or_org}
                          </span>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded text-2xs font-bold border",
                              isHigh
                                ? "bg-financial-down/15 text-financial-down border-financial-down/30"
                                : isMed
                                ? "bg-brand-yellow/15 text-brand-yellow border-brand-yellow/30"
                                : "bg-muted text-muted-foreground border-border"
                            )}
                          >
                            {e.impact_level.toUpperCase()}
                          </span>
                          <span className="text-2xs tabular-nums text-brand-yellow font-semibold flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatEventTime(e.scheduled_at)}
                          </span>
                          <AnnouncementBadge dateBasis={e.date_basis} />
                          <VerificationBadge verification={e.verification} sourcesMatched={e.sources_matched} />
                        </div>
                        <h4 className="text-sm font-bold text-foreground">{eventName}</h4>
                        {whyItMatters && whyItMatters.trim() !== "" && (
                          <p className="text-xs text-muted-foreground line-clamp-1">{whyItMatters}</p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        {e.actual !== null && e.actual !== undefined ? (
                          <div className="text-xs font-bold text-financial-up tabular-nums">
                            {t("macroCalendar.actual")}: {formatEventValue(e.actual, e.scale, e.unit)}
                          </div>
                        ) : (
                          <div className="text-2xs text-brand-yellow font-semibold tabular-nums">
                            {t("macroCalendar.consensus")}: {formatEventValue(e.consensus, e.scale, e.unit)}
                          </div>
                        )}
                        <div className="text-2xs text-muted-foreground tabular-nums">
                          {t("macroCalendar.previous")}: {formatEventValue(e.previous_revised ?? e.previous_original, e.scale, e.unit)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      ) : (
        // Month & Week Grid Table
        <div className="flex-1 flex flex-col overflow-x-auto overflow-y-auto min-w-0 min-h-0">
          {/* Weekday Header Row */}
          <div className="grid grid-cols-7 min-w-[560px] sm:min-w-0 border-b border-border/80 bg-muted/20 text-center text-2xs font-bold text-muted-foreground shrink-0">
            {weekdayNames.map((name) => (
              <div key={name} className="py-2 border-r last:border-r-0 border-border/60 capitalize">
                {name}
              </div>
            ))}
          </div>

          {/* Days Grid Cells */}
          <div
            className={cn(
              "grid grid-cols-7 flex-1 min-h-0 min-w-[560px] sm:min-w-0",
              viewMode === "month" ? "" : "min-h-[550px]"
            )}
            style={
              viewMode === "month"
                ? { gridTemplateRows: `repeat(${numRows}, minmax(0, 1fr))` }
                : undefined
            }
          >
            {days.map((day) => {
              const dayStr = format(day, "yyyy-MM-dd");
              const isCurrentMonth = isSameMonth(day, anchor);
              const isCurrentDay = isToday(day);
              const dayEvents = eventsByDay.get(dayStr) || [];

              return (
                <div
                  key={`${viewMode}-${dayStr}`}
                  onClick={() => setAnchorDate(dayStr)}
                  className={cn(
                    "p-1.5 sm:p-2 border-b border-r last:border-r-0 border-border/60 transition-colors flex flex-col gap-1 cursor-pointer",
                    viewMode === "month"
                      ? "min-h-[85px] overflow-hidden"
                      : "min-h-[550px] overflow-y-auto",
                    isCurrentMonth ? "bg-card/40 hover:bg-card/70" : "bg-muted/10 opacity-50",
                    isCurrentDay && "bg-brand-yellow/5"
                  )}
                >
                  {/* Day Cell Header */}
                  <div className="flex items-center justify-between shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (viewMode === "month") {
                          setViewAndAnchor("week", dayStr);
                        } else {
                          setAnchorDate(dayStr);
                        }
                      }}
                      className={cn(
                        "w-5 h-5 rounded-full flex items-center justify-center text-2xs font-bold tabular-nums transition-transform hover:scale-110 cursor-pointer",
                        isCurrentDay
                          ? "bg-brand-yellow text-black shadow-subtle"
                          : isCurrentMonth
                          ? "text-foreground hover:bg-muted"
                          : "text-muted-foreground hover:bg-muted"
                      )}
                      title={viewMode === "month" ? t("macroCalendar.viewWeekForEvents", "Chuyển sang xem theo tuần") : undefined}
                    >
                      {format(day, "d")}
                    </button>

                    {dayEvents.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (viewMode === "month") {
                            setViewAndAnchor("week", dayStr);
                          }
                        }}
                        className={cn(
                          "text-2xs tabular-nums px-1.5 py-0.5 rounded transition cursor-pointer",
                          viewMode === "month"
                            ? "text-brand-yellow hover:bg-brand-yellow/10 font-bold"
                            : "text-muted-foreground font-semibold"
                        )}
                        title={viewMode === "month" ? t("macroCalendar.viewWeekForEvents", "Chuyển sang xem theo tuần") : undefined}
                      >
                        {dayEvents.length}
                      </button>
                    )}
                  </div>

                  {/* Day Events */}
                  {dayEvents.length > 0 && (
                    <div className={cn("mt-1 flex-1 min-h-0", viewMode === "month" ? "overflow-hidden" : "overflow-y-auto")}>
                      <DenseDayGroup
                        key={`${viewMode}-${dayStr}`}
                        events={dayEvents}
                        maxDisplay={viewMode === "week" ? 100 : 2}
                        onSelectEvent={setSelectedEvent}
                        selectedEventId={selectedEvent?.id}
                        formatEventTime={formatEventTime}
                        onViewMore={() => setViewAndAnchor("week", dayStr)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
