import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  X,
  Sparkles,
  Bot,
  Play,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Copy,
  Download,
  Check,
  RefreshCw,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { strategyLabApi, AnalysisResponse } from "../services/strategyLabApi";
import { TrackedTrade } from "@/lib/trackerStore";

interface StrategyAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  allTrades: TrackedTrade[];
  selectedTrades: TrackedTrade[];
  onAnalysisSuccess?: () => void;
}

export function StrategyAnalysisModal({
  isOpen,
  onClose,
  allTrades,
  selectedTrades,
  onAnalysisSuccess,
}: StrategyAnalysisModalProps) {
  const { t, i18n } = useTranslation();
  const [scope, setScope] = useState<"SELECTED" | "ALL" | "LOSS" | "WIN">(
    selectedTrades.length > 0 ? "SELECTED" : "LOSS"
  );
  const [strategyId, setStrategyId] = useState<string>("STRAT-001");
  const [availableStrategies, setAvailableStrategies] = useState<any[]>([]);
  const [isLoadingStrategies, setIsLoadingStrategies] = useState(false);

  // Execution state
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressStep, setProgressStep] = useState<number>(0);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [markdownReport, setMarkdownReport] = useState<string>("");
  const [copied, setCopied] = useState(false);

  // Sync scope when selected trades change
  useEffect(() => {
    if (selectedTrades.length > 0) {
      setScope("SELECTED");
    }
  }, [selectedTrades.length]);

  // Load available strategies
  useEffect(() => {
    if (isOpen) {
      setIsLoadingStrategies(true);
      strategyLabApi
        .getStrategies()
        .then((res) => {
          if (res.strategies && res.strategies.length > 0) {
            setAvailableStrategies(res.strategies);
            setStrategyId(res.strategies[0].id);
          }
        })
        .catch(() => {
          // Fallback default
          setAvailableStrategies([
            { id: "STRAT-001", name: "KAMA Adaptive Moving Average Trend Pullback" },
            { id: "STRAT-002", name: "Institutional Liquidity Sweep & Reversal" },
            { id: "STRAT-004", name: "Z-Score Statistical Mean Reversion" },
            { id: "STRAT-006", name: "Triple Barrier Dynamic Sizing" },
          ]);
        })
        .finally(() => setIsLoadingStrategies(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Compute targeted trades based on scope
  const targetTrades = (() => {
    if (scope === "SELECTED") return selectedTrades;
    if (scope === "LOSS") return allTrades.filter((t) => (t.realizedPnlUsd || t.pnl || 0) < 0);
    if (scope === "WIN") return allTrades.filter((t) => (t.realizedPnlUsd || t.pnl || 0) > 0);
    return allTrades;
  })();

  const handleStartAnalysis = async () => {
    if (targetTrades.length === 0) {
      toast.error(t("strategyLab.toastNoTrades"));
      return;
    }

    setIsProcessing(true);
    setProgressStep(1); // 1. Snapshotting
    setResult(null);
    setMarkdownReport("");

    try {
      // Step simulation for visual feedback
      const stepTimer1 = setTimeout(() => setProgressStep(2), 700); // 2. Loading KB
      const stepTimer2 = setTimeout(() => setProgressStep(3), 1400); // 3. LLM Attribution
      const stepTimer3 = setTimeout(() => setProgressStep(4), 2100); // 4. Validating JSON

      // Sync trades first
      await strategyLabApi.syncTrades(targetTrades);

      // Trigger analysis with active system language
      const currentLang = i18n.language && i18n.language.toLowerCase().startsWith("vi") ? "vi" : "en";
      const res = await strategyLabApi.triggerAnalysis({
        trades: targetTrades,
        strategy_id: strategyId,
        language: currentLang,
      });

      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      clearTimeout(stepTimer3);

      setProgressStep(5); // 5. Generated Markdown Report
      setResult(res);

      // Fetch the rendered markdown report content
      if (res.report_file_name) {
        const reportRes = await strategyLabApi.getReportContent(res.report_file_name);
        if (reportRes.content) {
          setMarkdownReport(reportRes.content);
        }
      }

      toast.success(t("strategyLab.analysisModal.title"));
      onAnalysisSuccess?.();
    } catch (err: any) {
      toast.error(err.message || String(err));
      setProgressStep(0);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyMarkdown = () => {
    if (!markdownReport) return;
    navigator.clipboard.writeText(markdownReport);
    setCopied(true);
    toast.success(t("strategyLab.copied"));
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    if (!markdownReport || !result) return;
    const blob = new Blob([markdownReport], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = result.report_file_name || `issue_report_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("strategyLab.toastDownloaded"));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                {t("strategyLab.analysisModal.title")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t("strategyLab.analysisModal.subtitle")}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm font-sans">
          {/* STEP 1: CONFIGURATION (Only shown when not completed) */}
          {!result && !isProcessing && (
            <div className="space-y-5">
              {/* Scope Selection */}
              <div>
                <label className="block text-xs font-semibold text-muted-foreground tracking-wider mb-2">
                  {t("strategyLab.analysisModal.scopeStep")}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setScope("SELECTED")}
                    disabled={selectedTrades.length === 0}
                    className={`p-3 rounded-xl border text-left transition flex flex-col gap-1 cursor-pointer ${
                      scope === "SELECTED"
                        ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                        : selectedTrades.length === 0
                        ? "opacity-50 cursor-not-allowed border-border bg-muted/20"
                        : "border-border bg-card hover:bg-muted/50"
                    }`}
                  >
                    <span className="text-xs">{t("strategyLab.analysisModal.scopeSelected")}</span>
                    <span className="text-sm font-bold">
                      {selectedTrades.length} {t("dashboard.tradePnl")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScope("LOSS")}
                    className={`p-3 rounded-xl border text-left transition flex flex-col gap-1 cursor-pointer ${
                      scope === "LOSS"
                        ? "border-rose-500 bg-rose-500/10 text-rose-500 font-bold shadow-xs"
                        : "border-border bg-card hover:bg-muted/50"
                    }`}
                  >
                    <span className="text-xs">{t("strategyLab.analysisModal.scopeLoss")}</span>
                    <span className="text-sm font-bold text-rose-500">
                      {allTrades.filter((t) => (t.realizedPnlUsd || t.pnl || 0) < 0).length} {t("dashboard.tradePnl")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScope("WIN")}
                    className={`p-3 rounded-xl border text-left transition flex flex-col gap-1 cursor-pointer ${
                      scope === "WIN"
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-500 font-bold shadow-xs"
                        : "border-border bg-card hover:bg-muted/50"
                    }`}
                  >
                    <span className="text-xs">{t("strategyLab.analysisModal.scopeWin")}</span>
                    <span className="text-sm font-bold text-emerald-500">
                      {allTrades.filter((t) => (t.realizedPnlUsd || t.pnl || 0) > 0).length} {t("dashboard.tradePnl")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScope("ALL")}
                    className={`p-3 rounded-xl border text-left transition flex flex-col gap-1 cursor-pointer ${
                      scope === "ALL"
                        ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                        : "border-border bg-card hover:bg-muted/50"
                    }`}
                  >
                    <span className="text-xs">{t("strategyLab.analysisModal.scopeAll")}</span>
                    <span className="text-sm font-bold">
                      {allTrades.length} {t("dashboard.tradePnl")}
                    </span>
                  </button>
                </div>
              </div>

              {/* Strategy Rulebook Selection */}
              <div>
                <label className="block text-xs font-semibold text-muted-foreground tracking-wider mb-2">
                  {t("strategyLab.analysisModal.rulebookStep")}
                </label>
                <select
                  value={strategyId}
                  onChange={(e) => setStrategyId(e.target.value)}
                  disabled={isLoadingStrategies}
                  className="w-full p-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-primary transition"
                >
                  {availableStrategies.map((strat) => (
                    <option key={strat.id} value={strat.id}>
                      [{strat.id}] {strat.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground mt-1.5">
                  {t("strategyLab.analysisModal.rulebookHint")}
                </p>
              </div>

              {/* Advisory Safety Alert */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-500 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  {t("strategyLab.analysisModal.advisoryOnly")}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PROCESSING (Live Progress Tracker) */}
          {isProcessing && (
            <div className="py-8 px-4 flex flex-col items-center justify-center space-y-6 text-center">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                <Bot className="w-7 h-7 text-primary absolute inset-0 m-auto" />
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-bold text-foreground">
                  {t("strategyLab.analysisModal.analyzingTitle")}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t("strategyLab.analysisModal.analyzingSubtitle")}
                </p>
              </div>

              {/* Progress Steps Indicator */}
              <div className="w-full max-w-md bg-muted/40 p-4 rounded-xl border border-border space-y-2.5 text-xs text-left">
                <div className={`flex items-center gap-2 ${progressStep >= 1 ? "text-emerald-500 font-bold" : "text-muted-foreground"}`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t("strategyLab.analysisModal.step1", { count: targetTrades.length })}</span>
                </div>
                <div className={`flex items-center gap-2 ${progressStep >= 2 ? "text-emerald-500 font-bold" : "text-muted-foreground"}`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t("strategyLab.analysisModal.step2")}</span>
                </div>
                <div className={`flex items-center gap-2 ${progressStep >= 3 ? "text-emerald-500 font-bold" : "text-muted-foreground"}`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t("strategyLab.analysisModal.step3")}</span>
                </div>
                <div className={`flex items-center gap-2 ${progressStep >= 4 ? "text-emerald-500 font-bold" : "text-muted-foreground"}`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t("strategyLab.analysisModal.step4")}</span>
                </div>
                <div className={`flex items-center gap-2 ${progressStep >= 5 ? "text-emerald-500 font-bold" : "text-muted-foreground"}`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t("strategyLab.analysisModal.step5")}</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: RESULTS & MARKDOWN VIEWER */}
          {result && !isProcessing && (
            <div className="space-y-5">
              {/* Top Result Banner */}
              <div className="p-4 rounded-xl bg-card border border-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      SUCCESS
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Run ID: <strong>{result.run_id}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyMarkdown}
                      className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg border border-border bg-background hover:bg-muted transition cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? t("strategyLab.copied") : "Copy Markdown"}</span>
                    </button>
                    <button
                      onClick={handleDownloadMarkdown}
                      className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t("strategyLab.historyDrawer.download")} .md</span>
                    </button>
                  </div>
                </div>

                {/* Performance Matrix */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                  <div className="p-2 rounded-lg bg-muted/40 border border-border">
                    <div className="text-muted-foreground">{t("strategyLab.analysisModal.sampleTrades")}</div>
                    <div className="text-sm font-bold text-foreground">{result.trades_count} {t("dashboard.tradePnl")}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/40 border border-border">
                    <div className="text-muted-foreground">{t("strategyLab.analysisModal.winRate")}</div>
                    <div className="text-sm font-bold text-emerald-500">{result.statistics.win_rate_pct}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/40 border border-border">
                    <div className="text-muted-foreground">PROFIT FACTOR</div>
                    <div className="text-sm font-bold text-foreground">{result.statistics.profit_factor ?? "N/A"}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/40 border border-border">
                    <div className="text-muted-foreground">{t("strategyLab.analysisModal.confidence")}</div>
                    <div className="text-sm font-bold text-primary">{Math.round(result.confidence_score * 100)}%</div>
                  </div>
                </div>

                {/* Executive Summary Snippet */}
                <div className="text-xs text-foreground/90 bg-muted/20 p-3 rounded-lg border border-border/50">
                  <strong className="text-primary block mb-1">{t("strategyLab.analysisModal.executiveSummary")}</strong>
                  {result.summary}
                </div>
              </div>

              {/* Markdown Report Preview Box */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-muted-foreground tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-primary" />
                    {t("strategyLab.analysisModal.detailedReport")} ({result.report_file_name})
                  </span>
                </div>
                <div className="max-h-96 overflow-y-auto p-4 rounded-xl border border-border bg-background/95 font-sans prose prose-sm dark:prose-invert max-w-none text-xs">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {markdownReport || t("strategyLab.analysisModal.loadingReport")}
                  </ReactMarkdown>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-border bg-muted/30">
          <span className="text-xs text-muted-foreground">
            {result ? `backend/data/issues/` : `${targetTrades.length} ${t("dashboard.tradePnl")}`}
          </span>

          <div className="flex items-center gap-2">
            {result ? (
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setProgressStep(0);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-bold transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t("strategyLab.analysisModal.reAnalyze")}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartAnalysis}
                disabled={isProcessing || targetTrades.length === 0}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{t("strategyLab.analysisModal.startAnalysis", { count: targetTrades.length })}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
