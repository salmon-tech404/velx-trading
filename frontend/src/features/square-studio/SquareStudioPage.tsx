import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Sparkles,
  Clock,
  Bot,
  History,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Radio,
} from "lucide-react";
import { useSquareStudioStore } from "./store/squareStudioStore";
import { TokenScannerList } from "./components/TokenScannerList";
import { PostEditorPanel } from "./components/PostEditorPanel";
import { StudioModeSwitch } from "./components/StudioModeSwitch";
import { NewsEditorPanel } from "./components/NewsEditorPanel";
import { TokenAnalysisPanel } from "./components/TokenAnalysisPanel";
import { ScheduleConfigTab } from "./components/ScheduleConfigTab";
import { PromptCreatorTab } from "./components/PromptCreatorTab";
import { HistoryLogTab } from "./components/HistoryLogTab";
import { StatusHeaderBadge } from "./components/StatusHeaderBadge";
import { AutoPilotLiveBanner } from "./components/AutoPilotLiveBanner";
import { LiquidationHeatmapPanel } from "./components/LiquidationHeatmapPanel";

export const SquareStudioPage: React.FC = () => {
  const { t } = useTranslation();
  const {
    currentTab,
    setCurrentTab,
    studioMode,
    publishMode,
    history,
    scheduleConfig,
    toast,
    hideToast,
    fetchLiveTokens,
    fetchNewsTopics,
    syncHistoryWithServer,
    fetchQuotaFromServer,
    fetchConfigFromServer,
    startRealtimePriceStream,
  } = useSquareStudioStore();

  // 100% Real Live Market Data & News Lifecycle
  useEffect(() => {
    fetchLiveTokens();
    fetchNewsTopics();
    syncHistoryWithServer();
    fetchQuotaFromServer();
    fetchConfigFromServer();
    const cleanupStream = startRealtimePriceStream();
    return () => cleanupStream();
  }, [fetchLiveTokens, fetchNewsTopics, syncHistoryWithServer, fetchQuotaFromServer, fetchConfigFromServer, startRealtimePriceStream]);

  return (
    <div className="h-full w-full flex-1 min-h-0 overflow-hidden bg-background text-foreground flex flex-col antialiased selection:bg-amber-400 selection:text-black">
      {/* Top Banner / Header */}
      <header className="min-h-16 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md relative z-30 px-3 sm:px-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shadow-2xs shrink-0">
        <div className="flex items-center gap-4 shrink-0 min-w-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-400/40 flex items-center justify-center text-amber-600 dark:text-amber-400 font-medium shadow-2xs">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-base tracking-tight text-slate-900 dark:text-slate-100">
                  {t("squareStudio.title")}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-800 dark:text-amber-300 font-medium border border-amber-300 dark:border-amber-700">
                  Studio
                </span>
              </div>
            </div>
          </div>
        </div>

        <StatusHeaderBadge />
      </header>

      {/* Tabs Navigation */}
      <nav className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md relative z-20 px-3 sm:px-6 flex items-center justify-between gap-3 shadow-2xs shrink-0">
        <div className="flex items-center gap-1 text-sm font-normal min-w-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setCurrentTab("studio")}
            className={`px-3 sm:px-4 py-3.5 border-b-2 flex items-center gap-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
              currentTab === "studio"
                ? "border-amber-500 text-amber-700 dark:text-amber-400 font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>{t("squareStudio.tabs.studio")}</span>
            {publishMode === "auto" && (
              <span
                className="relative flex items-center justify-center h-2.5 w-2.5 ml-1"
                title={t("squareStudio.statusHeader.autopilotRunningBg")}
                aria-label="Auto-Pilot Active"
              >
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/50 animate-[ping_2.5s_cubic-bezier(0,0,0.2,1)_infinite]" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 ring-2 ring-emerald-400/40 animate-[pulse_2.5s_ease-in-out_infinite] shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab("schedule")}
            className={`px-3 sm:px-4 py-3.5 border-b-2 flex items-center gap-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
              currentTab === "schedule"
                ? "border-amber-500 text-amber-700 dark:text-amber-400 font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{t("squareStudio.tabs.schedule")}</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab("prompt")}
            className={`px-3 sm:px-4 py-3.5 border-b-2 flex items-center gap-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
              currentTab === "prompt"
                ? "border-amber-500 text-amber-700 dark:text-amber-400 font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>{t("squareStudio.tabs.prompt")}</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab("history")}
            className={`px-3 sm:px-4 py-3.5 border-b-2 flex items-center gap-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
              currentTab === "history"
                ? "border-amber-500 text-amber-700 dark:text-amber-400 font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <History className="w-4 h-4" />
            <span>{t("squareStudio.tabs.history")}</span>
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums font-medium">
              {history.length}
            </span>
          </button>
        </div>

        <div className="text-xs text-muted-foreground hidden md:flex items-center gap-2">
          {scheduleConfig.creatorId?.trim() ? (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>
                {t("squareStudio.header.creatorId")}:{" "}
                <strong className="text-emerald-700 dark:text-emerald-400 font-medium">
                  {scheduleConfig.creatorId.trim().startsWith("@")
                    ? scheduleConfig.creatorId.trim()
                    : `@${scheduleConfig.creatorId.trim()}`}
                </strong>
              </span>
            </>
          ) : (
            <>
              <AlertCircle className="w-4 h-4 text-rose-500" />
              <span>
                {t("squareStudio.header.creatorId")}:{" "}
                <strong className="text-rose-500 dark:text-rose-400 font-medium">
                  Not Found
                </strong>
              </span>
            </>
          )}
        </div>
      </nav>

      {/* Main Workspace Area */}
      <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col p-3 sm:p-5 max-w-[1780px] w-full mx-auto">
        {currentTab === "studio" && (
          <div className="flex flex-col flex-1">
            <StudioModeSwitch />

            {studioMode === "trading" && publishMode === "auto" && (
              <AutoPilotLiveBanner />
            )}

            {studioMode === "trading" ? (
              // Fills the viewport on tall screens; below the min height the page scrolls instead of clipping panels
              <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 flex-1 lg:min-h-[720px]">
                {/* Absolute inner box so the 100-token list never stretches the row height */}
                <div className="relative w-full lg:w-72 xl:w-80 shrink-0 h-[420px] lg:h-auto">
                  <div className="absolute inset-0 flex flex-col overflow-hidden">
                    <TokenScannerList />
                  </div>
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-3.5">
                  <div className="h-[360px] lg:h-auto lg:flex-1 lg:basis-0 lg:min-h-0 flex flex-col overflow-hidden">
                    <PostEditorPanel />
                  </div>
                  <div className="h-[480px] lg:h-auto lg:flex-[1.15] lg:basis-0 lg:min-h-0 flex flex-col overflow-hidden">
                    <LiquidationHeatmapPanel />
                  </div>
                </div>
              </div>
            ) : studioMode === "news" ? (
              <div className="flex-1 min-h-[1100px] md:min-h-[900px] lg:min-h-[700px] flex flex-col">
                <NewsEditorPanel />
              </div>
            ) : (
              <div className="flex-1 lg:min-h-[760px] flex flex-col">
                <TokenAnalysisPanel />
              </div>
            )}
          </div>
        )}

        {currentTab === "schedule" && (
          <div className="flex-1 min-w-0">
            <ScheduleConfigTab />
          </div>
        )}

        {currentTab === "prompt" && (
          <div className="flex-1 min-w-0">
            <PromptCreatorTab />
          </div>
        )}

        {currentTab === "history" && (
          <div className="flex-1 min-w-0">
            <HistoryLogTab />
          </div>
        )}
      </main>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 bg-white dark:bg-slate-900 border border-amber-400 dark:border-amber-500 rounded-2xl p-4 shadow-2xl z-50 transition-all duration-300 flex items-start gap-3 max-w-md animate-in fade-in slide-in-from-bottom-5">
          <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0 font-medium">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              {toast.title}
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5 font-normal">
              {toast.message}
            </p>
          </div>
          <button
            type="button"
            onClick={hideToast}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
