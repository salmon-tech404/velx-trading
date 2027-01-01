import {
  X,
  Star,
  Clock,
  ExternalLink,
  Flame,
  AlertTriangle,
  FileText,
  Building2,
  PenLine,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MacroCalendarEvent } from "../types/macroCalendar.types";
import { useCalendarStore } from "../store/calendarStore";
import { VerificationBadge, AnnouncementBadge } from "./VerificationBadge";
import { formatEventValue } from "../services/formatEventValue";
import { cn } from "@/lib/utils";

interface EventDetailPanelProps {
  event: MacroCalendarEvent | null;
  onClose?: () => void;
}

export function EventDetailPanel({ event, onClose }: EventDetailPanelProps) {
  const { t, i18n } = useTranslation();
  const {
    followedEventIds,
    toggleFollowEvent,
    timezone,
    eventNotes,
    setEventNote,
  } = useCalendarStore();

  if (!event) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center text-xs text-muted-foreground border border-border/80 rounded-card-lg bg-card/70 shadow-subtle">
        <Clock className="w-8 h-8 text-muted-foreground/40 mb-3" />
        <span className="font-semibold text-foreground">
          {t("macroCalendar.noSelectedEvent")}
        </span>
        <p className="mt-1 text-2xs max-w-xs text-muted-foreground">
          {t("macroCalendar.noSelectedEventDesc")}
        </p>
      </div>
    );
  }

  const isVi = i18n.language.startsWith("vi");
  const eventName = isVi ? (event.name_vi || event.name) : event.name;
  const impactLabel = isVi ? (event.impact_label_vi || event.impact_label) : (event.impact_label || event.impact_label_vi);
  const whyItMatters = isVi ? (event.why_it_matters_vi || event.why_it_matters) : (event.why_it_matters || event.why_it_matters_vi);
  const description = isVi ? (event.description_vi || event.description) : (event.description || event.description_vi);

  const isFollowed = followedEventIds.includes(event.id);
  const isHigh = event.impact_level === "high";
  const isMed = event.impact_level === "medium";
  const personalNote = eventNotes[event.id] || "";

  const eventTime = new Date(event.scheduled_at);
  const formattedTime = eventTime.toLocaleString(isVi ? "vi-VN" : "en-US", {
    timeZone: timezone,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Localized last_synced_at using chosen timezone
  let formattedSyncedAt = event.last_synced_at;
  try {
    const syncTime = new Date(event.last_synced_at);
    formattedSyncedAt = syncTime.toLocaleString(isVi ? "vi-VN" : "en-US", {
      timeZone: timezone,
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    formattedSyncedAt = event.last_synced_at;
  }

  // Calculate countdown
  const now = new Date();
  const diffMs = eventTime.getTime() - now.getTime();
  const isUpcoming = diffMs > 0;
  const absDiffHours = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60));
  const absDiffMins = Math.floor((Math.abs(diffMs) % (1000 * 60 * 60)) / (1000 * 60));

  const prefix = isUpcoming
    ? t("macroCalendar.countdownUpcoming")
    : t("macroCalendar.countdownPast");

  const hoursStr = absDiffHours > 0 ? `${absDiffHours} ${t("macroCalendar.hours")} ` : "";
  const minsStr = `${absDiffMins} ${t("macroCalendar.minutes")}`;
  const countdownText = `${prefix} ${hoursStr}${minsStr}`;

  const hasRevised =
    event.previous_revised !== null &&
    event.previous_revised !== undefined &&
    event.previous_original !== null &&
    event.previous_original !== undefined &&
    event.previous_original !== event.previous_revised;

  return (
    <div className="flex flex-col h-full rounded-card-lg border border-border/80 bg-card/90 shadow-subtle overflow-hidden">
      {/* Fixed Sticky Header */}
      <div className="p-3.5 sm:p-4 border-b border-border/80 flex items-start justify-between gap-3 bg-card/80 shrink-0">
        <div className="flex flex-col gap-1 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded text-2xs font-bold bg-muted text-foreground border border-border">
              {event.country_or_org}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill text-2xs font-bold border",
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
              {event.impact_level.toUpperCase()} IMPACT
            </span>
            <span className="px-2 py-0.5 rounded text-2xs font-semibold bg-brand-yellow/10 text-brand-yellow border border-brand-yellow/30">
              {event.category === "macro" ? t("macroCalendar.macroEvents") : t("macroCalendar.cryptoEvents")}
            </span>
            <AnnouncementBadge dateBasis={event.date_basis} />
            <VerificationBadge verification={event.verification} sourcesMatched={event.sources_matched} />
          </div>

          <h2 className="text-sm sm:text-base font-bold text-foreground mt-1 leading-snug">
            {eventName}
          </h2>

          <div className="flex items-center gap-2 text-2xs text-muted-foreground tabular-nums">
            <Clock className="w-3 h-3 text-brand-yellow" />
            <span>{formattedTime}</span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => toggleFollowEvent(event.id)}
            className={cn(
              "p-2 rounded-pill border transition-all cursor-pointer",
              isFollowed
                ? "bg-brand-yellow text-black border-brand-yellow shadow-subtle"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            )}
            title={
              isFollowed
                ? t("macroCalendar.unfollowTooltip")
                : t("macroCalendar.followTooltip")
            }
          >
            <Star className={cn("w-3.5 h-3.5", isFollowed && "fill-black")} />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-pill bg-card border border-border text-muted-foreground hover:text-foreground transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="p-3.5 sm:p-4 flex flex-col gap-3.5 flex-1 min-h-0 overflow-y-auto">
        {/* Countdown Banner */}
        <div className="p-3 rounded-lg bg-background border border-border flex items-center justify-between gap-2 text-xs">
          <span className="text-2xs text-muted-foreground font-medium flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-brand-yellow" />
            {t("macroCalendar.time")}
          </span>
          <span className="font-bold text-foreground tabular-nums">
            {countdownText}
          </span>
        </div>

        {/* Sync Error Alert Banner */}
        {event.data_status === "sync_error" && (
          <div className="p-3.5 rounded-lg bg-financial-down/10 border border-financial-down/30 text-financial-down flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">{t("macroCalendar.syncError")}:</span>
              <p className="text-2xs text-financial-down/90 mt-0.5 leading-relaxed">
                {t("macroCalendar.syncErrorDesc")}
              </p>
            </div>
          </div>
        )}

        {/* Risk & Impact Context Card */}
        <div className="p-3.5 rounded-lg bg-background border border-border/80 flex flex-col gap-2">
          <span className="text-2xs font-bold text-brand-yellow flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            {t("macroCalendar.riskEvaluation")}
          </span>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {impactLabel}
          </p>
          {event.related_assets.length > 0 && (
            <div className="flex items-center gap-1.5 text-2xs pt-1 border-t border-border/40">
              <span className="text-muted-foreground">{t("macroCalendar.impactAssets")}:</span>
              <div className="flex flex-wrap gap-1">
                {event.related_assets.map((asset) => (
                  <span
                    key={asset}
                    className="px-1.5 py-0.5 rounded bg-card border border-border text-foreground font-semibold tabular-nums"
                  >
                    {asset}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3-Column Key Data Matrix */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-2xs text-muted-foreground font-semibold px-1">
            <span>{t("macroCalendar.figuresComparison")}</span>
            <span>{event.period || t("macroCalendar.currentPeriod")}</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 p-3 rounded-lg bg-background border border-border text-center">
            {/* Previous */}
            <div className="flex flex-col items-center justify-center p-2 rounded bg-card/60 border border-border/50">
              <span className="text-2xs text-muted-foreground">{t("macroCalendar.previous")}</span>
              <span className="text-sm font-bold tabular-nums text-foreground mt-1">
                {formatEventValue(event.previous_revised ?? event.previous_original, event.scale, event.unit)}
              </span>
              {hasRevised ? (
                <span
                  className="text-2xs text-brand-yellow mt-0.5 cursor-help font-semibold"
                  title={t("macroCalendar.revisedTooltip", {
                    orig: formatEventValue(event.previous_original, event.scale, event.unit),
                    rev: formatEventValue(event.previous_revised, event.scale, event.unit),
                  })}
                >
                  {t("macroCalendar.revised")}
                </span>
              ) : (
                <span className="text-2xs text-muted-foreground mt-0.5">{t("macroCalendar.original")}</span>
              )}
            </div>

            {/* Consensus Forecast */}
            <div className="flex flex-col items-center justify-center p-2 rounded bg-card/60 border border-border/50">
              <span className="text-2xs text-muted-foreground">{t("macroCalendar.consensus")}</span>
              <span className="text-sm font-bold tabular-nums text-brand-yellow mt-1">
                {formatEventValue(event.consensus, event.scale, event.unit)}
              </span>
              <span className="text-2xs text-muted-foreground mt-0.5">{t("macroCalendar.expectation")}</span>
            </div>

            {/* Actual */}
            <div className="flex flex-col items-center justify-center p-2 rounded bg-card/60 border border-border/50">
              <span className="text-2xs text-muted-foreground">{t("macroCalendar.actual")}</span>
              <span className="text-sm font-bold tabular-nums text-financial-up mt-1">
                {event.actual !== null && event.actual !== undefined
                  ? formatEventValue(event.actual, event.scale, event.unit)
                  : t("macroCalendar.waitingRelease")}
              </span>
              <span className="text-2xs text-muted-foreground mt-0.5">
                {event.status === "released" ? t("macroCalendar.releasedStatus") : t("macroCalendar.pendingStatus")}
              </span>
            </div>
          </div>
        </div>

        {/* Personal Strategy Note */}
        <div className="flex flex-col gap-1.5">
          <span className="text-2xs font-bold text-foreground flex items-center gap-1.5 px-1">
            <PenLine className="w-3.5 h-3.5 text-brand-yellow" />
            {t("macroCalendar.personalNote")}
          </span>
          <textarea
            rows={2}
            value={personalNote}
            onChange={(e) => setEventNote(event.id, e.target.value)}
            placeholder={t("macroCalendar.personalNotePlaceholder")}
            className="w-full bg-background border border-border hover:border-brand-yellow/50 focus:border-brand-yellow rounded-lg p-2.5 text-xs text-foreground placeholder:text-muted-foreground outline-none resize-none transition font-medium"
          />
        </div>

        {/* Why it matters section */}
        {whyItMatters && whyItMatters.trim() !== "" && (
          <div className="flex flex-col gap-1.5">
            <span className="text-2xs font-bold text-muted-foreground flex items-center gap-1 px-1">
              <FileText className="w-3.5 h-3.5 text-brand-yellow" />
              {t("macroCalendar.whyItMatters")}
            </span>
            <p className="text-xs text-foreground/90 bg-muted/20 p-3 rounded-lg border border-border/60 leading-relaxed">
              {whyItMatters}
            </p>
          </div>
        )}

        {/* Detailed Definition */}
        {description && description.trim() !== "" && (
          <div className="flex flex-col gap-1.5">
            <span className="text-2xs font-bold text-muted-foreground px-1">
              {t("macroCalendar.description")}
            </span>
            <p className="text-xs text-muted-foreground bg-muted/10 p-3 rounded-lg border border-border/40 leading-relaxed">
              {description}
            </p>
          </div>
        )}

        {/* Provenance & Citation */}
        <div className="mt-auto pt-4 border-t border-border/70 flex flex-col gap-2 text-2xs text-muted-foreground">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Building2 className="w-3 h-3 text-brand-yellow" />
              {t("macroCalendar.officialSource")}:
            </span>
            <span className="text-foreground font-semibold">{event.source_name}</span>
          </div>

          <div className="flex items-center justify-between">
            <span>{t("macroCalendar.verifiedAt")}:</span>
            <span className="tabular-nums">{formattedSyncedAt}</span>
          </div>

          {event.source_url && (
            <a
              href={event.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-brand-yellow hover:underline mt-1 self-start font-medium"
            >
              <span>{t("macroCalendar.viewOfficial")}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
