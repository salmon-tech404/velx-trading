import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Calendar,
  Shield,
  Key,
  HelpCircle,
  Save,
  RotateCcw,
  Pencil,
  X,
  Loader2,
  Sliders,
  Percent,
} from "lucide-react";
import { useSquareStudioStore } from "../store/squareStudioStore";
import {
  fetchRawKeys,
  saveKeys,
  deleteKeyFromJson,
  CANONICAL_KEY_NAMES,
  type KeyInfo,
} from "@/lib/keyManager";
import type { ScheduleConfig } from "../types/squareStudio.types";

export const ScheduleConfigTab: React.FC = () => {
  const { t } = useTranslation();
  const {
    scheduleConfig,
    updateScheduleConfig,
    saveScheduleConfigToServer,
    showToast,
  } = useSquareStudioStore();

  // Edit/Read-only Lock State
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [formConfig, setFormConfig] = useState<ScheduleConfig>(scheduleConfig);
  const [snapshotConfig, setSnapshotConfig] = useState<ScheduleConfig>(scheduleConfig);

  // Key Manager states
  const [showKey, setShowKey] = useState(false);
  const [squareKeyInfo, setSquareKeyInfo] = useState<KeyInfo | null>(null);
  const [isSavingKey, setIsSavingKey] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);

  // Sync draft form when scheduleConfig changes from outside (and not actively editing)
  useEffect(() => {
    if (!isEditing) {
      setFormConfig(scheduleConfig);
      setSnapshotConfig(scheduleConfig);
    }
  }, [scheduleConfig, isEditing]);

  useEffect(() => {
    let isMounted = true;
    async function loadKey() {
      try {
        const keys = await fetchRawKeys();
        if (!isMounted) return;
        const info = keys[CANONICAL_KEY_NAMES.BINANCE_SQUARE];
        if (info) {
          setSquareKeyInfo(info);
          if (!scheduleConfig.squareApiKey && info.value) {
            updateScheduleConfig({ squareApiKey: info.value });
          }
        }
      } catch (err) {
        console.error("Failed to load square key:", err);
      }
    }
    loadKey();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleStartEdit = () => {
    const fresh = JSON.parse(JSON.stringify(scheduleConfig));
    setSnapshotConfig(fresh);
    setFormConfig(fresh);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setFormConfig(JSON.parse(JSON.stringify(snapshotConfig)));
    setIsEditing(false);
  };

  const handleSaveConfig = async () => {
    try {
      setIsSavingConfig(true);
      await saveScheduleConfigToServer(formConfig);
      showToast(
        t("squareStudio.toasts.scheduleSavedTitle"),
        t("squareStudio.toasts.scheduleSavedMsg")
      );
      setIsEditing(false);
    } catch (err: any) {
      const msg =
        typeof err === "string"
          ? err
          : err?.message && err.message !== "[object Object]"
          ? err.message
          : t("squareStudio.toasts.scheduleSaveError");
      showToast(t("squareStudio.toasts.scheduleSaveError"), msg);
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSaveSquareKey = async () => {
    try {
      setIsSavingKey(true);
      const val = (formConfig.squareApiKey || scheduleConfig.squareApiKey || "").trim();
      const updated = await saveKeys({
        [CANONICAL_KEY_NAMES.BINANCE_SQUARE]: val,
      });
      const info = updated[CANONICAL_KEY_NAMES.BINANCE_SQUARE];
      if (info) setSquareKeyInfo(info);
      showToast(
        t("squareStudio.toasts.saveKeySuccessTitle"),
        val
          ? t("squareStudio.toasts.saveKeySuccessJson")
          : t("squareStudio.toasts.saveKeyClearedJson")
      );
    } catch (err: any) {
      showToast(
        t("squareStudio.toasts.scheduleSaveError"),
        t("squareStudio.toasts.saveKeyError", { error: err.message || String(err) })
      );
    } finally {
      setIsSavingKey(false);
    }
  };

  const handleResetToEnv = async () => {
    try {
      setIsSavingKey(true);
      const updated = await deleteKeyFromJson(CANONICAL_KEY_NAMES.BINANCE_SQUARE);
      const info = updated[CANONICAL_KEY_NAMES.BINANCE_SQUARE];
      if (info) {
        setSquareKeyInfo(info);
        setFormConfig((prev) => ({ ...prev, squareApiKey: info.value || "" }));
        updateScheduleConfig({ squareApiKey: info.value || "" });
      }
      showToast(
        t("squareStudio.toasts.resetEnvSuccessTitle"),
        t("squareStudio.toasts.resetEnvSuccessMsg")
      );
    } catch (err: any) {
      showToast(
        t("squareStudio.toasts.scheduleSaveError"),
        t("squareStudio.toasts.resetEnvError", { error: err.message || String(err) })
      );
    } finally {
      setIsSavingKey(false);
    }
  };

  const handleTestApi = async () => {
    try {
      setIsTestingKey(true);
      const cleanKey = (formConfig.squareApiKey || scheduleConfig.squareApiKey || "").trim();
      if (cleanKey) {
        const updated = await saveKeys({
          [CANONICAL_KEY_NAMES.BINANCE_SQUARE]: cleanKey,
        });
        if (updated[CANONICAL_KEY_NAMES.BINANCE_SQUARE]) {
          setSquareKeyInfo(updated[CANONICAL_KEY_NAMES.BINANCE_SQUARE]);
        }
      }
      const res = await fetch("/api/square/test-connection", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.status === "ok") {
        showToast(
          t("squareStudio.toasts.apiTestTitle"),
          data.message || t("squareStudio.toasts.apiTestMsg")
        );
      } else {
        showToast(
          t("squareStudio.toasts.connErrorTitle"),
          data.message || t("squareStudio.toasts.apiTestMsg")
        );
      }
    } catch (e: any) {
      showToast(
        t("squareStudio.toasts.connErrorTitle"),
        t("squareStudio.toasts.saveKeyError", { error: e.message || String(e) })
      );
    } finally {
      setIsTestingKey(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5">
      {/* Edit Lock Control Action Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center font-medium shadow-2xs">
            <Sliders className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t("squareStudio.schedule.controlBannerTitle")}
            </h2>
            {isEditing ? (
              <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 tracking-wide">
                {t("squareStudio.schedule.editing")}
              </span>
            ) : (
              <span className="text-2xs font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                {t("squareStudio.schedule.readOnly")}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          {!isEditing ? (
            <button
              type="button"
              onClick={handleStartEdit}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-400/40 text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t("common.edit")}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={isSavingConfig}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300 disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t("common.cancel")}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={isSavingConfig}
                className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-semibold text-xs transition flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSavingConfig ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{t("common.save")}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Card 1: Chiến Lược Tần Suất & Lập Lịch */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center font-medium">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("squareStudio.schedule.title")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("squareStudio.schedule.subtitle")}
            </p>
          </div>
        </div>

        <div className="space-y-3.5">
          {/* Row 1: Daily Limit & Minimum Gap */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Daily Limit */}
            <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-normal text-slate-800 dark:text-slate-200">
                  {t("squareStudio.schedule.dailyLimitLabel")}
                </label>
                <div
                  className="relative group/tip inline-flex items-center"
                  title={t("squareStudio.schedule.dailyLimitTooltip")}
                >
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-2.5 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                    {t("squareStudio.schedule.dailyLimitTooltip")}
                    <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={100}
                  disabled={!isEditing}
                  value={formConfig.dailyLimit}
                  onChange={(e) =>
                    setFormConfig((prev) => ({
                      ...prev,
                      dailyLimit: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="w-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-medium text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                />
                <span className="text-xs text-muted-foreground font-normal">
                  {t("squareStudio.schedule.postsUnit")}
                </span>
              </div>
            </div>

            {/* Minimum Gap / Cooldown */}
            <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-normal text-slate-800 dark:text-slate-200">
                  {t("squareStudio.schedule.cooldownLabel")}
                </label>
                <div
                  className="relative group/tip inline-flex items-center"
                  title={t("squareStudio.schedule.cooldownTooltip")}
                >
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-2.5 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                    {t("squareStudio.schedule.cooldownTooltip")}
                    <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={5}
                  max={360}
                  step={1}
                  disabled={!isEditing}
                  value={formConfig.cooldownMinutes}
                  onChange={(e) =>
                    setFormConfig((prev) => ({
                      ...prev,
                      cooldownMinutes: Math.max(5, Number(e.target.value) || 5),
                    }))
                  }
                  className="w-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-medium text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                />
                <span className="text-xs text-muted-foreground font-normal">
                  {t("squareStudio.schedule.minutesUnit")}
                </span>
              </div>
            </div>
          </div>

          {/* Row 2: Allowed Trading Sessions Checkboxes */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-normal text-slate-800 dark:text-slate-200">
                {t("squareStudio.schedule.sessionsLabel")}
              </label>
              <div
                className="relative group/tip inline-flex items-center"
                title={t("squareStudio.schedule.sessionsTooltip")}
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-2.5 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                  {t("squareStudio.schedule.sessionsTooltip")}
                  <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                </div>
              </div>
            </div>

            {/* 3 Inline Checkboxes */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {/* Asia */}
              <label
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 transition-all shadow-2xs ${
                  !isEditing
                    ? "opacity-75 cursor-not-allowed"
                    : "hover:border-amber-400 cursor-pointer"
                }`}
                title={t("squareStudio.schedule.sessionAsiaTooltip")}
              >
                <input
                  type="checkbox"
                  disabled={!isEditing}
                  checked={formConfig.sessions?.asia ?? true}
                  onChange={(e) =>
                    setFormConfig((prev) => ({
                      ...prev,
                      sessions: {
                        ...prev.sessions,
                        asia: e.target.checked,
                      },
                    }))
                  }
                  className="accent-amber-500 w-3.5 h-3.5 cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="text-xs font-normal text-slate-800 dark:text-slate-200">
                  {t("squareStudio.schedule.sessionAsia")}
                </span>
                <span className="text-2xs text-amber-800 dark:text-amber-300 font-medium bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                  {t("squareStudio.schedule.sessionAsiaTime")}
                </span>
              </label>

              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>

              {/* Europe */}
              <label
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 transition-all shadow-2xs ${
                  !isEditing
                    ? "opacity-75 cursor-not-allowed"
                    : "hover:border-amber-400 cursor-pointer"
                }`}
                title={t("squareStudio.schedule.sessionEuropeTooltip")}
              >
                <input
                  type="checkbox"
                  disabled={!isEditing}
                  checked={formConfig.sessions?.europe ?? true}
                  onChange={(e) =>
                    setFormConfig((prev) => ({
                      ...prev,
                      sessions: {
                        ...prev.sessions,
                        europe: e.target.checked,
                      },
                    }))
                  }
                  className="accent-amber-500 w-3.5 h-3.5 cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="text-xs font-normal text-slate-800 dark:text-slate-200">
                  {t("squareStudio.schedule.sessionEurope")}
                </span>
                <span className="text-2xs text-amber-800 dark:text-amber-300 font-medium bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                  {t("squareStudio.schedule.sessionEuropeTime")}
                </span>
              </label>

              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>

              {/* US */}
              <label
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 transition-all shadow-2xs ${
                  !isEditing
                    ? "opacity-75 cursor-not-allowed"
                    : "hover:border-amber-400 cursor-pointer"
                }`}
                title={t("squareStudio.schedule.sessionUsTooltip")}
              >
                <input
                  type="checkbox"
                  disabled={!isEditing}
                  checked={formConfig.sessions?.us ?? true}
                  onChange={(e) =>
                    setFormConfig((prev) => ({
                      ...prev,
                      sessions: {
                        ...prev.sessions,
                        us: e.target.checked,
                      },
                    }))
                  }
                  className="accent-amber-500 w-3.5 h-3.5 cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="text-xs font-normal text-slate-800 dark:text-slate-200">
                  {t("squareStudio.schedule.sessionUs")}
                </span>
                <span className="text-2xs text-amber-800 dark:text-amber-300 font-medium bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                  {t("squareStudio.schedule.sessionUsTime")}
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Chốt Chặn An Toàn (Safety Guardrails) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-medium">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("squareStudio.schedule.guardrailsTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("squareStudio.schedule.guardrailsSubtitle")}
            </p>
          </div>
        </div>

        {/* Guardrail Grid: EXACTLY 4 clean boxes (No duplicate score, no creator id) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {/* Box 1: Setup Score tối thiểu (Single source of truth) */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-800 dark:text-slate-200 font-normal">
                {t("squareStudio.schedule.minScoreLabel")}
              </span>
              <div
                className="relative group/tip inline-flex items-center"
                title={t("squareStudio.schedule.minScoreTooltip")}
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-56 p-2 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                  {t("squareStudio.schedule.minScoreTooltip")}
                  <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">&ge;</span>
              <input
                type="number"
                min={50}
                max={95}
                step={5}
                disabled={!isEditing}
                value={formConfig.minScore ?? 80}
                onChange={(e) =>
                  setFormConfig((prev) => ({
                    ...prev,
                    minScore: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  }))
                }
                className="w-14 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-medium text-center text-amber-800 dark:text-amber-300 focus:outline-none focus:border-amber-500 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
              />
              <span className="text-2xs text-muted-foreground">/ 100</span>
            </div>
          </div>

          {/* Box 2: Dự phòng Bản mẫu mặc định (Fallback Template) */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-800 dark:text-slate-200 font-normal">
                {t("squareStudio.schedule.fallbackTemplateLabel")}
              </span>
              <div
                className="relative group/tip inline-flex items-center"
                title={t("squareStudio.schedule.fallbackTemplateTooltip")}
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-56 p-2 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                  {t("squareStudio.schedule.fallbackTemplateTooltip")}
                  <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                </div>
              </div>
            </div>
            <label className={`inline-flex items-center gap-2 select-none ${!isEditing ? "opacity-75 cursor-not-allowed" : "cursor-pointer"}`}>
              <input
                type="checkbox"
                disabled={!isEditing}
                checked={formConfig.fallbackToTemplate ?? true}
                onChange={(e) =>
                  setFormConfig((prev) => ({
                    ...prev,
                    fallbackToTemplate: e.target.checked,
                  }))
                }
                className="accent-amber-500 w-3.5 h-3.5 rounded cursor-pointer disabled:cursor-not-allowed"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {formConfig.fallbackToTemplate
                  ? t("squareStudio.schedule.guardrailActive")
                  : t("squareStudio.schedule.guardrailInactive")}
              </span>
            </label>
          </div>

          {/* Box 3: Tự động thêm Disclaimer */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-800 dark:text-slate-200 font-normal">
                {t("squareStudio.schedule.disclaimerLabel")}
              </span>
              <div
                className="relative group/tip inline-flex items-center"
                title={t("squareStudio.schedule.disclaimerTooltip")}
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-56 p-2 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                  {t("squareStudio.schedule.disclaimerTooltip")}
                  <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                </div>
              </div>
            </div>
            <label className={`inline-flex items-center gap-2 select-none ${!isEditing ? "opacity-75 cursor-not-allowed" : "cursor-pointer"}`}>
              <input
                type="checkbox"
                disabled={!isEditing}
                checked={formConfig.autoDisclaimer ?? true}
                onChange={(e) =>
                  setFormConfig((prev) => ({
                    ...prev,
                    autoDisclaimer: e.target.checked,
                  }))
                }
                className="accent-amber-500 w-3.5 h-3.5 rounded cursor-pointer disabled:cursor-not-allowed"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {formConfig.autoDisclaimer
                  ? t("squareStudio.schedule.guardrailActive")
                  : t("squareStudio.schedule.guardrailInactive")}
              </span>
            </label>
          </div>

          {/* Box 4: Tự động lọc rác & Chống spam */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-800 dark:text-slate-200 font-normal">
                {t("squareStudio.schedule.noDuplicateLabel")}
              </span>
              <div
                className="relative group/tip inline-flex items-center"
                title={t("squareStudio.schedule.noDuplicateTooltip")}
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-56 p-2 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                  {t("squareStudio.schedule.noDuplicateTooltip")}
                  <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-2xs font-semibold px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 rounded-md border border-emerald-200 dark:border-emerald-800">
                {t("squareStudio.schedule.noDuplicateVal")}
              </span>
            </div>
          </div>
        </div>

        {/* Stop Loss (SL) Strategy & Range Configuration */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Left: Title + Mode Toggle Pills */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {t("squareStudio.schedule.slConfigTitle")}
                </span>
                <div
                  className="relative group/tip inline-flex items-center"
                  title={t("squareStudio.schedule.slTooltip")}
                >
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-2.5 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                    {t("squareStudio.schedule.slTooltip")}
                    <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                  </div>
                </div>
              </div>

              {/* Segmented Mode Button: Cố định vs Ngẫu nhiên */}
              <div className="flex items-center bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-2xs">
                <button
                  type="button"
                  disabled={!isEditing}
                  onClick={() => setFormConfig((prev) => ({ ...prev, slType: "fixed" }))}
                  className={`px-2.5 py-1 rounded-md transition-all font-medium ${
                    formConfig.slType !== "random"
                      ? "bg-amber-400 text-slate-950 shadow-2xs font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  } ${!isEditing ? "cursor-not-allowed opacity-75" : "cursor-pointer"}`}
                >
                  {t("squareStudio.schedule.slFixed", "Cố định")}
                </button>
                <button
                  type="button"
                  disabled={!isEditing}
                  onClick={() => setFormConfig((prev) => ({ ...prev, slType: "random" }))}
                  className={`px-2.5 py-1 rounded-md transition-all font-medium ${
                    formConfig.slType === "random"
                      ? "bg-amber-400 text-slate-950 shadow-2xs font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  } ${!isEditing ? "cursor-not-allowed opacity-75" : "cursor-pointer"}`}
                >
                  {t("squareStudio.schedule.slRandom", "Ngẫu nhiên")}
                </button>
              </div>
            </div>

            {/* Right: Dynamic Inputs */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs text-muted-foreground">
                {formConfig.slType === "random"
                  ? t("squareStudio.schedule.slRangeLabel", "Biên độ SL:")
                  : t("squareStudio.schedule.slFixedLabel", "Tỷ lệ SL:")}
              </span>

              {formConfig.slType === "random" ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0.5}
                    max={50}
                    step={0.5}
                    disabled={!isEditing}
                    value={formConfig.slMinPercent ?? 3.0}
                    onChange={(e) =>
                      setFormConfig((prev) => ({
                        ...prev,
                        slMinPercent: Math.max(0.1, parseFloat(e.target.value) || 0.1),
                      }))
                    }
                    className="w-14 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-medium text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                  />
                  <span className="text-xs text-muted-foreground">%</span>
                  <span className="text-xs text-slate-400 px-0.5">~</span>
                  <input
                    type="number"
                    min={0.5}
                    max={50}
                    step={0.5}
                    disabled={!isEditing}
                    value={formConfig.slMaxPercent ?? 7.0}
                    onChange={(e) =>
                      setFormConfig((prev) => ({
                        ...prev,
                        slMaxPercent: Math.max(
                          prev.slMinPercent ?? 1.0,
                          parseFloat(e.target.value) || 1.0
                        ),
                      }))
                    }
                    className="w-14 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-medium text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                  />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0.5}
                    max={50}
                    step={0.5}
                    disabled={!isEditing}
                    value={formConfig.slPercent ?? 5.0}
                    onChange={(e) =>
                      setFormConfig((prev) => ({
                        ...prev,
                        slPercent: Math.max(0.1, parseFloat(e.target.value) || 0.1),
                      }))
                    }
                    className="w-14 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-medium text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                  />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Binance Square Creator & Khóa API */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center font-medium">
            <Key className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("squareStudio.schedule.accountAndApiTitle", "Tài Khoản & Khóa API Binance Square")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("squareStudio.schedule.accountAndApiSubtitle", "Định danh Creator và khóa bảo mật kết nối trực tiếp với Binance Square")}
            </p>
          </div>
        </div>

        <div className="space-y-3.5">
          {/* Creator ID / Handle (The ONLY place in the entire tab!) */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-normal text-slate-800 dark:text-slate-200">
                {t("squareStudio.schedule.creatorIdLabel")}
              </label>
              <div
                className="relative group/tip inline-flex items-center"
                title={t("squareStudio.schedule.creatorIdTooltip")}
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-2 bg-slate-900 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed text-center font-normal">
                  {t("squareStudio.schedule.creatorIdTooltip")}
                  <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                </div>
              </div>
            </div>

            <input
              type="text"
              disabled={!isEditing}
              value={formConfig.creatorId || ""}
              onChange={(e) =>
                setFormConfig((prev) => ({ ...prev, creatorId: e.target.value }))
              }
              placeholder="@YourCreatorHandle"
              className="w-full sm:w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed tabular-nums font-sans"
            />
          </div>

          {/* API Key Row */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t("squareStudio.schedule.apiKeyLabel")}
                </label>
                <div className="relative group/tip inline-flex items-center">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400 group-hover/tip:text-amber-600 cursor-pointer transition-colors" />
                  <div className="absolute bottom-full left-0 mb-2 hidden group-hover/tip:block w-80 p-3 bg-slate-900/95 text-white text-xs rounded-xl shadow-xl z-50 pointer-events-none leading-relaxed border border-slate-700/80">
                    <div className="font-semibold text-slate-100 mb-1.5 flex items-center justify-between border-b border-slate-800 pb-1.5">
                      <span>X-Square-OpenAPI-Key</span>
                      {squareKeyInfo?.source === "json" && (
                        <span className="text-2xs text-emerald-400 font-medium">{t("squareStudio.schedule.sourceJson")}</span>
                      )}
                      {squareKeyInfo?.source === "env" && (
                        <span className="text-2xs text-sky-400 font-medium">{t("squareStudio.schedule.sourceEnv")}</span>
                      )}
                      {(!squareKeyInfo || squareKeyInfo.source === "none") && (
                        <span className="text-2xs text-amber-400 font-medium">{t("squareStudio.schedule.notConfigured")}</span>
                      )}
                    </div>
                    <p className="text-2xs text-slate-300 mb-2 font-normal">
                      {t("squareStudio.schedule.apiKeyTooltip")}
                    </p>
                    <div className="space-y-1 text-2xs text-slate-300 border-t border-slate-800/80 pt-1.5 font-normal">
                      <div className="font-semibold text-slate-200">{t("squareStudio.schedule.keyPriorityTitle")}</div>
                      <div className="flex items-start gap-1">
                        <span className="text-amber-400 font-bold">•</span>
                        <span>{t("squareStudio.schedule.keyPriorityJson")}</span>
                      </div>
                      <div className="flex items-start gap-1">
                        <span className="text-sky-400 font-bold">•</span>
                        <span>{t("squareStudio.schedule.keyPriorityEnv")}</span>
                      </div>
                    </div>
                    <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-4 border-r border-b border-slate-700/80" />
                  </div>
                </div>
              </div>

              {squareKeyInfo?.source === "json" && (
                <button
                  type="button"
                  onClick={handleResetToEnv}
                  disabled={!isEditing || isSavingKey}
                  className="inline-flex items-center gap-1 text-2xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  title={t("squareStudio.schedule.restoreToEnvTooltip")}
                >
                  <RotateCcw className="w-3 h-3" />
                  {t("squareStudio.schedule.restoreToEnv")}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type={showKey ? "text" : "password"}
                disabled={!isEditing}
                value={formConfig.squareApiKey || ""}
                onChange={(e) =>
                  setFormConfig((prev) => ({ ...prev, squareApiKey: e.target.value }))
                }
                placeholder={t("squareStudio.schedule.apiKeyPlaceholder")}
                className="flex-1 min-w-[200px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed tabular-nums font-sans"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-normal cursor-pointer"
              >
                {showKey
                  ? t("squareStudio.schedule.apiKeyHide")
                  : t("squareStudio.schedule.apiKeyShow")}
              </button>
              <button
                type="button"
                onClick={handleSaveSquareKey}
                disabled={!isEditing || isSavingKey}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 font-medium text-xs shadow-2xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="w-3.5 h-3.5" />
                {isSavingKey ? t("squareStudio.schedule.savingKey") : t("squareStudio.schedule.saveToJson")}
              </button>
              <button
                type="button"
                onClick={handleTestApi}
                disabled={isTestingKey}
                className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-medium text-xs shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {isTestingKey ? t("squareStudio.schedule.testingConn") : t("squareStudio.schedule.testConnBtn")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
