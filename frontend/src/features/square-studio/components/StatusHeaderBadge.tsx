import React, { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { FileText, CheckCircle2, AlertCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { useSquareStudioStore } from "../store/squareStudioStore";
import type { PublishMode } from "../types/squareStudio.types";
import { fetchSquareKeysStatus, type SquareKeysReadiness } from "@/lib/keyManager";

export const StatusHeaderBadge: React.FC = () => {
  const { t } = useTranslation();
  const {
    studioMode,
    quota,
    publishMode,
    setPublishMode,
    showToast,
    fetchConfigFromServer,
    autopilotTelemetry,
    fetchAutopilotTelemetry,
  } = useSquareStudioStore();
  const [readiness, setReadiness] = useState<SquareKeysReadiness | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const checkKeys = useCallback(
    async (isUserAction = false) => {
      try {
        setIsChecking(true);
        const [data] = await Promise.all([
          fetchSquareKeysStatus(),
          fetchConfigFromServer().catch(() => {}),
        ]);
        setReadiness(data);
        if (isUserAction) {
          if (data.is_ready) {
            const creatorName = data.keys.BINANCE_CREATOR_ID?.value || "Creator";
            const llmNames = data.available_llms.length > 0 ? data.available_llms.join(", ") : "AI Engine";
            showToast(
              t("squareStudio.header.apiReady"),
              t("squareStudio.statusHeader.keysFull", { creatorName, llmNames })
            );
          } else {
            showToast(
              t("squareStudio.header.apiNotReady"),
              data.message || t("squareStudio.statusHeader.keysMissing", { missing: data.missing_keys.join(", ") })
            );
          }
        }
      } catch (err: any) {
        if (isUserAction) {
          showToast(t("squareStudio.statusHeader.checkError"), err.message || String(err));
        }
      } finally {
        setIsChecking(false);
      }
    },
    [showToast, t]
  );

  useEffect(() => {
    checkKeys(false);
    fetchAutopilotTelemetry();
    const timer = setInterval(() => {
      fetchAutopilotTelemetry();
    }, 30000);
    return () => clearInterval(timer);
  }, [checkKeys, fetchAutopilotTelemetry]);

  const handleModeChange = (mode: PublishMode) => {
    setPublishMode(mode);
    if (mode === "auto") {
      showToast(
        t("squareStudio.toasts.modeAutoTitle"),
        t("squareStudio.toasts.modeAutoMsg")
      );
    } else {
      showToast(
        t("squareStudio.toasts.modeManualTitle"),
        t("squareStudio.toasts.modeManualMsg")
      );
    }
  };

  const pct = Math.min(100, Math.round((quota.publishedToday / quota.dailyLimit) * 100));
  const hours = Math.floor(quota.cooldownRemainingMinutes / 60);
  const mins = quota.cooldownRemainingMinutes % 60;
  const cooldownStr = `${hours.toString().padStart(2, "0")}h ${mins.toString().padStart(2, "0")}m`;

  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
      {/* Quota Progress */}
      <div className="hidden md:flex items-center gap-2.5 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
        <div className="flex items-center gap-1.5 text-muted-foreground whitespace-nowrap">
          <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{t("squareStudio.header.todayQuota")}:</span>
          <span className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
            {quota.publishedToday} / {quota.dailyLimit} {t("squareStudio.header.postsUnit")}
          </span>
        </div>
        <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden shrink-0">
          <div
            className="h-full bg-amber-500 rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Cooldown Counter */}
      <div className="hidden xl:flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs whitespace-nowrap shrink-0">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-muted-foreground">
          {t("squareStudio.header.cooldownNext")}:
        </span>
        <span className="tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
          {cooldownStr}
        </span>
      </div>

      {/* Mode Switcher / News Desk Indicator */}
      {studioMode === "news" ? (
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 text-xs font-medium shadow-2xs">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>{t("squareStudio.news.deskBadge")}</span>
        </div>
      ) : (
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
          <button
            type="button"
            onClick={() => handleModeChange("manual")}
            className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
              publishMode === "manual"
                ? "bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-400 font-medium shadow-2xs border border-slate-200 dark:border-slate-700"
                : "font-normal text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("squareStudio.header.modeReview")}
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("auto")}
            className={`px-3 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
              publishMode === "auto"
                ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium border border-emerald-300 dark:border-emerald-700 shadow-2xs"
                : "font-normal text-muted-foreground hover:text-foreground"
            }`}
            title={
              autopilotTelemetry?.current_session
                ? t("squareStudio.statusHeader.autopilotActiveInSession", { session: autopilotTelemetry.current_session.toUpperCase(), symbol: autopilotTelemetry.current_time_vn })
                : t("squareStudio.statusHeader.autopilotRunningBg")
            }
          >
            {publishMode === "auto" && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            )}
            <span>{t("squareStudio.header.modeAuto")}</span>
          </button>
        </div>
      )}

      {/* API Key Status & Reload Button */}
      <div className="flex items-center gap-1.5 relative group/apistatus">
        <button
          type="button"
          onClick={() => checkKeys(true)}
          className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-all shadow-2xs cursor-pointer ${
            readiness?.is_ready
              ? "bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800/80 hover:border-emerald-400"
              : "bg-rose-50/80 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800/80 hover:border-rose-400"
          }`}
          title={t("squareStudio.statusHeader.btnCheckStatus")}
        >
          {readiness?.is_ready ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
          )}
          <span className="font-medium">
            {readiness?.missing_keys?.includes("NETWORK_ERROR")
              ? "Backend Offline"
              : readiness?.is_ready
              ? t("squareStudio.header.apiReady")
              : t("squareStudio.header.apiNotReady")}
          </span>
        </button>

        {/* Reload button with Lucide icon */}
        <button
          type="button"
          disabled={isChecking}
          onClick={() => checkKeys(true)}
          className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          title={t("squareStudio.statusHeader.btnRefresh")}
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ${
              isChecking ? "animate-spin text-amber-500" : "hover:text-amber-500"
            }`}
          />
        </button>

        {/* Tooltip Checklist on Hover */}
        <div className="absolute top-full right-0 mt-2 hidden group-hover/apistatus:block w-72 p-3 bg-slate-900 text-slate-100 text-xs rounded-xl shadow-2xl z-50 pointer-events-none leading-relaxed border border-slate-800">
          <div className="font-semibold pb-1.5 mb-1.5 border-b border-slate-800 flex items-center justify-between text-2xs text-slate-400">
            <span>Square Studio Keys</span>
            <span
              className={
                readiness?.is_ready
                  ? "text-emerald-400 font-bold"
                  : "text-rose-400 font-bold"
              }
            >
              {readiness?.is_ready
                ? "READY"
                : "NOT READY"}
            </span>
          </div>

          {readiness?.missing_keys?.includes("NETWORK_ERROR") ? (
            <div className="py-1 text-rose-400 text-2xs space-y-1">
              <div className="font-semibold text-rose-300">{t("squareStudio.statusHeader.backendLostTitle")}</div>
              <div className="text-2xs text-slate-400 font-sans">
                {t("squareStudio.statusHeader.backendLostMsg")}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 text-2xs">
              <div className="flex items-center justify-between">
                <span>1. Square API Key:</span>
                {readiness?.has_square_key ? (
                  <span className="text-emerald-400 font-semibold">
                    ✅ Ready ({readiness.keys.BINANCE_SQUARE_API_KEY?.source || "env"})
                  </span>
                ) : (
                  <span className="text-rose-400 font-semibold">{t("squareStudio.statusHeader.missingBadge")}</span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span>2. Creator ID:</span>
                {readiness?.has_creator_id ? (
                  <span className="text-emerald-400 font-semibold">
                    ✅ {readiness.keys.BINANCE_CREATOR_ID?.value || "Configured"}
                  </span>
                ) : (
                  <span className="text-rose-400 font-semibold">{t("squareStudio.statusHeader.missingBadge")}</span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span>3. AI Engine (LLM):</span>
                {readiness?.has_llm ? (
                  <span className="text-emerald-400 font-semibold">
                    ✅ {readiness.available_llms.join(", ")}
                  </span>
                ) : (
                  <span className="text-rose-400 font-semibold">
                    {t("squareStudio.statusHeader.missingLlmBadge")}
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="mt-2 pt-1.5 border-t border-slate-800/80 text-2xs text-slate-400 font-sans">
            {t("squareStudio.statusHeader.priorityNote")}
          </div>
          <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -top-1 right-6 border-l border-t border-slate-800" />
        </div>
      </div>
    </div>
  );
};
