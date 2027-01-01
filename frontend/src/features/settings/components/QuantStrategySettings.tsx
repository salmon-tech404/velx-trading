import { useState, useEffect, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Pencil,
  Save,
  RotateCcw,
  X,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Activity,
  Layers,
  Clock,
  ShieldAlert,
  Loader2,
  Lightbulb,
  TrendingUp,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { useStrategyConfigStore } from "@/lib/strategyConfigStore";
import { useAuthStore } from "@/features/auth";
import { safeSet } from "@/lib/storage";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";

export function QuantStrategySettings() {
  const { t } = useTranslation();
  const {
    parameters,
    version,
    updatedAt,
    hash,
    isLoading,
    isSaving,
    isDirty,
    isEditing,
    setIsEditing,
    updateParam,
    fetchConfig,
    saveConfig,
    resetDefaults,
    discardChanges,
  } = useStrategyConfigStore();

  const isAdmin = useAuthStore((state) => state.user?.role === "admin");

  const [openDetails, setOpenDetails] = useState<Record<string, boolean>>({
    group1: false,
    group2: false,
    group3: false,
    group4: false,
  });

  const [showResetModal, setShowResetModal] = useState(false);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const toggleDetail = (groupKey: string) => {
    setOpenDetails((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  const handleSave = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const ok = await saveConfig();
    if (ok) {
      // Keep Risk & Capital store in sync
      const { marginPerTrade, defaultLeverage, maxSlots, minSetupScore } = parameters;
      if (marginPerTrade > 0) {
        safeSet("qa-margin-trade", marginPerTrade);
        useBinanceFuturesStore.getState().setAutoTradingConfig({ marginPerTradeUsd: marginPerTrade });
      }
      if (defaultLeverage > 0) {
        safeSet("qa-default-leverage", defaultLeverage);
        useBinanceFuturesStore.getState().setAutoTradingConfig({ defaultLeverage });
      }
      if (maxSlots > 0) {
        safeSet("qa-max-positions", maxSlots);
        useBinanceFuturesStore.getState().setAutoTradingConfig({ maxOpenPositions: maxSlots });
      }
      if (minSetupScore > 0) {
        safeSet("qa-min-score", minSetupScore);
        useBinanceFuturesStore.getState().setAutoTradingConfig({ minSetupScore });
      }
      toast.success(t("strategyConfig.savedSuccess"));
    }
  };

  const handleReset = async () => {
    const ok = await resetDefaults();
    setShowResetModal(false);
    if (ok) {
      toast.success(t("strategyConfig.resetSuccess"));
    }
  };

  const formatRelativeTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
      if (diffSec < 60) return `${diffSec}s ago`;
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m ago`;
      const diffHours = Math.floor(diffMin / 60);
      return `${diffHours}h ago`;
    } catch {
      return "just now";
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl border border-border bg-card/70 backdrop-blur-xs shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg font-semibold text-foreground tracking-tight">
              {t("strategyConfig.tabTitle")}
            </h2>
            <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-primary/10 text-primary border border-primary/20 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {t("strategyConfig.headerBadge")} v{version}
            </span>
            <span className="px-2 py-0.5 text-xs font-sans tabular-nums text-muted-foreground rounded-md bg-muted/60 border border-border/60">
              #{hash}
            </span>
            {/* Admin edits move the shared baseline; a trader only shifts their own. */}
            <span
              className={
                isAdmin
                  ? "px-2 py-0.5 text-xs font-medium rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                  : "px-2 py-0.5 text-xs font-medium rounded-md bg-muted/60 text-muted-foreground border border-border/60"
              }
            >
              {isAdmin
                ? t("strategyConfig.scopeSystem", "System default (all accounts)")
                : t("strategyConfig.scopePersonal", "Your personal settings")}
            </span>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              )}
              {t("strategyConfig.synced")} ({formatRelativeTime(updatedAt)})
            </span>
            {isDirty && (
              <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                *
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {t("strategyConfig.tabDesc")}
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
          {!isEditing ? (
            <>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                {t("strategyConfig.editBtn")}
              </button>
              <button
                type="button"
                onClick={() => setShowResetModal(true)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground transition-colors flex items-center gap-1.5 border border-border cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t("strategyConfig.resetBtn")}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleSave()}
                disabled={isSaving}
                className="px-4 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving ? t("strategyConfig.saving") : t("strategyConfig.saveBtn")}
              </button>
              <button
                type="button"
                onClick={discardChanges}
                disabled={isSaving}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground transition-colors flex items-center gap-1.5 border border-border cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                {t("strategyConfig.cancelBtn")}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Safe Read-Only Mode Banner */}
      {!isEditing && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs">
          <ShieldCheck className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{t("strategyConfig.readOnlyNotice")}</span>
        </div>
      )}

      {/* Confirmation Modal for Reset Defaults */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-lg space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-destructive/10 text-destructive">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                {t("strategyConfig.resetBtn")}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("strategyConfig.resetConfirm")}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-muted text-muted-foreground hover:bg-muted/80 transition-colors cursor-pointer"
              >
                {t("strategyConfig.cancelBtn")}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={isSaving}
                className="px-4 py-1.5 text-xs font-medium rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors cursor-pointer"
              >
                {isSaving ? t("strategyConfig.saving") : t("strategyConfig.resetBtn")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          GROUP 1: Entry Precision & Guardrails
      ===================================================================== */}
      <div className="p-5 rounded-xl border border-border bg-card/60 backdrop-blur-xs space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500 border border-blue-500/20">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("strategyConfig.group1.title")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("strategyConfig.group1.desc")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleDetail("group1")}
            className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/40 hover:bg-muted/70 transition-colors cursor-pointer"
          >
            <span>{t("strategyConfig.detailsTitle")}</span>
            {openDetails.group1 ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
          {/* kaufmanErMin */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group1.kaufmanErMin.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                min="0.10"
                max="0.95"
                disabled={!isEditing}
                value={parameters.kaufmanErMin}
                onChange={(e) => updateParam("kaufmanErMin", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group1.kaufmanErMin.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group1.kaufmanErMin.subtext")}</p>
          </div>

          {/* choppyErMin */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group1.choppyErMin.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                min="0.10"
                max="0.95"
                disabled={!isEditing}
                value={parameters.choppyErMin}
                onChange={(e) => updateParam("choppyErMin", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group1.choppyErMin.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group1.choppyErMin.subtext")}</p>
          </div>

          {/* zScoreLongMax */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group1.zScoreLongMax.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.05"
                min="0.00"
                max="2.50"
                disabled={!isEditing}
                value={parameters.zScoreLongMax}
                onChange={(e) => updateParam("zScoreLongMax", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group1.zScoreLongMax.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group1.zScoreLongMax.subtext")}</p>
          </div>

          {/* zScoreShortMin */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group1.zScoreShortMin.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.05"
                min="-2.50"
                max="0.00"
                disabled={!isEditing}
                value={parameters.zScoreShortMin}
                onChange={(e) => updateParam("zScoreShortMin", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group1.zScoreShortMin.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group1.zScoreShortMin.subtext")}</p>
          </div>

          {/* rsiLongMax */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group1.rsiLongMax.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="45"
                max="85"
                disabled={!isEditing}
                value={parameters.rsiLongMax}
                onChange={(e) => updateParam("rsiLongMax", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group1.rsiLongMax.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group1.rsiLongMax.subtext")}</p>
          </div>

          {/* rsiShortMin */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group1.rsiShortMin.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="20"
                max="60"
                disabled={!isEditing}
                value={parameters.rsiShortMin}
                onChange={(e) => updateParam("rsiShortMin", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group1.rsiShortMin.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group1.rsiShortMin.subtext")}</p>
          </div>

          {/* minSetupScore */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group1.minSetupScore.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="50"
                max="95"
                disabled={!isEditing}
                value={parameters.minSetupScore}
                onChange={(e) => updateParam("minSetupScore", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group1.minSetupScore.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group1.minSetupScore.subtext")}</p>
          </div>

          {/* minChoppyScore */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group1.minChoppyScore.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="55"
                max="95"
                disabled={!isEditing}
                value={parameters.minChoppyScore}
                onChange={(e) => updateParam("minChoppyScore", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group1.minChoppyScore.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group1.minChoppyScore.subtext")}</p>
          </div>
        </div>

        {/* Accordion Detail */}
        {openDetails.group1 && (
          <div className="mt-4 p-4 rounded-lg bg-muted/20 border border-border/80 space-y-3 text-xs leading-relaxed">
            <div className="space-y-1">
              <span className="text-primary font-medium">{t("strategyConfig.group1.details.defTitle")}:</span>
              <p className="text-muted-foreground">{t("strategyConfig.group1.details.defText")}</p>
            </div>
            <div className="space-y-1">
              <span className="text-foreground font-medium">{t("strategyConfig.group1.details.whyTitle")}:</span>
              <p className="text-muted-foreground">{t("strategyConfig.group1.details.whyText")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-border/40">
              <div>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">{t("strategyConfig.group1.details.incTitle")}:</span>
                <p className="text-muted-foreground mt-0.5">{t("strategyConfig.group1.details.incText")}</p>
              </div>
              <div>
                <span className="text-amber-600 dark:text-amber-400 font-medium">{t("strategyConfig.group1.details.decTitle")}:</span>
                <p className="text-muted-foreground mt-0.5">{t("strategyConfig.group1.details.decText")}</p>
              </div>
            </div>

            {/* Practical Examples Box */}
            <div className="pt-3 border-t border-border/40 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{t("strategyConfig.group1.details.exampleTitle")}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
                  <div className="text-2xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group1.details.example1Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group1.details.example1Desc")}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
                  <div className="text-2xs font-semibold text-primary flex items-center gap-1">
                    <Shield className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group1.details.example2Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group1.details.example2Desc")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          GROUP 2: Macro Regime Alignment
      ===================================================================== */}
      <div className="p-5 rounded-xl border border-border bg-card/60 backdrop-blur-xs space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("strategyConfig.group2.title")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("strategyConfig.group2.desc")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleDetail("group2")}
            className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/40 hover:bg-muted/70 transition-colors cursor-pointer"
          >
            <span>{t("strategyConfig.detailsTitle")}</span>
            {openDetails.group2 ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          {/* macroShortLock */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group2.macroShortLock.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="30"
                max="80"
                disabled={!isEditing}
                value={parameters.macroShortLock}
                onChange={(e) => updateParam("macroShortLock", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group2.macroShortLock.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group2.macroShortLock.subtext")}</p>
          </div>

          {/* antiKnifeScore */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group2.antiKnifeScore.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="20"
                max="70"
                disabled={!isEditing}
                value={parameters.antiKnifeScore}
                onChange={(e) => updateParam("antiKnifeScore", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group2.antiKnifeScore.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group2.antiKnifeScore.subtext")}</p>
          </div>

          {/* extremeFearScore */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group2.extremeFearScore.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="10"
                max="40"
                disabled={!isEditing}
                value={parameters.extremeFearScore}
                onChange={(e) => updateParam("extremeFearScore", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group2.extremeFearScore.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group2.extremeFearScore.subtext")}</p>
          </div>
        </div>

        {/* Accordion Detail */}
        {openDetails.group2 && (
          <div className="mt-4 p-4 rounded-lg bg-muted/20 border border-border/80 space-y-3 text-xs leading-relaxed">
            <div className="space-y-1">
              <span className="text-primary font-medium">{t("strategyConfig.group2.details.defTitle")}:</span>
              <p className="text-muted-foreground">{t("strategyConfig.group2.details.defText")}</p>
            </div>
            <div className="space-y-1">
              <span className="text-foreground font-medium">{t("strategyConfig.group2.details.whyTitle")}:</span>
              <p className="text-muted-foreground">{t("strategyConfig.group2.details.whyText")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-border/40">
              <div>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">{t("strategyConfig.group2.details.incTitle")}:</span>
                <p className="text-muted-foreground mt-0.5">{t("strategyConfig.group2.details.incText")}</p>
              </div>
              <div>
                <span className="text-amber-600 dark:text-amber-400 font-medium">{t("strategyConfig.group2.details.decTitle")}:</span>
                <p className="text-muted-foreground mt-0.5">{t("strategyConfig.group2.details.decText")}</p>
              </div>
            </div>

            {/* Practical Examples Box */}
            <div className="pt-3 border-t border-border/40 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{t("strategyConfig.group2.details.exampleTitle")}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
                  <div className="text-2xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group2.details.example1Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group2.details.example1Desc")}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
                  <div className="text-2xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Shield className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group2.details.example2Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group2.details.example2Desc")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          GROUP 3: Triple Barrier Method
      ===================================================================== */}
      <div className="p-5 rounded-xl border border-border bg-card/60 backdrop-blur-xs space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("strategyConfig.group3.title")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("strategyConfig.group3.desc")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleDetail("group3")}
            className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/40 hover:bg-muted/70 transition-colors cursor-pointer"
          >
            <span>{t("strategyConfig.detailsTitle")}</span>
            {openDetails.group3 ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {/* scalpTp */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group3.scalpTp.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="5"
                max="60"
                disabled={!isEditing}
                value={parameters.scalpTp}
                onChange={(e) => updateParam("scalpTp", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group3.scalpTp.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group3.scalpTp.subtext")}</p>
          </div>

          {/* breakevenRoi */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group3.breakevenRoi.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="3"
                max="30"
                disabled={!isEditing}
                value={parameters.breakevenRoi}
                onChange={(e) => updateParam("breakevenRoi", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group3.breakevenRoi.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group3.breakevenRoi.subtext")}</p>
          </div>

          {/* timeDecayMin */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group3.timeDecayMin.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="5"
                min="15"
                max="240"
                disabled={!isEditing}
                value={parameters.timeDecayMin}
                onChange={(e) => updateParam("timeDecayMin", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group3.timeDecayMin.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group3.timeDecayMin.subtext")}</p>
          </div>

          {/* timeDecayPnl */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group3.timeDecayPnl.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min="-20"
                max="0"
                disabled={!isEditing}
                value={parameters.timeDecayPnl}
                onChange={(e) => updateParam("timeDecayPnl", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group3.timeDecayPnl.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group3.timeDecayPnl.subtext")}</p>
          </div>

          {/* verticalTimeout */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group3.verticalTimeout.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="5"
                min="15"
                max="180"
                disabled={!isEditing}
                value={parameters.verticalTimeout}
                onChange={(e) => updateParam("verticalTimeout", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group3.verticalTimeout.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group3.verticalTimeout.subtext")}</p>
          </div>

          {/* hardCircuit */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group3.hardCircuit.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="-50"
                max="-10"
                disabled={!isEditing}
                value={parameters.hardCircuit}
                onChange={(e) => updateParam("hardCircuit", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group3.hardCircuit.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group3.hardCircuit.subtext")}</p>
          </div>

          {/* dynamicSlFloor */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group3.dynamicSlFloor.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                min="0.5"
                max="5.0"
                disabled={!isEditing}
                value={parameters.dynamicSlFloor}
                onChange={(e) => updateParam("dynamicSlFloor", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group3.dynamicSlFloor.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group3.dynamicSlFloor.subtext")}</p>
          </div>
        </div>

        {/* Accordion Detail */}
        {openDetails.group3 && (
          <div className="mt-4 p-4 rounded-lg bg-muted/20 border border-border/80 space-y-3 text-xs leading-relaxed">
            <div className="space-y-1">
              <span className="text-primary font-medium">{t("strategyConfig.group3.details.defTitle")}:</span>
              <p className="text-muted-foreground">{t("strategyConfig.group3.details.defText")}</p>
            </div>
            <div className="space-y-1">
              <span className="text-foreground font-medium">{t("strategyConfig.group3.details.whyTitle")}:</span>
              <p className="text-muted-foreground">{t("strategyConfig.group3.details.whyText")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-border/40">
              <div>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">{t("strategyConfig.group3.details.incTitle")}:</span>
                <p className="text-muted-foreground mt-0.5">{t("strategyConfig.group3.details.incText")}</p>
              </div>
              <div>
                <span className="text-amber-600 dark:text-amber-400 font-medium">{t("strategyConfig.group3.details.decTitle")}:</span>
                <p className="text-muted-foreground mt-0.5">{t("strategyConfig.group3.details.decText")}</p>
              </div>
            </div>

            {/* Practical Examples Box (TP, SL, Breakeven) */}
            <div className="pt-3 border-t border-border/40 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{t("strategyConfig.group3.details.exampleTitle")}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1.5">
                  <div className="text-2xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group3.details.example1Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group3.details.example1Desc")}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1.5">
                  <div className="text-2xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Shield className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group3.details.example2Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group3.details.example2Desc")}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1.5">
                  <div className="text-2xs font-semibold text-cyan-600 dark:text-cyan-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group3.details.example3Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group3.details.example3Desc")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          GROUP 4: Portfolio Risk Guard
      ===================================================================== */}
      <div className="p-5 rounded-xl border border-border bg-card/60 backdrop-blur-xs space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500 border border-purple-500/20">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("strategyConfig.group4.title")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("strategyConfig.group4.desc")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleDetail("group4")}
            className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/40 hover:bg-muted/70 transition-colors cursor-pointer"
          >
            <span>{t("strategyConfig.detailsTitle")}</span>
            {openDetails.group4 ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
          {/* maxSameDir */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group4.maxSameDir.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="1"
                max="10"
                disabled={!isEditing}
                value={parameters.maxSameDir}
                onChange={(e) => updateParam("maxSameDir", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group4.maxSameDir.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group4.maxSameDir.subtext")}</p>
          </div>

          {/* maxSlots */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group4.maxSlots.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="1"
                max="15"
                disabled={!isEditing}
                value={parameters.maxSlots}
                onChange={(e) => updateParam("maxSlots", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group4.maxSlots.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group4.maxSlots.subtext")}</p>
          </div>

          {/* defaultLeverage */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group4.defaultLeverage.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="1"
                max="50"
                disabled={!isEditing}
                value={parameters.defaultLeverage}
                onChange={(e) => updateParam("defaultLeverage", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group4.defaultLeverage.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group4.defaultLeverage.subtext")}</p>
          </div>

          {/* marginPerTrade */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group4.marginPerTrade.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="5"
                min="10"
                max="1000"
                disabled={!isEditing}
                value={parameters.marginPerTrade}
                onChange={(e) => updateParam("marginPerTrade", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group4.marginPerTrade.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group4.marginPerTrade.subtext")}</p>
          </div>

          {/* atrWhiplashCap */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground block">
              {t("strategyConfig.group4.atrWhiplashCap.label")}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                min="2.0"
                max="10.0"
                disabled={!isEditing}
                value={parameters.atrWhiplashCap}
                onChange={(e) => updateParam("atrWhiplashCap", parseFloat(e.target.value) || 0)}
                className="w-full pl-3 pr-12 py-1.5 text-xs rounded-lg border border-border bg-background disabled:bg-muted/40 disabled:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground pointer-events-none">
                {t("strategyConfig.group4.atrWhiplashCap.suffix")}
              </span>
            </div>
            <p className="text-2xs text-muted-foreground">{t("strategyConfig.group4.atrWhiplashCap.subtext")}</p>
          </div>
        </div>

        {/* Accordion Detail */}
        {openDetails.group4 && (
          <div className="mt-4 p-4 rounded-lg bg-muted/20 border border-border/80 space-y-3 text-xs leading-relaxed">
            <div className="space-y-1">
              <span className="text-primary font-medium">{t("strategyConfig.group4.details.defTitle")}:</span>
              <p className="text-muted-foreground">{t("strategyConfig.group4.details.defText")}</p>
            </div>
            <div className="space-y-1">
              <span className="text-foreground font-medium">{t("strategyConfig.group4.details.whyTitle")}:</span>
              <p className="text-muted-foreground">{t("strategyConfig.group4.details.whyText")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-border/40">
              <div>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">{t("strategyConfig.group4.details.incTitle")}:</span>
                <p className="text-muted-foreground mt-0.5">{t("strategyConfig.group4.details.incText")}</p>
              </div>
              <div>
                <span className="text-amber-600 dark:text-amber-400 font-medium">{t("strategyConfig.group4.details.decTitle")}:</span>
                <p className="text-muted-foreground mt-0.5">{t("strategyConfig.group4.details.decText")}</p>
              </div>
            </div>

            {/* Practical Examples Box */}
            <div className="pt-3 border-t border-border/40 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{t("strategyConfig.group4.details.exampleTitle")}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
                  <div className="text-2xs font-semibold text-primary flex items-center gap-1">
                    <Shield className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group4.details.example1Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group4.details.example1Desc")}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
                  <div className="text-2xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 shrink-0" />
                    <span>{t("strategyConfig.group4.details.example2Title")}</span>
                  </div>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("strategyConfig.group4.details.example2Desc")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
