import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { MacroCalendarEvent } from "../types/macroCalendar.types";
import { VerificationBadge, AnnouncementBadge } from "./VerificationBadge";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";

interface DenseDayGroupProps {
  events: MacroCalendarEvent[];
  maxDisplay?: number;
  onSelectEvent: (event: MacroCalendarEvent) => void;
  selectedEventId?: string;
  formatEventTime: (isoStr: string) => string;
  onViewMore?: () => void;
}

export function DenseDayGroup({
  events,
  maxDisplay = 2,
  onSelectEvent,
  selectedEventId,
  formatEventTime,
  onViewMore,
}: DenseDayGroupProps) {
  const { t, i18n } = useTranslation();

  // Sort events so high impact comes first
  const sorted = useMemo(() => {
    return [...events].sort((a, b) => {
      const score = (lvl: string) => (lvl === "high" ? 3 : lvl === "medium" ? 2 : 1);
      return score(b.impact_level) - score(a.impact_level);
    });
  }, [events]);

  // Dynamic threshold: If there are multiple High events, prioritize showing them (up to 3)
  const highCount = sorted.filter((e) => e.impact_level === "high").length;
  const effectiveMaxDisplay = Math.max(maxDisplay, Math.min(highCount, 3));

  const visibleEvents = sorted.slice(0, effectiveMaxDisplay);
  const hiddenCount = sorted.length - effectiveMaxDisplay;

  return (
    <div className="flex flex-col gap-1 w-full">
      {visibleEvents.map((event) => {
        const isSelected = selectedEventId === event.id;
        const isHigh = event.impact_level === "high";
        const isMed = event.impact_level === "medium";
        const isVi = i18n.language.startsWith("vi");
        const eventName = isVi ? (event.name_vi || event.name) : event.name;
        const impactLabel = isVi ? (event.impact_label_vi || event.impact_label) : (event.impact_label || event.impact_label_vi);
        const accessibleLabel = `${eventName} (${event.impact_level} impact, ${formatEventTime(event.scheduled_at)})`;

        return (
          <div
            key={event.id}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEvent(event);
            }}
            tabIndex={0}
            role="button"
            aria-label={accessibleLabel}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectEvent(event);
              }
            }}
            className={cn(
              "px-1.5 py-1 rounded text-2xs truncate cursor-pointer transition-all flex items-center gap-1 border",
              isHigh
                ? "bg-financial-down/15 border-financial-down/30 text-foreground hover:bg-financial-down/25"
                : isMed
                ? "bg-brand-yellow/15 border-brand-yellow/30 text-foreground hover:bg-brand-yellow/25"
                : "bg-muted/50 border-border/70 text-muted-foreground hover:bg-muted",
              isSelected && "ring-1 ring-brand-yellow border-brand-yellow font-bold"
            )}
            title={`${eventName} (${impactLabel})`}
          >
            <span
              className={cn(
                "w-1.5 h-1.5 rounded-full shrink-0",
                isHigh ? "bg-financial-down animate-pulse" : isMed ? "bg-brand-yellow" : "bg-muted-foreground"
              )}
            />
            <span className="text-2xs tabular-nums text-muted-foreground shrink-0">
              {formatEventTime(event.scheduled_at)}
            </span>
            <AnnouncementBadge dateBasis={event.date_basis} className="shrink-0" />
            <VerificationBadge verification={event.verification} sourcesMatched={event.sources_matched} className="shrink-0" />
            <span className="font-semibold truncate">{eventName}</span>
          </div>
        );
      })}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onViewMore) {
              onViewMore();
            }
          }}
          className="text-2xs font-semibold text-brand-yellow hover:text-brand-yellow-hover bg-brand-yellow/10 hover:bg-brand-yellow/20 border border-brand-yellow/30 py-0.5 px-1.5 rounded text-left flex items-center justify-between gap-1 cursor-pointer transition-all shadow-subtle group mt-0.5"
          title={t("macroCalendar.viewWeekForEvents", "Chuyển sang xem theo tuần để xem đầy đủ sự kiện")}
        >
          <span className="truncate">{t("macroCalendar.moreEvents", { count: hiddenCount })}</span>
          <ArrowRight className="w-2.5 h-2.5 group-hover:translate-x-0.5 transition-transform shrink-0" />
        </button>
      )}
    </div>
  );
}
