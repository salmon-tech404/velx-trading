import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCalendarStore } from "../store/calendarStore";

const SUPPORTED_TIMEZONES = [
  { value: "Asia/Ho_Chi_Minh", key: "tzHanoi", fallback: "Hanoi / HCM (GMT+7)" },
  { value: "America/New_York", key: "tzNewYork", fallback: "New York / Wall St (ET)" },
  { value: "UTC", key: "tzUTC", fallback: "UTC (Universal Time)" },
  { value: "Europe/London", key: "tzLondon", fallback: "London (GMT/BST)" },
  { value: "Europe/Berlin", key: "tzFrankfurt", fallback: "Frankfurt / ECB (CET)" },
  { value: "Asia/Tokyo", key: "tzTokyo", fallback: "Tokyo (JST, GMT+9)" },
  { value: "Asia/Singapore", key: "tzSingapore", fallback: "Singapore / Hong Kong (GMT+8)" },
];

export function TimezoneSelector() {
  const { t } = useTranslation();
  const { timezone, setTimezone } = useCalendarStore();

  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-pill bg-card border border-border text-2xs shadow-subtle">
      <Globe className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
      <select
        value={timezone}
        onChange={(e) => setTimezone(e.target.value)}
        aria-label={t("macroCalendar.selectTimezone")}
        className="bg-transparent text-foreground font-semibold outline-none cursor-pointer text-2xs pr-1"
      >
        {SUPPORTED_TIMEZONES.map((tz) => (
          <option key={tz.value} value={tz.value} className="bg-card text-foreground">
            {t(`macroCalendar.${tz.key}`, tz.fallback)}
          </option>
        ))}
      </select>
    </div>
  );
}
