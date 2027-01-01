import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  X,
  History,
  FileText,
  Copy,
  Download,
  Check,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { strategyLabApi, AnalysisRunItem } from "../services/strategyLabApi";

interface StrategyHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function StrategyHistoryDrawer({ isOpen, onClose }: StrategyHistoryDrawerProps) {
  const { t } = useTranslation();
  const [runs, setRuns] = useState<AnalysisRunItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedRun, setSelectedRun] = useState<AnalysisRunItem | null>(null);
  const [reportContent, setReportContent] = useState<string>("");
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadRuns = async () => {
    setIsLoading(true);
    try {
      const res = await strategyLabApi.getRuns(50);
      setRuns(res.runs || []);
    } catch (err: any) {
      toast.error(t("strategyLab.historyDrawer.failedLoadRuns"));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadRuns();
      setSelectedRun(null);
      setReportContent("");
    }
  }, [isOpen]);

  const handleSelectRun = async (run: AnalysisRunItem) => {
    setSelectedRun(run);
    setReportContent("");
    if (run.report_file_name) {
      setIsLoadingReport(true);
      try {
        const res = await strategyLabApi.getReportContent(run.report_file_name);
        setReportContent(res.content || "");
      } catch (err) {
        toast.error(t("strategyLab.historyDrawer.failedLoadReport"));
      } finally {
        setIsLoadingReport(false);
      }
    }
  };

  const handleCopy = () => {
    if (!reportContent) return;
    navigator.clipboard.writeText(reportContent);
    setCopied(true);
    toast.success(t("strategyLab.copied"));
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!reportContent || !selectedRun) return;
    const blob = new Blob([reportContent], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = selectedRun.report_file_name || `issue_report_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("strategyLab.toastDownloaded"));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-background/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl h-full bg-card border-l border-border shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary border border-primary/20">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {t("strategyLab.historyDrawer.title")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t("strategyLab.historyDrawer.subtitle")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadRuns}
              disabled={isLoading}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              title={t("strategyLab.historyDrawer.refreshTitle")}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: Runs List */}
          <div className={`${selectedRun ? "hidden md:block md:w-5/12" : "w-full"} border-r border-border overflow-y-auto p-4 space-y-2.5`}>
            {isLoading && (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {t("strategyLab.historyDrawer.loading")}
              </div>
            )}

            {!isLoading && runs.length === 0 && (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {t("strategyLab.historyDrawer.empty")}
              </div>
            )}

            {!isLoading &&
              runs.map((r) => {
                const isSelected = selectedRun?.run_id === r.run_id;
                const dateStr = r.started_at ? new Date(r.started_at).toLocaleString() : "N/A";
                return (
                  <div
                    key={r.run_id}
                    onClick={() => handleSelectRun(r)}
                    className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                      isSelected
                        ? "border-primary bg-primary/10 shadow-xs"
                        : "border-border bg-card/60 hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">
                        {r.run_id}
                      </span>
                      <span
                        className={`text-2xs px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                          r.status === "SUCCESS"
                            ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                            : r.status === "PROCESSING"
                            ? "bg-amber-500/10 text-amber-500 border border-amber-500/20 animate-pulse"
                            : "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                        }`}
                      >
                        {r.status === "SUCCESS" && <CheckCircle2 className="w-3 h-3" />}
                        {r.status === "FAILED" && <AlertCircle className="w-3 h-3" />}
                        {r.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                      <span>{r.trade_count} {t("dashboard.tradePnl")}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {dateStr}
                      </span>
                    </div>

                    {r.executive_summary && (
                      <p className="text-xs text-foreground/80 line-clamp-2 mt-1">
                        {r.executive_summary}
                      </p>
                    )}
                  </div>
                );
              })}
          </div>

          {/* Right Column: Report Viewer */}
          {selectedRun && (
            <div className="flex-1 flex flex-col overflow-hidden bg-background">
              {/* Report Header Bar */}
              <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/20">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedRun(null)}
                    className="md:hidden p-1 rounded-md text-muted-foreground hover:bg-muted"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <FileText className="w-4 h-4 text-primary" />
                  <span className="text-xs font-bold truncate max-w-xs">
                    {selectedRun.report_file_name || selectedRun.run_id}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleCopy}
                    disabled={!reportContent}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-border bg-card hover:bg-muted transition cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? t("strategyLab.copied") : "Copy"}</span>
                  </button>
                  <button
                    onClick={handleDownload}
                    disabled={!reportContent}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t("strategyLab.historyDrawer.download")}</span>
                  </button>
                </div>
              </div>

              {/* Report Markdown Container */}
              <div className="flex-1 overflow-y-auto p-5 text-xs">
                {isLoadingReport ? (
                  <div className="py-12 text-center text-muted-foreground">
                    {t("strategyLab.analysisModal.loadingReport")}
                  </div>
                ) : (
                  <div className="prose prose-sm dark:prose-invert max-w-none font-sans">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {reportContent || `*${t("strategyLab.historyDrawer.empty")}*`}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
