import { useTranslation } from "react-i18next";
import { HelpCircle } from "lucide-react";
import type { VerificationStatus, DateBasis } from "../types/macroCalendar.types";
import { cn } from "@/lib/utils";

interface VerificationBadgeProps {
  verification?: VerificationStatus | null;
  sourcesMatched?: string[];
  className?: string;
}

export function VerificationBadge({ verification, sourcesMatched, className }: VerificationBadgeProps) {
  const { t } = useTranslation();

  if (!verification || verification === "single_source") {
    return null;
  }

  let label = "";
  let badgeClass = "";

  if (verification === "cross_checked") {
    const count = sourcesMatched && sourcesMatched.length > 0 ? sourcesMatched.length : 2;
    label = t("calendar.verification.crossChecked", { n: count });
    badgeClass = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  } else if (verification === "official") {
    label = t("calendar.verification.official");
    badgeClass = "bg-sky-500/15 text-sky-400 border-sky-500/30";
  } else if (verification === "time_mismatch") {
    label = t("calendar.verification.timeMismatch");
    badgeClass = "bg-amber-500/15 text-amber-400 border-amber-500/30";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs font-semibold border cursor-help",
        badgeClass,
        className
      )}
      title={t("calendar.verification.tooltip")}
    >
      <span>{label}</span>
      <HelpCircle className="w-2.5 h-2.5 opacity-70 shrink-0" />
    </span>
  );
}

export function AnnouncementBadge({ dateBasis, className }: { dateBasis?: DateBasis | null; className?: string }) {
  const { t } = useTranslation();
  if (dateBasis !== "announcement") return null;
  return (
    <span
      className={cn(
        "px-1.5 py-0.5 rounded text-2xs font-medium bg-blue-500/15 text-blue-400 border border-blue-500/30",
        className
      )}
    >
      {t("calendar.dateBasis.announcement")}
    </span>
  );
}
