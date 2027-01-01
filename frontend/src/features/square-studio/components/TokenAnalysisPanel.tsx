import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Sparkles,
  Copy,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
  Trash2,
  ShieldCheck,
  Activity,
  Layers,
  FileText,
  Clock,
  Wand2,
  Search,
  Plus,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { useSquareStudioStore } from "../store/squareStudioStore";

interface TokenCheckState {
  valid: boolean;
  symbol: string;
  token_name?: string;
  price_formatted?: string;
  change_24h_pct?: number | null;
  change_24h_formatted?: string;
  volume_24h_formatted?: string;
  message?: string;
}

export const TokenAnalysisPanel: React.FC = () => {
  const { t } = useTranslation();
  const {
    tokens,
    tokenAnalysisSymbol,
    setTokenAnalysisSymbol,
    tokenAnalysisLang,
    setTokenAnalysisLang,
    generatedGrokPrompt,
    setGeneratedGrokPrompt,
    marketSnapshot,
    isGeneratingTokenPrompt,
    generateTokenPrompt,
    grokResultDraft,
    setGrokResultDraft,
    showToast,
  } = useSquareStudioStore();

  const [customInputSymbol, setCustomInputSymbol] = useState("");
  const [showCitationNotes, setShowCitationNotes] = useState(false);
  const [isCheckingToken, setIsCheckingToken] = useState(false);
  const [tokenCheckResult, setTokenCheckResult] = useState<TokenCheckState | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const handleCheckToken = async (targetSym?: string) => {
    const sym = (targetSym || customInputSymbol || tokenAnalysisSymbol || "").trim().toUpperCase().replace("$", "").replace("USDT", "");
    if (!sym) return;
    setIsCheckingToken(true);
    try {
      const res = await fetch(`/api/square/token-check/${sym}`);
      if (res.ok) {
        const data: TokenCheckState = await res.json();
        setTokenCheckResult(data);
        if (data.valid) {
          setTokenAnalysisSymbol(data.symbol);
        }
      } else {
        setTokenCheckResult({
          valid: false,
          symbol: sym,
          message: t("squareStudio.tokenAnalysis.tokenInvalid", "Không tìm thấy token trên Binance"),
        });
      }
    } catch (err: any) {
      setTokenCheckResult({
        valid: false,
        symbol: sym,
        message: err?.message || "Lỗi kiểm tra token",
      });
    } finally {
      setIsCheckingToken(false);
    }
  };

  const handleSelectSuggestion = (symKey: string) => {
    const clean = symKey.toUpperCase().replace("USDT", "");
    setCustomInputSymbol(clean);
    setTokenAnalysisSymbol(clean);
    setIsSearchFocused(false);
    handleCheckToken(clean);
  };

  const handleGenerate = async (targetSym?: string) => {
    const sym = targetSym || customInputSymbol || tokenAnalysisSymbol || "SOL";
    const ok = await generateTokenPrompt(sym);
    if (ok) {
      setCustomInputSymbol("");
      setTokenCheckResult(null);
    }
  };

  const handleClearPrompt = () => {
    setGeneratedGrokPrompt("");
    showToast(
      t("squareStudio.tokenAnalysis.clearPromptBtn", "Đã xóa Prompt"),
      t("squareStudio.tokenAnalysis.toasts.sessionResetMsg", "Nội dung prompt đã được dọn sạch.")
    );
  };

  const handleNewArticle = () => {
    setGeneratedGrokPrompt("");
    setGrokResultDraft("");
    setCustomInputSymbol("");
    setTokenCheckResult(null);
    try {
      localStorage.removeItem("qa-square-token-grok-draft");
    } catch {}
    showToast(
      t("squareStudio.tokenAnalysis.toasts.sessionResetTitle", "Đã làm mới"),
      t("squareStudio.tokenAnalysis.toasts.sessionResetMsg", "Sẵn sàng để viết bài phân tích token mới.")
    );
  };

  const handleCopyPrompt = async () => {
    if (!generatedGrokPrompt) return;
    try {
      await navigator.clipboard.writeText(generatedGrokPrompt);
      showToast(
        t("squareStudio.tokenAnalysis.toasts.copyPromptSuccessTitle", "Đã sao chép Prompt"),
        t("squareStudio.tokenAnalysis.toasts.copyPromptSuccessMsg", "Hãy mở grok.com và dán prompt để nghiên cứu.")
      );
    } catch {
      showToast(
        t("squareStudio.toasts.connErrorTitle", "Lỗi"),
        t("squareStudio.toasts.copyClipboardError", "Không thể sao chép vào bộ nhớ đệm.")
      );
    }
  };

  const handleOpenGrok = () => {
    if (typeof window !== "undefined") {
      window.open("https://grok.com", "_blank", "noopener,noreferrer");
    }
  };

  // Autocomplete matching tokens
  const matchingSuggestions = customInputSymbol.trim()
    ? tokens
        .filter((tok) => {
          const q = customInputSymbol.trim().toUpperCase().replace("$", "");
          return tok.symbol.toUpperCase().includes(q) || tok.key.toUpperCase().includes(q);
        })
        .slice(0, 6)
    : [];

  // Parsing Grok Draft into Section A (Article) and Section B (Citations)
  const delimiterMatch = grokResultDraft.split(/\n\s*={4,}\s*\n/);
  const sectionA = (delimiterMatch[0] || "").trim();
  const sectionB = (delimiterMatch[1] || "").trim();

  // Cashtag detection in Section A or entire draft
  const cashtagRegex = /(?<!\w)\$([A-Za-z][A-Za-z0-9]{1,9}|1INCH)\b/g;
  const targetTextForAuditing = sectionA || grokResultDraft;
  const cashtagMatches = targetTextForAuditing.match(cashtagRegex) || [];
  const hasCashtagError = cashtagMatches.length > 0;

  // Word count & reading time
  const wordCount = targetTextForAuditing ? targetTextForAuditing.split(/\s+/).filter(Boolean).length : 0;
  const readingTime = wordCount > 0 ? Math.max(1, Math.round(wordCount / 180)) : 0;

  const handleFixCashtags = () => {
    if (!grokResultDraft) return;
    const cleaned = grokResultDraft.replace(/(?<!\w)\$([A-Za-z][A-Za-z0-9]{1,9}|1INCH)\b/g, "$1");
    setGrokResultDraft(cleaned);
    showToast(
      t("squareStudio.tokenAnalysis.toasts.fixCashtagSuccessTitle", "Đã làm sạch Cashtags"),
      t("squareStudio.tokenAnalysis.toasts.fixCashtagSuccessMsg", {
        count: cashtagMatches.length,
        defaultValue: `Đã loại bỏ ${cashtagMatches.length} ký hiệu $ để bài viết an toàn trên Square.`,
      })
    );
  };

  const handleCopyCleanArticle = async () => {
    if (!targetTextForAuditing) return;
    // Guarantee no cashtags in copied output
    const cleanArticle = targetTextForAuditing.replace(/(?<!\w)\$([A-Za-z][A-Za-z0-9]{1,9}|1INCH)\b/g, "$1");
    try {
      await navigator.clipboard.writeText(cleanArticle);
      showToast(
        t("squareStudio.tokenAnalysis.toasts.copyArticleSuccessTitle", "Đã sao chép Bài viết"),
        t("squareStudio.tokenAnalysis.toasts.copyArticleSuccessMsg", "Nội dung đã được chuẩn hóa, sẵn sàng đăng lên Binance Square!")
      );
    } catch {
      showToast(
        t("squareStudio.toasts.connErrorTitle", "Lỗi"),
        t("squareStudio.toasts.copyClipboardError", "Không thể sao chép vào bộ nhớ đệm.")
      );
    }
  };

  const handleClearDraft = () => {
    setGrokResultDraft("");
    try {
      localStorage.removeItem("qa-square-token-grok-draft");
    } catch {}
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* ========================================================================= */}
      {/* LEFT COLUMN: Grok Prompt Studio & Live Snapshot (Col-Span 6)              */}
      {/* ========================================================================= */}
      <div className="lg:col-span-6 xl:col-span-6 flex flex-col lg:h-full lg:min-h-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs lg:overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-400/30 flex items-center justify-center text-amber-600 dark:text-amber-400 font-medium shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t("squareStudio.tokenAnalysis.promptStudioTitle", "Grok Prompt Studio")}
                </h3>
                <span className="text-2xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-medium border border-amber-300/60 dark:border-amber-700">
                  Step 1 & 2
                </span>
              </div>
              <p className="text-2xs text-slate-500 dark:text-slate-400">
                {t("squareStudio.tokenAnalysis.promptStudioSubtitle", "Dữ liệu Binance live + Phân tích Grok")}
              </p>
            </div>
          </div>

          {/* Action Header: New Article & Language Switch */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewArticle}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-2xs font-medium transition-all cursor-pointer shadow-2xs shrink-0"
              title="Làm mới để phân tích token mới"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("squareStudio.tokenAnalysis.newArticleBtn", "Viết bài mới")}</span>
            </button>

            {/* Language Switch */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200/80 dark:border-slate-700/80 text-2xs">
              <button
                type="button"
                onClick={() => setTokenAnalysisLang("vi")}
                className={`px-2 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  tokenAnalysisLang === "vi"
                    ? "bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-400 shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => setTokenAnalysisLang("en")}
                className={`px-2 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  tokenAnalysisLang === "en"
                    ? "bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-400 shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                English
              </button>
            </div>
          </div>
        </div>

        {/* Clean, Unified Token Search & Generate Row (No Cluttered Pills) */}
        <div className="shrink-0 space-y-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 absolute left-3 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={customInputSymbol}
                  onFocus={() => setIsSearchFocused(true)}
                  onChange={(e) => {
                    setCustomInputSymbol(e.target.value.toUpperCase());
                    setTokenCheckResult(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setIsSearchFocused(false);
                      if (customInputSymbol.trim()) {
                        handleCheckToken(customInputSymbol.trim());
                      }
                    }
                  }}
                  placeholder={t("squareStudio.tokenAnalysis.searchPlaceholder", "Nhập mã token (VD: SOL, BTC, ETH)...")}
                  className="w-full pl-10 pr-24 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-400 dark:focus:border-amber-400"
                />

                {/* Inline Action Buttons: Clear & Check Token */}
                <div className="absolute right-1.5 flex items-center gap-1">
                  {customInputSymbol && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomInputSymbol("");
                        setTokenCheckResult(null);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                      title="Xóa"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isCheckingToken || !customInputSymbol.trim()}
                    onClick={() => {
                      setIsSearchFocused(false);
                      handleCheckToken(customInputSymbol.trim());
                    }}
                    className="px-2.5 py-1 bg-slate-200/80 hover:bg-amber-100 dark:bg-slate-700/80 dark:hover:bg-amber-950 text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300 font-semibold text-2xs rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                    title="Kiểm tra xem token có tồn tại trên Binance không"
                  >
                    {isCheckingToken ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <span>{t("squareStudio.tokenAnalysis.searchTokenBtn", "Kiểm tra")}</span>
                    )}
                  </button>
                </div>
              </div>

              {/* Autocomplete Suggestions Dropdown */}
              {isSearchFocused && matchingSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden py-1 max-h-56 overflow-y-auto">
                  <div className="px-3 py-1 text-2xs font-semibold text-slate-400 tracking-wider">
                    Gợi ý token Binance
                  </div>
                  {matchingSuggestions.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectSuggestion(item.key);
                      }}
                      className="w-full px-3 py-1.5 flex items-center justify-between text-xs hover:bg-amber-50 dark:hover:bg-amber-950/40 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{item.key}</span>
                        <span className="text-2xs text-slate-400 font-sans tabular-nums">{item.symbol}</span>
                      </div>
                      <div className="flex items-center gap-2 text-2xs">
                        <span className="font-sans tabular-nums text-slate-700 dark:text-slate-300">${item.rawPrice}</span>
                        <span className={`text-2xs font-semibold ${item.change.startsWith("+") ? "text-emerald-600" : "text-rose-600"}`}>
                          {item.change}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isGeneratingTokenPrompt}
              onClick={() => handleGenerate()}
              className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-60 shrink-0"
            >
              {isGeneratingTokenPrompt ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>{isGeneratingTokenPrompt ? t("squareStudio.tokenAnalysis.generatingPrompt", "Đang lấy số liệu...") : t("squareStudio.tokenAnalysis.generatePromptBtn", "Tạo Prompt cho Grok")}</span>
            </button>
          </div>

          {/* Token Check Result Badge */}
          {tokenCheckResult && (
            <div
              className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-2xs border transition-all ${
                tokenCheckResult.valid
                  ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                  : "bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300"
              }`}
            >
              <div className="flex items-center gap-1.5">
                {tokenCheckResult.valid ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                )}
                <span>
                  {tokenCheckResult.valid ? (
                    <>
                      <strong>{tokenCheckResult.token_name || tokenCheckResult.symbol} ({tokenCheckResult.symbol})</strong>: {t("squareStudio.tokenAnalysis.tokenValid", "Hợp lệ trên Binance")} • Giá: <strong>{tokenCheckResult.price_formatted}</strong> {tokenCheckResult.change_24h_formatted && `(${tokenCheckResult.change_24h_formatted})`}
                    </>
                  ) : (
                    tokenCheckResult.message || t("squareStudio.tokenAnalysis.tokenInvalid", "Không tìm thấy token trên Binance")
                  )}
                </span>
              </div>
              {tokenCheckResult.valid && (
                <button
                  type="button"
                  onClick={() => handleGenerate(tokenCheckResult.symbol)}
                  className="px-2 py-0.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-md text-2xs font-semibold cursor-pointer shrink-0 transition-colors"
                >
                  Tạo Prompt ngay
                </button>
              )}
            </div>
          )}
        </div>

        {/* Real-time Binance Market Snapshot Mini Card */}
        {marketSnapshot && (
          <div className="shrink-0 mb-3 bg-amber-50/30 dark:bg-amber-950/15 border border-amber-200/60 dark:border-amber-900/40 rounded-xl p-2.5 text-2xs">
            <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-amber-200/40 dark:border-amber-900/30">
              <span className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <Activity className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>Binance Live Snapshot ({marketSnapshot.symbol})</span>
              </span>
              <span className="text-slate-400 dark:text-slate-500 font-sans tabular-nums text-2xs">
                {marketSnapshot.timestamp_utc}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-2xs">Giá & 24h Change</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                  {marketSnapshot.price_formatted}
                  {marketSnapshot.change_24h_pct !== null && (
                    <span className={`text-2xs font-bold ${marketSnapshot.change_24h_pct >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {marketSnapshot.change_24h_formatted}
                    </span>
                  )}
                </span>
              </div>

              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-2xs">Volume 24h</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {marketSnapshot.volume_24h_formatted}
                </span>
              </div>

              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-2xs">Funding Rate (8h)</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {marketSnapshot.funding_rate_pct !== null ? `${marketSnapshot.funding_rate_pct > 0 ? "+" : ""}${marketSnapshot.funding_rate_pct.toFixed(4)}%` : "N/A"}
                </span>
              </div>

              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-2xs">RSI 4H / 1D</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {marketSnapshot.rsi_4h !== null ? marketSnapshot.rsi_4h.toFixed(1) : "N/A"} / {marketSnapshot.rsi_1d !== null ? marketSnapshot.rsi_1d.toFixed(1) : "N/A"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Prompt View / Edit Textarea */}
        <div className="flex-1 min-h-0 flex flex-col mb-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-2xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <FileText className="w-3 h-3 text-amber-500" />
              <span>{t("squareStudio.tokenAnalysis.promptContentLabel", "Nội dung Prompt:")}</span>
            </span>

            <div className="flex items-center gap-1.5">
              {generatedGrokPrompt && (
                <button
                  type="button"
                  onClick={handleClearPrompt}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 text-2xs font-medium transition-colors cursor-pointer"
                  title="Xóa nội dung Prompt"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{t("squareStudio.tokenAnalysis.clearPromptBtn", "Xóa Prompt")}</span>
                </button>
              )}

              <button
                type="button"
                disabled={!generatedGrokPrompt}
                onClick={handleCopyPrompt}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900 text-amber-800 dark:text-amber-300 text-2xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Copy className="w-3 h-3" />
                <span>{t("squareStudio.tokenAnalysis.copyPromptBtn", "Copy Prompt")}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenGrok}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-2xs font-medium transition-colors cursor-pointer"
                title="Mở Grok ở tab mới"
              >
                <ExternalLink className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>{t("squareStudio.tokenAnalysis.openGrokBtn", "Mở Grok")}</span>
              </button>
            </div>
          </div>

          <textarea
            value={generatedGrokPrompt}
            onChange={(e) => setGeneratedGrokPrompt(e.target.value)}
            placeholder={t("squareStudio.tokenAnalysis.promptPlaceholder", "Nội dung Prompt sẽ xuất hiện tại đây...")}
            className="w-full flex-1 min-h-[220px] p-3 bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-sans tabular-nums text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-amber-400 dark:focus:border-amber-400 resize-none overflow-y-auto leading-relaxed"
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* RIGHT COLUMN: Grok Output Auditor & Cleaner (Col-Span 6)                  */}
      {/* ========================================================================= */}
      <div className="lg:col-span-6 xl:col-span-6 flex flex-col lg:h-full lg:min-h-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs lg:overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-400/30 flex items-center justify-center text-amber-600 dark:text-amber-400 font-medium shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t("squareStudio.tokenAnalysis.auditorTitle", "Grok Response Auditor & Cleaner")}
                </h3>
                <span className="text-2xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium border border-emerald-300/60 dark:border-emerald-700">
                  Ready for Square
                </span>
              </div>
              <p className="text-2xs text-slate-500 dark:text-slate-400">
                {t("squareStudio.tokenAnalysis.auditorSubtitle", "Kiểm tra số từ & làm sạch $CASHTAG")}
              </p>
            </div>
          </div>

          {/* Stats Badges */}
          <div className="flex items-center gap-1.5 text-2xs">
            <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
              <FileText className="w-3 h-3 text-amber-500" />
              <strong className="tabular-nums font-semibold">{wordCount}</strong>
              <span>{t("squareStudio.editor.wordsUnit", "words")}</span>
            </span>
            <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-500" />
              <strong className="tabular-nums font-semibold">{readingTime}</strong>
              <span>min</span>
            </span>
          </div>
        </div>

        {/* Warning / Clean Cashtags Banner */}
        {hasCashtagError && (
          <div className="shrink-0 mb-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/80 rounded-xl p-2.5 flex items-center justify-between gap-2 text-2xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {t("squareStudio.tokenAnalysis.cashtagWarning", {
                  count: cashtagMatches.length,
                  defaultValue: `Phát hiện ${cashtagMatches.length} ký hiệu $CASHTAG (Binance Square sẽ báo lỗi [20028]).`,
                })}
              </span>
            </div>

            <button
              type="button"
              onClick={handleFixCashtags}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold rounded-lg text-2xs shadow-2xs transition-colors cursor-pointer shrink-0"
            >
              {t("squareStudio.tokenAnalysis.fixCashtagsBtn", "Tự động sửa ($SOL ➔ SOL)")}
            </button>
          </div>
        )}

        {/* Actions Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!targetTextForAuditing}
              onClick={handleCopyCleanArticle}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t("squareStudio.tokenAnalysis.copyCleanArticleBtn", "Copy Bài Đăng (Square Ready)")}</span>
            </button>

            {sectionB && (
              <button
                type="button"
                onClick={() => setShowCitationNotes(!showCitationNotes)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-amber-500" />
                <span>{showCitationNotes ? t("squareStudio.tokenAnalysis.hideCitations", "Ẩn nguồn kiểm chứng") : t("squareStudio.tokenAnalysis.showCitations", "Xem nguồn kiểm chứng")}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!grokResultDraft}
            onClick={handleClearDraft}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-40"
            title="Xóa trắng nội dung"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Main Grok Response Editor / Preview Area */}
        <div className="flex-1 min-h-0 flex flex-col mb-1 overflow-hidden">
          {showCitationNotes && sectionB ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="p-2 mb-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-2xs text-slate-700 dark:text-slate-300 font-medium">
                {t("squareStudio.tokenAnalysis.citationsNotice", "Phần B: Ghi chú kiểm chứng (Chỉ dùng để đối chiếu thông tin, không copy đăng lên Square).")}
              </div>
              <textarea
                readOnly
                value={sectionB}
                className="w-full flex-1 p-3 bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-sans tabular-nums text-slate-800 dark:text-slate-200 focus:outline-none resize-none overflow-y-auto leading-relaxed"
              />
            </div>
          ) : (
            <textarea
              value={grokResultDraft}
              onChange={(e) => setGrokResultDraft(e.target.value)}
              placeholder={t("squareStudio.tokenAnalysis.pastePlaceholder", "Dán bài viết từ Grok vào đây để kiểm tra & chuẩn hóa...")}
              className="w-full flex-1 min-h-[280px] p-3.5 bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-400 dark:focus:border-amber-400 resize-none overflow-y-auto leading-relaxed"
            />
          )}
        </div>

        {/* Footer Hint */}
        <div className="shrink-0 flex items-center justify-between text-2xs text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span>{t("squareStudio.tokenAnalysis.footerHint1", "Tự động tách bài đăng & nguồn kiểm chứng")}</span>
          <span>{t("squareStudio.tokenAnalysis.footerHint2", "Không có link thô trong bài • Tự động gắn DYOR")}</span>
        </div>
      </div>
    </div>
  );
};
