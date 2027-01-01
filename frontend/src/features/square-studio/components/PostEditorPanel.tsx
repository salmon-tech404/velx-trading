import React from "react";
import { useTranslation } from "react-i18next";
import {
  Edit3,
  Sparkles,
  Copy,
  Send,
  Loader2,
  Image as ImageIcon,
  X as XIcon,
} from "lucide-react";
import {
  useSquareStudioStore,
} from "../store/squareStudioStore";
import type { TradingStrategyType, TokenSignal } from "../types/squareStudio.types";
import { fetchKeysStatus } from "@/lib/keyManager";

export const PostEditorPanel: React.FC = () => {
  const { t, i18n } = useTranslation();
  const {
    tokens,
    selectedSymbol,
    activeStrategy,
    setActiveStrategy,
    postContent,
    setPostContent,
    regeneratePostContent,
    generateWithAI,
    selectedLlmProvider,
    setSelectedLlmProvider,
    isPublishing,
    isGenerating,
    publishPostNow,
    showToast,
    postLanguage,
    setPostLanguage,
    scheduleConfig,
    setCurrentTab,
    attachedImages,
    addAttachedImage,
    removeAttachedImage,
  } = useSquareStudioStore();

  const prevLangRef = React.useRef(postLanguage);

  React.useEffect(() => {
    if (i18n.language && prevLangRef.current !== i18n.language) {
      prevLangRef.current = i18n.language;
      setPostLanguage(i18n.language);
    }
  }, [i18n.language, setPostLanguage]);

  const [configuredProviders, setConfiguredProviders] = React.useState<
    { id: string; name: string }[]
  >([]);
  const [serverSquareKeySource, setServerSquareKeySource] = React.useState<string>("none");

  const hasBinanceKey = Boolean(
    serverSquareKeySource !== "none" ||
    (scheduleConfig.squareApiKey && scheduleConfig.squareApiKey.trim().length > 0)
  );

  React.useEffect(() => {
    let isMounted = true;
    fetchKeysStatus().then((serverKeys) => {
      if (!isMounted) return;

      const list: { id: string; name: string }[] = [];
      const gemini =
        (typeof window !== "undefined" ? localStorage.getItem("qa-llm-key-gemini") || "" : "") ||
        (serverKeys.GEMINI_API_KEY?.is_configured ? "set" : "");
      const deepseek =
        (typeof window !== "undefined" ? localStorage.getItem("qa-llm-key-deepseek") || "" : "") ||
        (serverKeys.DEEPSEEK_API_KEY?.is_configured ? "set" : "");
      const openai =
        (typeof window !== "undefined" ? localStorage.getItem("qa-llm-key-openai") || "" : "") ||
        (serverKeys.OPENAI_API_KEY?.is_configured ? "set" : "");
      const anthropic =
        (typeof window !== "undefined" ? localStorage.getItem("qa-llm-key-anthropic") || "" : "") ||
        (serverKeys.ANTHROPIC_API_KEY?.is_configured ? "set" : "");

      if (gemini) list.push({ id: "gemini", name: "Google Gemini" });
      if (deepseek) list.push({ id: "deepseek", name: "DeepSeek" });
      if (openai) list.push({ id: "openai", name: "OpenAI GPT" });
      if (anthropic) list.push({ id: "anthropic", name: "Anthropic Claude" });

      setConfiguredProviders(list);

      if (serverKeys.BINANCE_SQUARE_API_KEY?.is_configured) {
        setServerSquareKeySource(serverKeys.BINANCE_SQUARE_API_KEY.source);
      }

      if (list.length > 0 && !list.some((p) => p.id === selectedLlmProvider)) {
        const first = list[0].id;
        setSelectedLlmProvider(first);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [selectedLlmProvider, setSelectedLlmProvider]);

  const fallbackToken: TokenSignal = {
    key: selectedSymbol || "BTCUSDT",
    symbol: selectedSymbol ? `$${selectedSymbol.replace("USDT", "")}` : "$BTC",
    direction: "LONG",
    rawPrice: 0,
    change: "0.00%",
  };

  const currentToken =
    tokens.find((item) => item.key === selectedSymbol) || tokens[0] || fallbackToken;

  const hasContent = postContent.trim().length > 0;
  const wordCount = hasContent ? postContent.trim().split(/\s+/).length : 0;

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (!file) continue;

        const reader = new FileReader();
        reader.onload = (loadEvent) => {
          const result = loadEvent.target?.result;
          if (typeof result === "string") {
            addAttachedImage(result);
          }
        };
        reader.readAsDataURL(file);
        e.preventDefault();
        break;
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (loadEvent) => {
          const result = loadEvent.target?.result;
          if (typeof result === "string") {
            addAttachedImage(result);
          }
        };
        reader.readAsDataURL(file);
      }
    });

    if (e.target) e.target.value = "";
  };

  const handleCopy = async () => {
    if (!hasContent) return;
    try {
      await navigator.clipboard.writeText(postContent);
      showToast(
        t("squareStudio.toasts.copySuccessTitle"),
        t("squareStudio.toasts.copySuccessMsg")
      );
    } catch {
      // Fallback
    }
  };


  const handleGenerateAI = async () => {
    if (configuredProviders.length > 0) {
      await generateWithAI();
    } else {
      regeneratePostContent();
    }
  };

  const handlePublish = async () => {
    if (!hasContent) return;
    if (!hasBinanceKey) {
      showToast(
        t("squareStudio.toasts.keyMissingBinanceSquareTitle"),
        t("squareStudio.toasts.keyMissingBinanceSquareMsg")
      );
      setCurrentTab("schedule");
      return;
    }
    await publishPostNow();
  };

  const handleSelectStrategy = (strategy: TradingStrategyType) => {
    setActiveStrategy(strategy);
    if (strategy === "tp_target") {
      showToast(
        t("squareStudio.toasts.strategyTpActiveTitle"),
        t("squareStudio.toasts.strategyTpActiveMsg")
      );
    } else {
      showToast(
        t("squareStudio.toasts.strategyScalpActiveTitle"),
        t("squareStudio.toasts.strategyScalpActiveMsg")
      );
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col h-full min-h-0 overflow-hidden">
      {/* Top Header */}
      <div className="shrink-0 flex items-center justify-between gap-3 mb-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center font-medium">
            <Edit3 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("squareStudio.editor.title")}
            </h3>
          </div>
        </div>
      </div>

      {/* Middle Section: Merged Token & Strategy, Textarea */}
      <div className="flex-1 min-h-0 flex flex-col space-y-3.5 pr-1.5 overflow-y-auto custom-scroll">
        {/* Merged Token & Strategy Bar: $Token [SHORT] | TP Trading | Scalping */}
        <div className="shrink-0 bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-amber-600 dark:text-amber-400 text-base tracking-tight">
              ${(currentToken?.symbol ?? "$BTC").replace(/^\$/, "")}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-semibold tracking-wide ${
                (currentToken?.direction ?? "LONG") === "LONG"
                  ? "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800"
                  : "bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800"
              }`}
            >
              [{currentToken?.direction ?? "LONG"}]
            </span>

            <span className="text-slate-300 dark:text-slate-700 mx-0.5">|</span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectStrategy("tp_target")}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeStrategy === "tp_target"
                    ? "bg-amber-400 text-slate-950 font-semibold shadow-2xs"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {t("squareStudio.editor.tpTrading")}
              </button>

              <button
                type="button"
                onClick={() => handleSelectStrategy("scalping")}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeStrategy === "scalping"
                    ? "bg-amber-400 text-slate-950 font-semibold shadow-2xs"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {t("squareStudio.editor.scalping")}
              </button>
            </div>
          </div>
        </div>

        {/* Editor Textarea */}
        <div className="flex flex-col flex-1 min-h-0">
          <textarea
            value={postContent}
            onChange={(e) => setPostContent(e.target.value)}
            onPaste={handlePaste}
            rows={7}
            placeholder={t("squareStudio.editor.placeholder")}
            className="w-full flex-1 min-h-[120px] bg-slate-50/90 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-1 focus:ring-amber-500/20 custom-scroll leading-relaxed resize-y shadow-2xs placeholder:text-slate-400 dark:placeholder:text-slate-600"
          />

          {/* Attached Images Thumbnail Gallery (Binance Square Short Post layout) */}
          {attachedImages.length > 0 && (
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
                  <span>{t("squareStudio.editor.attachedImagesTitle")}</span>
                </span>
                <span className="text-2xs text-muted-foreground font-medium">
                  {t("squareStudio.editor.imageCounter", { count: attachedImages.length })}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {attachedImages.map((img, idx) => (
                  <div
                    key={img.id}
                    className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 shadow-sm w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0"
                  >
                    <img
                      src={img.dataUrl}
                      alt={`Attached chart ${idx + 1}`}
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                    />
                    <button
                      type="button"
                      onClick={() => removeAttachedImage(img.id)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center transition-all cursor-pointer shadow-md"
                      title={t("squareStudio.editor.removeImageTooltip")}
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                    <div className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/60 text-2xs text-white/90 font-medium">
                      #{idx + 1}
                    </div>
                  </div>
                ))}

                {attachedImages.length < 4 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 dark:hover:border-amber-400 bg-slate-50 dark:bg-slate-900/50 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer flex-shrink-0"
                    title={t("squareStudio.editor.pasteImageHint")}
                  >
                    <ImageIcon className="w-5 h-5" />
                    <span className="text-2xs font-medium">
                      + {t("squareStudio.editor.attachedImagesTitle")}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hidden File Input for Image Attachments */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Action Bar */}
      <div className="shrink-0 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!hasContent}
            className={`p-2.5 rounded-xl border transition-colors shadow-2xs text-xs flex items-center gap-1.5 font-normal ${
              hasContent
                ? "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                : "bg-slate-50 dark:bg-slate-900 border-slate-200/50 dark:border-slate-800/50 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-50"
            }`}
            title={t("squareStudio.editor.copyBtn")}
          >
            <Copy className="w-4 h-4" />
            <span>{t("squareStudio.editor.copyBtn")}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2.5 rounded-xl border transition-colors shadow-2xs text-xs flex items-center gap-1.5 font-normal bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
            title={t("squareStudio.editor.pasteImageHint")}
          >
            <ImageIcon className="w-4 h-4 text-amber-500" />
            <span className="hidden sm:inline">{t("squareStudio.editor.attachedImagesTitle")}</span>
            <span className="text-2xs tabular-nums text-muted-foreground font-semibold">({attachedImages.length}/4)</span>
          </button>

          <span className="text-xs tabular-nums text-muted-foreground font-normal bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            {wordCount} {t("squareStudio.editor.wordsUnit")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGenerateAI}
            disabled={isGenerating}
            className="px-4 py-2.5 rounded-xl font-medium text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Sparkles className={`w-4 h-4 text-amber-600 dark:text-amber-400 ${isGenerating ? "animate-spin" : ""}`} />
            <span>{hasContent ? t("squareStudio.editor.aiRecreateBtn") : t("squareStudio.editor.aiCreateBtn")}</span>
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={isPublishing || !hasContent}
            className={`px-5 py-2.5 rounded-xl font-medium text-xs sm:text-sm flex items-center gap-2 transition-all shadow-md ${
              hasContent && !isPublishing
                ? "bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer"
                : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-60"
            }`}
          >
            {isPublishing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                <span>{t("squareStudio.editor.publishingBtn")}</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4 text-slate-950" />
                <span>{t("squareStudio.editor.publishBtn")}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
