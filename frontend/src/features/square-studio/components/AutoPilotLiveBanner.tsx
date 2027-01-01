import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Bot,
  Zap,
  Loader2,
  Check,
  FileText,
  Activity,
  Info,
} from "lucide-react";
import { useSquareStudioStore } from "../store/squareStudioStore";

interface CircularProgressProps {
  size?: number;
  strokeWidth?: number;
  value: number; // 0 to 100
  colorClass: string;
  bgClass?: string;
  children?: React.ReactNode;
}

const CircularProgress: React.FC<CircularProgressProps> = ({
  size = 46,
  strokeWidth = 3.5,
  value,
  colorClass,
  bgClass = "stroke-slate-200 dark:stroke-slate-800",
  children,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        className="w-full h-full -rotate-90 transform"
        viewBox={`0 0 ${size} ${size}`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          className={`${bgClass} fill-transparent`}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className={`${colorClass} fill-transparent transition-all duration-500 ease-out`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        {children}
      </div>
    </div>
  );
};

export const AutoPilotLiveBanner: React.FC = () => {
  const { t } = useTranslation();
  const {
    autopilotTelemetry,
    fetchAutopilotTelemetry,
    triggerAutoPilotRunNow,
    quota,
    scheduleConfig,
    publishMode,
    setSelectedSymbol,
    showToast,
  } = useSquareStudioStore();

  const [secondsRemaining, setSecondsRemaining] = useState<number>(60);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(() => {
    return (
      quota.cooldownRemainingSeconds ??
      (quota.cooldownRemainingMinutes ? quota.cooldownRemainingMinutes * 60 : 0)
    );
  });
  const [isRunningNow, setIsRunningNow] = useState<boolean>(false);

  // Sync cooldown from quota whenever quota or publishMode updates
  useEffect(() => {
    if (publishMode === "manual") {
      const fullSec =
        quota.cooldownTotalSeconds ||
        Math.max(5, scheduleConfig.cooldownMinutes || 5) * 60;
      setCooldownSeconds(fullSec);
      return;
    }
    const sec =
      quota.cooldownRemainingSeconds ??
      (quota.cooldownRemainingMinutes ? quota.cooldownRemainingMinutes * 60 : 0);
    setCooldownSeconds(sec);
  }, [
    quota.cooldownRemainingSeconds,
    quota.cooldownRemainingMinutes,
    quota.cooldownTotalSeconds,
    publishMode,
    scheduleConfig.cooldownMinutes,
  ]);

  // Second-by-second countdown for scan cycle and cooldown
  useEffect(() => {
    fetchAutopilotTelemetry();

    const intervalTimer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          fetchAutopilotTelemetry();
          return 60;
        }
        return prev - 1;
      });

      if (publishMode === "auto") {
        setCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);

    return () => clearInterval(intervalTimer);
  }, [fetchAutopilotTelemetry, publishMode]);

  const handleRunNow = async () => {
    try {
      setIsRunningNow(true);
      const res = await triggerAutoPilotRunNow();
      if (res) {
        if (res.status === "published") {
          showToast(
            t("squareStudio.toasts.autopilotPublishedTitle"),
            t("squareStudio.toasts.autopilotPublishedMsg", { symbol: res.symbol })
          );
        } else if (res.status === "skipped") {
          showToast(
            t("squareStudio.toasts.autopilotSkippedTitle"),
            res.reason || t("squareStudio.toasts.autopilotSkippedMsg")
          );
        } else if (res.status === "publish_failed") {
          showToast(
            t("squareStudio.toasts.autopilotFailedTitle"),
            res.error || t("squareStudio.toasts.autopilotFailedMsg")
          );
        } else {
          showToast(
            t("squareStudio.toasts.autopilotDoneTitle"),
            t("squareStudio.toasts.autopilotDoneMsg")
          );
        }
      }
    } catch (err: any) {
      showToast(t("squareStudio.toasts.autopilotErrorTitle"), err?.message || t("squareStudio.toasts.autopilotFailedMsg"));
    } finally {
      setIsRunningNow(false);
      setSecondsRemaining(60);
    }
  };

  const lastResult = autopilotTelemetry?.last_result;
  const nextCandidate = autopilotTelemetry?.next_candidate;
  const scanProgressPct = Math.min(100, Math.max(0, ((60 - secondsRemaining) / 60) * 100));

  const totalCdSeconds =
    quota.cooldownTotalSeconds ||
    (scheduleConfig.cooldownMinutes ? scheduleConfig.cooldownMinutes * 60 : 60);
  const cdProgressPct =
    cooldownSeconds > 0
      ? Math.min(100, Math.max(0, (cooldownSeconds / totalCdSeconds) * 100))
      : 100;

  return (
    <div className="shrink-0 mb-3 bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-amber-500/10 dark:from-emerald-950/40 dark:via-emerald-950/20 dark:to-amber-950/30 border border-emerald-300/80 dark:border-emerald-800/80 rounded-2xl p-3 sm:p-4 shadow-2xs transition-all">
      {/* Top Row: Title, Badge, and Action Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-200/60 dark:border-emerald-800/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-medium shadow-2xs">
            <Bot className="w-4 h-4 animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              {t("squareStudio.autopilotBanner.title")}
            </h4>
            <span className="flex items-center gap-1 text-2xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-medium border border-emerald-300 dark:border-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{t("squareStudio.autopilotBanner.badgeActive")}</span>
            </span>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onClick={handleRunNow}
            disabled={isRunningNow}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer ${
              isRunningNow
                ? "bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                : "bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-600 dark:text-slate-950 font-semibold"
            }`}
            title={t("squareStudio.autopilotBanner.runNowTooltip")}
          >
            {isRunningNow ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t("squareStudio.autopilotBanner.runningNow")}</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5" />
                <span>{t("squareStudio.autopilotBanner.runNowBtn")}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Metric Cards Grid - Minimalist 4 Columns */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 pt-3">
        {/* Card 1: 5-Step Evaluation Cycle (Circular Progress Ring) */}
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-xl p-3 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <CircularProgress
            size={46}
            strokeWidth={4}
            value={scanProgressPct}
            colorClass="stroke-emerald-500"
          >
            <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100 leading-none">
              {secondsRemaining}s
            </span>
          </CircularProgress>
          <div className="min-w-0">
            <span className="text-2xs text-muted-foreground font-normal block truncate">
              {t("squareStudio.autopilotBanner.nextCycle")}
            </span>
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {t("squareStudio.autopilotBanner.cycle60s")}
            </span>
          </div>
        </div>

        {/* Card 2: Cooldown in Seconds (Circular Progress Ring) */}
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-xl p-3 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <CircularProgress
            size={46}
            strokeWidth={4}
            value={cdProgressPct}
            colorClass={cooldownSeconds > 0 ? "stroke-amber-500" : "stroke-emerald-500"}
          >
            {cooldownSeconds > 0 ? (
              <span className="text-xs font-bold tabular-nums text-amber-600 dark:text-amber-400 leading-none">
                {cooldownSeconds}s
              </span>
            ) : (
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            )}
          </CircularProgress>
          <div className="min-w-0">
            <span className="text-2xs text-muted-foreground font-normal block truncate">
              {t("squareStudio.autopilotBanner.cooldownLabel")}
            </span>
            {cooldownSeconds > 0 ? (
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums truncate block">
                {t("squareStudio.autopilotBanner.postInSec", { sec: cooldownSeconds })}
              </span>
            ) : (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 truncate block">
                {t("squareStudio.autopilotBanner.cooldownReady")}
              </span>
            )}
          </div>
        </div>

        {/* Card 3: Today's Quota (Real count from history) */}
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-xl p-3 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-2xs text-muted-foreground font-normal block truncate">
              {t("squareStudio.autopilotBanner.quotaLabel")}
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {quota.publishedToday}
              </span>
              <span className="text-2xs text-muted-foreground font-normal">
                / {quota.dailyLimit} {t("squareStudio.autopilotBanner.postsUnit")}
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Safety Filter (Min Setup Score) */}
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-xl p-3 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-2xs text-muted-foreground font-normal block truncate">
              {t("squareStudio.autopilotBanner.minScoreLabel")}
            </span>
            <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100 block">
              Score ≥ {scheduleConfig.minScore}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Next Post Candidate (Concise) or Last Cycle Result */}
      {nextCandidate ? (
        <div className="mt-2.5 pt-2 border-t border-emerald-200/50 dark:border-emerald-900/50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-sans tabular-nums">
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-2xs tracking-wide shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {cooldownSeconds <= 60
                  ? t("squareStudio.autopilotBanner.preparingPost")
                  : t("squareStudio.autopilotBanner.nextCandidate")}
              </span>
            </span>

            <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
              {nextCandidate.symbol}
            </span>
            <span
              className={`text-2xs font-semibold px-1.5 py-0.5 rounded ${
                nextCandidate.direction === "LONG"
                  ? "text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60"
                  : "text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-950/60"
              }`}
            >
              {nextCandidate.direction}
            </span>

            <span className="text-slate-600 dark:text-slate-300">
              Entry: <span className="font-semibold text-slate-900 dark:text-slate-100">{nextCandidate.entry}</span>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              TP1: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{nextCandidate.tp1}</span>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              TP2: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{nextCandidate.tp2}</span>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              TP3: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{nextCandidate.tp3}</span>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              SL: <span className="font-semibold text-rose-600 dark:text-rose-400">{nextCandidate.sl}</span>
            </span>
          </div>

          {nextCandidate.key && (
            <button
              type="button"
              onClick={() => setSelectedSymbol(nextCandidate.key)}
              className="text-2xs text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400 underline cursor-pointer ml-auto"
            >
              {t("squareStudio.autopilotBanner.inspectToken")}
            </button>
          )}
        </div>
      ) : lastResult ? (
        <div className="mt-2.5 pt-2 border-t border-emerald-200/40 dark:border-emerald-900/40 flex items-center gap-2 text-2xs text-slate-600 dark:text-slate-400">
          <Info className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="flex-1 min-w-0 truncate">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {t("squareStudio.autopilotBanner.lastCycleLabel")}:
            </span>{" "}
            {lastResult.status === "published" ? (
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                ✅ {t("squareStudio.autopilotBanner.publishedBadge")}{" "}
                <strong>{lastResult.symbol}</strong> ({lastResult.direction || "SIGNAL"})
              </span>
            ) : lastResult.status === "skipped" ? (
              <span>{lastResult.reason}</span>
            ) : lastResult.status === "publish_failed" ? (
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                ❌ {lastResult.error}
              </span>
            ) : (
              <span>{lastResult.message || t("squareStudio.autopilotBanner.analyzingMarket")}</span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
