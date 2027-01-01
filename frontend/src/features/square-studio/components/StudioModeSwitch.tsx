import React from "react";
import { useTranslation } from "react-i18next";
import { Zap, Newspaper, Sparkles } from "lucide-react";
import { useSquareStudioStore } from "../store/squareStudioStore";
import type { StudioMode } from "../types/squareStudio.types";

export const StudioModeSwitch: React.FC = () => {
  const { t } = useTranslation();
  const { studioMode, setStudioMode, showToast } = useSquareStudioStore();

  const handleSwitch = (mode: StudioMode) => {
    if (mode === studioMode) return;
    setStudioMode(mode);
    if (mode === "news") {
      showToast(
        t("squareStudio.modeSwitch.newsActiveTitle", "Square News"),
        t("squareStudio.modeSwitch.newsActiveMsg", "Chế độ biên tập tin tức tổng hợp đa nguồn.")
      );
    } else if (mode === "token") {
      showToast(
        t("squareStudio.tokenAnalysis.modeActiveTitle", "Token Analysis Studio"),
        t("squareStudio.tokenAnalysis.modeActiveMsg", "Nghiên cứu chuyên sâu 1 token kết hợp Grok X-Search và số liệu Binance.")
      );
    } else {
      showToast(
        t("squareStudio.modeSwitch.tradingActiveTitle", "Trading Signal"),
        t("squareStudio.modeSwitch.tradingActiveMsg", "Chế độ tạo tín hiệu giao dịch ngắn.")
      );
    }
  };

  return (
    <div className="shrink-0 flex items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2.5 sm:px-4 shadow-2xs mb-3">
      {/* Segmented Mode Button Group */}
      <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
        <button
          type="button"
          onClick={() => handleSwitch("trading")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            studioMode === "trading"
              ? "bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-2xs border border-slate-200/60 dark:border-slate-700 font-semibold"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-normal"
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-amber-500" />
          <span>{t("squareStudio.modeSwitch.tradingMode", "Trading Signal")}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitch("news")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            studioMode === "news"
              ? "bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-2xs border border-slate-200/60 dark:border-slate-700 font-semibold"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-normal"
          }`}
        >
          <Newspaper className="w-3.5 h-3.5 text-amber-500" />
          <span>{t("squareStudio.modeSwitch.newsMode", "Square News")}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitch("token")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            studioMode === "token"
              ? "bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-2xs border border-slate-200/60 dark:border-slate-700 font-semibold"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-normal"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>{t("squareStudio.modeSwitch.tokenMode", "Token Analysis")}</span>
        </button>
      </div>
    </div>
  );
};
