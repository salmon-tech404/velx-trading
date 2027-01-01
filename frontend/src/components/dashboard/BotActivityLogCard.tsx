import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FileText, Download, Trash2, Bot, Zap } from "lucide-react";
import { botLogger, type BotLogEntry } from "@/lib/botLogger";
import { safeGet } from "@/lib/storage";
import { toast } from "sonner";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

const MODEL_NAMES: Record<string, string> = {
  "claude-3-7-sonnet-latest": "Claude 3.7 Sonnet",
  "claude-3-5-sonnet-latest": "Claude 3.5 Sonnet",
  "claude-3-5-haiku-latest": "Claude 3.5 Haiku",
  "claude-3-opus-latest": "Claude 3 Opus",
  "gpt-4o": "GPT-4o",
  "gpt-4o-mini": "GPT-4o Mini",
  "o3-mini": "o3-mini (Reasoning)",
  "o1": "o1 (Reasoning)",
  "o1-mini": "o1-mini",
  "gpt-4-turbo": "GPT-4 Turbo",
  "gemini-3.6-flash": "Gemini 3.6 Flash",
  "gemini-2.5-flash": "Gemini 2.5 Flash",
  "gemini-2.5-pro": "Gemini 2.5 Pro",
  "gemini-2.0-flash": "Gemini 2.0 Flash",
  "gemini-1.5-pro": "Gemini 1.5 Pro",
  "gemini-1.5-flash": "Gemini 1.5 Flash",
  "deepseek-chat": "DeepSeek V3",
  "deepseek-reasoner": "DeepSeek R1",
};

export function BotActivityLogCard() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<BotLogEntry[]>(() => botLogger.getLogs());
  const logContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef<boolean>(false);

  // Active Bot LLM Model & Strategy State
  const [activeModel, setActiveModel] = useState<string>(() => safeGet("qa-bot-llm-model") || "claude-3-7-sonnet-latest");
  const [activeStrategy, setActiveStrategy] = useState<string>(() => safeGet("qa-bot-strategy-mode") || "scalping");

  useEffect(() => {
    const handleUpdate = () => {
      setActiveModel(safeGet("qa-bot-llm-model") || "claude-3-7-sonnet-latest");
      setActiveStrategy(safeGet("qa-bot-strategy-mode") || "scalping");
    };

    window.addEventListener("qa-bot-llm-updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener("qa-bot-llm-updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  useEffect(() => {
    return botLogger.subscribe((newLogs) => {
      setLogs(newLogs);
    });
  }, []);

  useEffect(() => {
    const el = logContainerRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    if (isNearBottom || !userScrolledUpRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs]);

  const handleScroll = () => {
    const el = logContainerRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    userScrolledUpRef.current = !isNearBottom;
  };

  const handleExportCsv = () => {
    if (logs.length === 0) {
      toast.info(t("dashboard.toast.noLogsToExport"));
      return;
    }
    const headers = ["Timestamp", "Level", "Category", "Message"];
    const rows = logs.map((l) => [
      `"${l.timestamp}"`,
      `"${l.level}"`,
      `"${l.category}"`,
      `"${l.message.replace(/"/g, '""')}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bot_activity_logs_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(t("dashboard.toast.exportCsvSuccess"));
  };

  const handleExportTxt = () => {
    if (logs.length === 0) {
      toast.info(t("dashboard.toast.noLogsToExport"));
      return;
    }
    const txtContent = logs
      .map((l) => `${formatLogTime(l.timestamp)} [${l.level.toUpperCase()}] [${l.category}] ${l.message}`)
      .join("\n");
    const blob = new Blob([txtContent], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bot_activity_logs_${Date.now()}.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(t("dashboard.toast.exportTxtSuccess"));
  };

  const handleClearLogs = () => {
    botLogger.clear();
    setLogs([]);
    toast.info(t("dashboard.toast.clearLogsSuccess"));
  };

  const formatLogTime = (ts: string) => {
    try {
      const d = new Date(ts);
      if (isNaN(d.getTime())) return ts;
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const ss = String(d.getSeconds()).padStart(2, "0");
      return `[${hh}:${mm}:${ss}]`;
    } catch {
      return `[${ts}]`;
    }
  };

  const friendlyModelName = MODEL_NAMES[activeModel] || activeModel;

  return (
    <Card variant="md" className="h-full p-3.5 shadow-card flex flex-col justify-between overflow-hidden space-y-2">
      {/* Header + Active Model Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 border-b border-border pb-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-pill bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30 flex items-center justify-center shadow-subtle">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <h2 className="text-xs sm:text-sm font-extrabold tracking-tight text-foreground flex items-center gap-1.5">
              {t("dashboard.botActivityLog")}
              <span className="text-2xs text-muted-foreground font-normal px-2 py-0.5 rounded-pill bg-background border border-border tabular-nums">
                {logs.length}
              </span>
            </h2>
          </div>

          {/* Active AI Model & Strategy Badge Strip Under Title */}
          <div className="flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
            <Badge variant="default" size="xs" className="truncate max-w-[220px]">
              <Bot className="w-3 h-3 shrink-0" />
              {friendlyModelName}
            </Badge>

            <Badge variant="neutral" size="xs">
              <Zap className="w-3 h-3 shrink-0 text-brand-yellow" />
              {activeStrategy === "scalping" ? t("dashboard.activity.scalpingStrategy") : t("dashboard.activity.multiTpStrategy")}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={handleExportCsv}
            aria-label={t("dashboard.activity.exportCsvTitle")}
            className="px-2.5 py-1 rounded-pill text-2xs font-bold border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted transition flex items-center gap-1 cursor-pointer shadow-subtle min-h-[30px]"
            title={t("dashboard.activity.exportCsvTitle")}
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportTxt}
            aria-label={t("dashboard.activity.exportTxtTitle")}
            className="px-2.5 py-1 rounded-pill text-2xs font-bold border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted transition flex items-center gap-1 cursor-pointer shadow-subtle min-h-[30px]"
            title={t("dashboard.activity.exportTxtTitle")}
          >
            <Download className="w-3 h-3" />
            <span>TXT</span>
          </button>
          <button
            type="button"
            onClick={handleClearLogs}
            aria-label={t("dashboard.activity.clearLogsTitle")}
            title={t("dashboard.activity.clearLogsTitle")}
            className="p-1.5 rounded-pill bg-background border border-border text-muted-foreground hover:text-financial-down hover:border-financial-down/40 transition cursor-pointer shadow-subtle min-h-[30px] min-w-[30px] flex items-center justify-center"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal Log Console */}
      <div
        ref={logContainerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-[100px] overflow-y-auto bg-background/90 rounded-card-sm p-2.5 text-2xs tabular-nums leading-relaxed border border-border text-foreground/80 space-y-1 select-text scrollbar-thin shadow-inner"
      >
        {logs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-xs">
            {t("dashboard.activity.noLogs")}
          </div>
        ) : (
          logs.map((log) => {
            let levelColor = "text-foreground font-semibold";
            if (log.level === "WARN") levelColor = "text-brand-yellow font-bold";
            if (log.level === "ERROR") levelColor = "text-financial-down font-bold";
            if (log.level === "TRADE") levelColor = "text-financial-up font-bold";

            return (
              <div key={log.id} className="flex items-start gap-1.5 hover:bg-muted/40 px-1.5 py-0.5 rounded transition">
                <span className="text-muted-foreground shrink-0 select-none tabular-nums">
                  {formatLogTime(log.timestamp)}
                </span>
                <span className={`shrink-0 ${levelColor}`}>
                  {log.level}
                </span>
                <span className="text-muted-foreground shrink-0">
                  [{log.category}]
                </span>
                <span className="text-foreground/90 [overflow-wrap:anywhere] break-words">
                  {log.message}
                </span>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
