import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Terminal, Zap, Newspaper, BookOpen, Edit3, Save, X, Trash2 } from "lucide-react";
import { useSquareStudioStore } from "../store/squareStudioStore";
import type { PromptConfig, NewsPromptConfig } from "../types/squareStudio.types";

export const PromptCreatorTab: React.FC = () => {
  const { t } = useTranslation();

  const [promptMode, setPromptMode] = useState<"trading" | "news">("trading");
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [backupTradingConfig, setBackupTradingConfig] = useState<PromptConfig | null>(null);
  const [backupNewsConfig, setBackupNewsConfig] = useState<NewsPromptConfig | null>(null);

  const {
    promptConfig,
    updatePromptConfig,
    resetPromptConfig,
    newsPromptConfig,
    updateNewsPromptConfig,
    resetNewsPromptConfig,
    newsConfig,
    setNewsConfig,
    savePromptConfigToServer,
    showToast,
  } = useSquareStudioStore();

  const getInitialWordCount = () => {
    if (newsConfig.targetLength === "in_depth_2500" || !newsConfig.targetLength) return "2500";
    const digits = String(newsConfig.targetLength).replace(/\D/g, "");
    return digits || "2500";
  };

  const [wordCount, setWordCount] = useState<string>(getInitialWordCount);

  useEffect(() => {
    if (newsConfig.targetLength === "in_depth_2500" || !newsConfig.targetLength) {
      setWordCount("2500");
    } else {
      const digits = String(newsConfig.targetLength).replace(/\D/g, "");
      setWordCount(digits || "2500");
    }
  }, [newsConfig.targetLength]);

  const isTrading = promptMode === "trading";

  const handleStartEdit = () => {
    setBackupTradingConfig({ ...promptConfig });
    setBackupNewsConfig({ ...newsPromptConfig });
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (backupTradingConfig) {
      updatePromptConfig(backupTradingConfig);
    }
    if (backupNewsConfig) {
      updateNewsPromptConfig(backupNewsConfig);
    }
    setBackupTradingConfig(null);
    setBackupNewsConfig(null);
    setIsEditing(false);
  };

  const handleReset = async () => {
    if (!isEditing) return;
    if (isTrading) {
      resetPromptConfig();
      await savePromptConfigToServer();
      showToast(
        t("squareStudio.toasts.resetPromptTitle"),
        t("squareStudio.toasts.resetPromptMsg")
      );
    } else {
      resetNewsPromptConfig();
      showToast(
        t("squareStudio.toasts.resetPromptTitle"),
        t("squareStudio.toasts.resetPromptMsg")
      );
    }
  };

  const handleClearPrompt = (field: "system" | "user") => {
    if (!isEditing) return;
    if (isTrading) {
      if (field === "system") updatePromptConfig({ systemPrompt: "" });
      else updatePromptConfig({ userPromptTemplate: "" });
    } else {
      if (field === "system") updateNewsPromptConfig({ systemPrompt: "" });
      else updateNewsPromptConfig({ userPromptTemplate: "" });
    }
  };

  const handleSave = async () => {
    if (!isEditing) return;
    setBackupTradingConfig(null);
    setBackupNewsConfig(null);
    if (isTrading) {
      await savePromptConfigToServer();
      showToast(
        t("squareStudio.toasts.savePromptTitle"),
        t("squareStudio.toasts.savePromptMsg")
      );
    } else {
      showToast(
        t("squareStudio.toasts.savePromptTitle"),
        t("squareStudio.toasts.savePromptMsg")
      );
    }
    setIsEditing(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 w-fit">
        <button
          type="button"
          onClick={() => {
            if (isEditing) handleCancelEdit();
            setPromptMode("trading");
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            isTrading
              ? "bg-amber-400 dark:bg-amber-500 text-slate-950 shadow-xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{t("squareStudio.promptTab.tabTrading", "Trading")}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isEditing) handleCancelEdit();
            setPromptMode("news");
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            !isTrading
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          }`}
        >
          <Newspaper className="w-3.5 h-3.5" />
          <span>{t("squareStudio.promptTab.tabNews", "News")}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs">
        {/* Card Header */}
        <div className="flex items-center justify-between mb-5 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-medium ${
                isTrading
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
              }`}
            >
              {isTrading ? <Terminal className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
            </div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isTrading
                  ? t("squareStudio.promptTab.title", "Trading Prompt")
                  : t("squareStudio.promptTab.newsTitle", "News Prompt Template")}
              </h3>
              {isEditing && (
                <span
                  className={`text-2xs font-semibold px-2 py-0.5 rounded-full border ${
                    isTrading
                      ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700"
                      : "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700"
                  }`}
                >
                  Editing
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            disabled={!isEditing}
            className={`text-xs font-normal transition-opacity ${
              !isEditing
                ? "text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-40"
                : isTrading
                ? "text-amber-700 dark:text-amber-400 hover:text-amber-800 hover:underline cursor-pointer"
                : "text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline cursor-pointer"
            }`}
          >
            {t("squareStudio.promptTab.resetDefaultBtn")}
          </button>
        </div>

        {/* News Target Article Length */}
        {!isTrading && (
          <div className="flex items-center gap-2 mb-5 pb-4 border-b border-slate-200 dark:border-slate-800 text-xs">
            <label htmlFor="news-word-count" className="font-medium text-slate-700 dark:text-slate-300">
              {t("squareStudio.promptTab.articleLengthLabel", "Độ dài bài viết:")}
            </label>
            <input
              id="news-word-count"
              type="number"
              min={100}
              max={10000}
              step={50}
              value={wordCount}
              onChange={(e) => {
                const val = e.target.value;
                setWordCount(val);
                const num = parseInt(val, 10);
                if (!isNaN(num) && num > 0) {
                  setNewsConfig({ targetLength: String(num) });
                }
              }}
              onBlur={() => {
                if (!wordCount || parseInt(wordCount, 10) <= 0) {
                  setWordCount("2500");
                  setNewsConfig({ targetLength: "2500" });
                }
              }}
              className="w-20 px-2.5 py-1 text-xs border rounded-lg bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 tabular-nums font-semibold text-center"
            />
            <span className="text-2xs text-muted-foreground">
              {t("squareStudio.promptTab.articleLengthHint", "từ (mặc định 2500, có thể nhập số khác tùy ý)")}
            </span>
          </div>
        )}

        {/* 1. System Prompt */}
        <div className="space-y-2 mb-6">
          <div className="flex items-center justify-between">
            <label
              className={`text-xs font-medium tracking-wider ${
                isTrading ? "text-amber-800 dark:text-amber-400" : "text-blue-700 dark:text-blue-400"
              }`}
            >
              {isTrading
                ? t("squareStudio.promptTab.systemPromptLabel", "System Prompt")
                : t("squareStudio.promptTab.newsSystemPromptLabel", "System Prompt")}
            </label>
            {isEditing && (
              <button
                type="button"
                onClick={() => handleClearPrompt("system")}
                className="flex items-center gap-1 text-2xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{t("squareStudio.promptTab.clearPromptBtn", "Clear")}</span>
              </button>
            )}
          </div>
          <textarea
            readOnly={!isEditing}
            value={isTrading ? promptConfig.systemPrompt : newsPromptConfig.systemPrompt}
            onChange={(e) => {
              if (isTrading) {
                updatePromptConfig({ systemPrompt: e.target.value });
              } else {
                updateNewsPromptConfig({ systemPrompt: e.target.value });
              }
            }}
            rows={isTrading ? 10 : 12}
            className={`w-full border rounded-xl p-4 text-xs leading-relaxed custom-scroll transition-all ${
              isEditing
                ? isTrading
                  ? "bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-600 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  : "bg-white dark:bg-slate-900 border-blue-300 dark:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
                : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed select-none"
            }`}
          />
        </div>

        {/* 2. Dynamic User Prompt */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              className={`text-xs font-medium tracking-wider ${
                isTrading ? "text-amber-800 dark:text-amber-400" : "text-blue-700 dark:text-blue-400"
              }`}
            >
              {isTrading
                ? t("squareStudio.promptTab.userPromptLabel", "Dynamic Prompt")
                : t("squareStudio.promptTab.newsUserPromptLabel", "Dynamic Prompt")}
            </label>
            {isEditing && (
              <button
                type="button"
                onClick={() => handleClearPrompt("user")}
                className="flex items-center gap-1 text-2xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{t("squareStudio.promptTab.clearPromptBtn", "Clear")}</span>
              </button>
            )}
          </div>
          <textarea
            readOnly={!isEditing}
            value={isTrading ? promptConfig.userPromptTemplate : newsPromptConfig.userPromptTemplate}
            onChange={(e) => {
              if (isTrading) {
                updatePromptConfig({ userPromptTemplate: e.target.value });
              } else {
                updateNewsPromptConfig({ userPromptTemplate: e.target.value });
              }
            }}
            rows={isTrading ? 8 : 10}
            className={`w-full border rounded-xl p-4 text-xs leading-relaxed custom-scroll transition-all ${
              !isEditing
                ? "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-not-allowed select-text opacity-90"
                : isTrading
                ? "bg-white dark:bg-slate-900 border-amber-400 dark:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-400 text-slate-900 dark:text-slate-100 cursor-text"
                : "bg-white dark:bg-slate-900 border-blue-500 dark:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-slate-100 cursor-text"
            }`}
          />
        </div>

        {/* Action Buttons */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          {!isEditing ? (
            <button
              type="button"
              onClick={handleStartEdit}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors shadow-2xs cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{t("squareStudio.promptTab.editPromptBtn", "Edit")}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t("squareStudio.promptTab.cancelEditPromptBtn", "Cancel")}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={!isEditing}
            className={`flex items-center gap-1.5 px-6 py-2.5 rounded-xl font-medium text-xs transition-all shadow-xs ${
              !isEditing
                ? "bg-slate-100 dark:bg-slate-800/60 text-slate-400 dark:text-slate-600 border border-slate-200/60 dark:border-slate-700/40 cursor-not-allowed opacity-50"
                : isTrading
                ? "bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer"
                : "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t("squareStudio.promptTab.savePromptBtn", "Save")}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
