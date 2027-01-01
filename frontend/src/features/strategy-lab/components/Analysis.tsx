import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Sparkles,
  Send,
  TrendingUp,
  Activity,
  ShieldAlert,
  Copy,
  Check,
  Zap,
  Target,
  LineChart,
  Bot,
  Compass,
  BarChart3,
  ShieldCheck,
  Plus,
  MessageSquare,
  Globe,
  AlertTriangle,
  BookOpen,
  Lock,
  History,
} from "lucide-react";
import { api } from "@/lib/api";
import { safeGet, safeSet, safeRemove } from "@/lib/storage";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AnalysisAnswer } from "./analysis-report/AnalysisAnswer";
import { AnalysisProgress } from "./analysis-report/AnalysisProgress";
import { AnalysisHistorySidebar } from "./AnalysisHistorySidebar";
import type {
  AnalysisResponseData,
  AnalysisMessage,
  AnalysisSession,
  MultiVectorDataIntegrity,
} from "../types/analysisHistory.types";

export type { MultiVectorDataIntegrity, AnalysisResponseData, AnalysisMessage, AnalysisSession };
type Message = AnalysisMessage;

// Strict emoji stripper regex to guarantee zero emojis
function stripEmojis(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\u{1F600}-\u{1F64F}]/gu, "") // Emoticons
    .replace(/[\u{1F300}-\u{1F5FF}]/gu, "") // Misc Symbols and Pictographs
    .replace(/[\u{1F680}-\u{1F6FF}]/gu, "") // Transport and Map
    .replace(/[\u{1F700}-\u{1F77F}]/gu, "") // Alchemical Symbols
    .replace(/[\u{1F780}-\u{1F7FF}]/gu, "") // Geometric Shapes Extended
    .replace(/[\u{1F800}-\u{1F8FF}]/gu, "") // Supplemental Arrows-C
    .replace(/[\u{1F900}-\u{1F9FF}]/gu, "") // Supplemental Symbols and Pictographs
    .replace(/[\u{1FA00}-\u{1FA6F}]/gu, "") // Chess Symbols
    .replace(/[\u{1FA70}-\u{1FAFF}]/gu, "") // Symbols and Pictographs Extended-A
    .replace(/[\u{2600}-\u{26FF}]/gu, "")   // Misc symbols
    .replace(/[\u{2700}-\u{27BF}]/gu, "")   // Dingbats
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Markdown formatter to guarantee clean readable layout without asterisks
function formatMarkdownText(raw: string): string {
  if (!raw) return "";
  let text = stripEmojis(raw);

  // 1. Break section headers (Section X:, ###) onto fresh newlines
  text = text.replace(/([^\n])\s*(#{1,6}\s+|(?:\b(?:Section|Part|Ph\u1ea7n)\s+\d+:|\b\d+\.\s+[A-Z\u00C0-\u1EF9]))/g, "$1\n\n$2");
  
  // 2. Remove all markdown bold/italic asterisks completely
  text = text.replace(/\*\*(.*?)\*\*/g, "$1");
  text = text.replace(/\*(.*?)\*/g, "$1");
  text = text.replace(/__(.*?)__/g, "$1");
  text = text.replace(/_(.*?)_/g, "$1");
  text = text.replace(/\*{1,}/g, "");

  // 3. Ensure bullet lines (- ) and Note lines start on fresh newlines
  text = text.replace(/([^\n])\s*(\n*-\s+)/g, "$1\n$2");
  text = text.replace(/([^\n])\s*(\n*Note:\s*)/gi, "$1\n\n$2");

  // 4. Clean up any leftover multiple empty lines
  text = text.replace(/\n{3,}/g, "\n\n");
  
  return text.trim();
}

/** Optional numbers are shown as-is or as "no data"; never replaced by a made-up default. */
function withUnit(value: number | null | undefined, unit: string, fallback: string): string {
  return value === null || value === undefined ? fallback : `${value}${unit}`;
}

function getOverallIntegrity(integrity?: "HEALTHY" | "DEGRADED" | "OFFLINE" | MultiVectorDataIntegrity | null): "HEALTHY" | "DEGRADED" {
  if (!integrity) return "HEALTHY";
  if (typeof integrity === "string") return integrity === "DEGRADED" ? "DEGRADED" : "HEALTHY";
  return integrity.overall === "DEGRADED" ? "DEGRADED" : "HEALTHY";
}

function isActionGated(data?: AnalysisResponseData | null): boolean {
  if (!data) return false;
  if (data.trade_setup?.action_gated !== undefined) {
    return Boolean(data.trade_setup.action_gated);
  }
  return getOverallIntegrity(data.data_integrity) === "DEGRADED";
}

export function Analysis() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [traderName] = useState(() => safeGet("qa-trader-name") || "Trader");

  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Multi-session chat history
  const [sessions, setSessions] = useState<AnalysisSession[]>(() => {
    const saved = safeGet<AnalysisSession[]>("qa-analysis-sessions");
    if (saved && Array.isArray(saved) && saved.length > 0) {
      return saved;
    }
    // Migration from legacy single-history format
    const legacy = safeGet<AnalysisMessage[]>("qa-analysis-history");
    if (legacy && Array.isArray(legacy) && legacy.length > 0) {
      const firstUser = legacy.find((m) => m.sender === "user")?.text || "Cuộc trò chuyện trước";
      const initialSession: AnalysisSession = {
        id: `session-${Date.now()}`,
        title: firstUser.length > 40 ? `${firstUser.slice(0, 40).trim()}...` : firstUser,
        createdAt: legacy[0]?.timestamp || Date.now(),
        updatedAt: legacy[legacy.length - 1]?.timestamp || Date.now(),
        mode: "dual",
        messages: legacy,
      };
      return [initialSession];
    }
    return [];
  });

  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const savedActive = safeGet<string>("qa-analysis-active-session-id");
    if (savedActive) return savedActive;
    const savedSessions = safeGet<AnalysisSession[]>("qa-analysis-sessions");
    if (savedSessions && savedSessions.length > 0) {
      return savedSessions[0].id;
    }
    return null;
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    const saved = safeGet<boolean>("qa-analysis-sidebar-open");
    if (saved !== null && saved !== undefined) return saved;
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return false;
  });

  // Automatically activate legacy migrated session if activeSessionId is empty
  useEffect(() => {
    if (!activeSessionId && sessions.length > 0) {
      const savedActive = safeGet<string>("qa-analysis-active-session-id");
      if (!savedActive) {
        setActiveSessionId(sessions[0].id);
      }
    }
  }, []);

  // Sync sessions to storage
  useEffect(() => {
    safeSet("qa-analysis-sessions", sessions);
  }, [sessions]);

  // Sync sidebar open state to storage
  useEffect(() => {
    safeSet("qa-analysis-sidebar-open", isSidebarOpen);
  }, [isSidebarOpen]);

  // Sync active session and legacy history key
  useEffect(() => {
    if (activeSessionId) {
      safeSet("qa-analysis-active-session-id", activeSessionId);
      const active = sessions.find((s) => s.id === activeSessionId);
      if (active) {
        safeSet("qa-analysis-history", active.messages);
      }
    } else {
      safeRemove("qa-analysis-active-session-id");
      safeRemove("qa-analysis-history");
    }
  }, [activeSessionId, sessions]);

  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === activeSessionId) || null;
  }, [sessions, activeSessionId]);

  const messages: Message[] = activeSession ? activeSession.messages : [];

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleNewChat = () => {
    setActiveSessionId(null);
    setInputQuery("");
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  };

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
    setInputQuery("");
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
    }
    toast.success(t("analysis.history.deleteSuccess", "Đã xóa cuộc trò chuyện"));
  };

  const handleClearAllSessions = () => {
    setSessions([]);
    setActiveSessionId(null);
    safeRemove("qa-analysis-sessions");
    safeRemove("qa-analysis-active-session-id");
    safeRemove("qa-analysis-history");
    toast.success(t("analysis.history.clearAllSuccess", "Đã xóa toàn bộ lịch sử trò chuyện"));
  };

  const QUICK_PROMPTS = [
    {
      title: t("analysis.quickPromptMarketTitle"),
      prompt: t("analysis.quickPromptMarketText"),
      icon: TrendingUp,
    },
    {
      title: t("analysis.quickPromptBtcTitle"),
      prompt: t("analysis.quickPromptBtcText"),
      icon: Activity,
    },
    {
      title: t("analysis.quickPromptNearTitle"),
      prompt: t("analysis.quickPromptNearText"),
      icon: Target,
    },
    {
      title: t("analysis.quickPromptSqueezeTitle"),
      prompt: t("analysis.quickPromptSqueezeText"),
      icon: ShieldAlert,
    },
  ];

  const handleSendQuery = async (queryText?: string) => {
    const text = (queryText || inputQuery).trim();
    if (!text || isLoading) return;

    const userMsgId = `user-${Date.now()}`;
    const newMsg: Message = {
      id: userMsgId,
      sender: "user",
      text: stripEmojis(text),
      timestamp: Date.now(),
    };

    let targetSessionId = activeSessionId;

    if (!targetSessionId) {
      targetSessionId = `session-${Date.now()}`;
      const title = text.length > 40 ? `${text.slice(0, 40).trim()}...` : text;
      const newSession: AnalysisSession = {
        id: targetSessionId,
        title,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        mode: "dual",
        messages: [newMsg],
      };
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(targetSessionId);
    } else {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id === targetSessionId) {
            return {
              ...s,
              updatedAt: Date.now(),
              messages: [...s.messages, newMsg],
            };
          }
          return s;
        })
      );
    }

    setInputQuery("");
    setIsLoading(true);

    try {
      const res = await api.post("/api/analysis/query", {
        query: text,
        // Dual covers both cases: market-only when the question names no token, token + market otherwise.
        mode: "dual",
        lang: i18n.language || "en",
      });

      if (res?.data) {
        const cleanedMarkdown = stripEmojis(res.data.ai_analysis_markdown || "");
        const aiMsg: Message = {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: cleanedMarkdown || t("analysis.complete"),
          data: {
            ...res.data,
            ai_analysis_markdown: cleanedMarkdown,
          },
          timestamp: Date.now(),
        };

        setSessions((prev) =>
          prev.map((s) => {
            if (s.id === targetSessionId) {
              return {
                ...s,
                updatedAt: Date.now(),
                messages: [...s.messages, aiMsg],
              };
            }
            return s;
          })
        );
      } else {
        toast.error(t("analysis.noData"));
      }
    } catch (err: any) {
      toast.error(`${t("analysis.connectionError")}: ${err?.message || t("analysis.tryAgain")}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(stripEmojis(text));
    setCopiedId(id);
    toast.success(t("analysis.copySuccess"));
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenChart = (symbol?: string | null) => {
    if (!symbol) return;
    const clean = symbol.replace("USDT", "").toUpperCase();
    navigate(`/?symbol=${clean}`);
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const initialUrlQueryExecutedRef = useRef(false);

  useEffect(() => {
    if (initialUrlQueryExecutedRef.current) return;
    const q = searchParams.get("q") || searchParams.get("query");
    if (q && q.trim()) {
      initialUrlQueryExecutedRef.current = true;
      handleSendQuery(q.trim());
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-hidden relative font-sans">
      {/* Header Bar */}
      <header className="flex items-center justify-between px-6 py-3 border-b border-border/60 bg-card/40 backdrop-blur-md z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-sm">
            <Sparkles className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight flex items-center gap-2">
              Gemini AI Market Intelligence
              <span className="text-2xs px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 font-medium">
                100% Free Stack
              </span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Dual-Stream Analysis: Binance Public Market Intel & Real-Time Quant Engine
            </p>
          </div>
        </div>

        {/* Header actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card hover:bg-muted border border-border/70 text-xs font-medium text-muted-foreground hover:text-foreground transition-all shadow-sm"
            title={t("layout.newChat")}
          >
            <Plus className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline">{t("layout.newChat")}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-history-sidebar-btn"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all shadow-sm",
              isSidebarOpen
                ? "bg-primary/10 text-primary border-primary/30 font-semibold"
                : "bg-card hover:bg-muted border-border/70 text-muted-foreground hover:text-foreground"
            )}
            title={t("analysis.history.title", "Lịch sử trò chuyện")}
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t("analysis.history.title", "Lịch sử trò chuyện")}</span>
            {sessions.length > 0 && (
              <span className="text-2xs font-bold px-1.5 py-0.2 rounded-full bg-primary/20 text-primary">
                {sessions.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Split Body Layout */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* Main Conversation Canvas */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Scrollable Conversation Viewport */}
          <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-6">
        {messages.length === 0 ? (
          /* Landing Screen (Gemini Style) */
          <div className="max-w-3xl mx-auto min-h-[70vh] flex flex-col justify-center items-center text-center animate-in fade-in-50 duration-500">
            {/* Ambient background glow */}
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none -z-10" />

            <div className="space-y-3 mb-8">
              <h2 className="text-3xl md:text-4xl font-normal tracking-tight bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground bg-clip-text text-transparent">
                {t("analysis.greeting", { name: traderName })}
              </h2>
              <p className="text-sm md:text-base text-muted-foreground max-w-md mx-auto font-normal">
                {t("analysis.greetingSubtitle")}
              </p>
            </div>

            {/* Central Input Box */}
            <div className="w-full max-w-2xl bg-card border border-border/80 hover:border-primary/50 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 rounded-2xl shadow-xl transition-all p-3 mb-8">
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendQuery();
                    }
                  }}
                  placeholder={t("analysis.inputPlaceholder")}
                  className="flex-1 bg-transparent border-none outline-none text-sm md:text-base text-foreground placeholder:text-muted-foreground/70 px-2"
                  autoFocus
                />
                <button
                  onClick={() => handleSendQuery()}
                  disabled={!inputQuery.trim() || isLoading}
                  className="p-2.5 rounded-xl bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-md shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Suggestion Chips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl text-left">
              {QUICK_PROMPTS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <button
                    key={idx}
                    onClick={() => handleSendQuery(item.prompt)}
                    className="flex items-start gap-3 p-3.5 rounded-xl border border-border/60 bg-card/60 hover:bg-muted/60 hover:border-primary/40 transition-all text-xs text-muted-foreground hover:text-foreground group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 group-hover:scale-105 transition-transform">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-medium text-foreground text-xs mb-0.5">{item.title}</div>
                      <div className="line-clamp-1 opacity-70">{item.prompt}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Active Conversation Feed */
          <div className="max-w-4xl mx-auto space-y-6 pb-24">
            {messages.map((msg) => (
              <div key={msg.id} className="space-y-3">
                {msg.sender === "user" ? (
                  /* User Message */
                  <div className="flex justify-end">
                    <div className="bg-primary text-primary-foreground px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm max-w-lg shadow-sm">
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  /* AI Response & Smart Cards */
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0 mt-1 shadow-sm">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="flex-1 bg-card border border-border/70 rounded-2xl p-5 shadow-lg space-y-4">
                      {/* Top Bar: Verdict & Confidence */}
                      {msg.data && (
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/50">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "px-3 py-1 rounded-full text-xs font-bold border",
                                msg.data.verdict === "BULLISH"
                                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                                  : msg.data.verdict === "BEARISH"
                                  ? "bg-rose-500/10 text-rose-500 border-rose-500/30"
                                  : "bg-amber-500/10 text-amber-500 border-amber-500/30"
                              )}
                            >
                              {msg.data.verdict}
                            </span>
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {t("analysis.confidence")}: <b className="text-foreground">{msg.data.confidence_score}%</b>
                            </span>
                            <span className="text-xs text-muted-foreground hidden sm:inline">
                              • {t("analysis.statusLabel")}: {msg.data.market_regime}
                            </span>
                          </div>

                          {/* Quick Actions */}
                          <div className="flex items-center gap-2">
                            {msg.data.target_symbol && (
                              <button
                                onClick={() => handleOpenChart(msg.data?.target_symbol)}
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-xs font-medium transition-all"
                              >
                                <LineChart className="w-3.5 h-3.5" />
                                {t("analysis.openChart")}
                              </button>
                            )}
                            <button
                              onClick={() => handleCopy(msg.id, msg.data?.ai_analysis_markdown || msg.text)}
                              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-all"
                              title={t("analysis.copyAnalysis")}
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* 4-Vector Telemetry Intelligence Cards */}
                      {msg.data?.technical_metrics ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
                          {/* Vector 1: Price & Trend */}
                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5">
                                <Coins className="w-3.5 h-3.5 text-primary" />
                                {t("analysis.livePrice")}
                              </span>
                              {typeof msg.data.data_integrity === "object" && msg.data.data_integrity.binance_spot === "DEGRADED" && (
                                <span className="px-1.5 py-0.5 rounded text-2xs text-amber-500 bg-amber-500/10 border border-amber-500/20">
                                  {t("analysis.degradedBadge")}
                                </span>
                              )}
                            </div>
                            <div className="text-sm md:text-base font-bold tabular-nums text-foreground mt-1">
                              ${msg.data.technical_metrics.current_price.toLocaleString()}
                            </div>
                            <div
                              className={cn(
                                "text-xs tabular-nums flex items-center gap-1 mt-0.5",
                                msg.data.technical_metrics.price_change_pct >= 0 ? "text-emerald-500" : "text-rose-500"
                              )}
                            >
                              {msg.data.technical_metrics.price_change_pct >= 0 ? "+" : ""}
                              {msg.data.technical_metrics.price_change_pct}%
                            </div>
                          </div>

                          {/* Vector 1: RSI & Momentum */}
                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center gap-1.5">
                              <Activity className="w-3.5 h-3.5 text-primary" />
                              RSI (14, 15m)
                            </div>
                            <div className="text-sm md:text-base font-bold tabular-nums text-foreground mt-1">
                              {msg.data.technical_metrics.rsi}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5 truncate">
                              {msg.data.technical_metrics.trend_structure}
                            </div>
                          </div>

                          {/* Vector 2: Funding & Derivatives */}
                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5">
                                <Compass className="w-3.5 h-3.5 text-primary" />
                                {t("analysis.fundingRate")}
                              </span>
                              {typeof msg.data.data_integrity === "object" && msg.data.data_integrity.binance_futures === "DEGRADED" && (
                                <span className="px-1.5 py-0.5 rounded text-2xs text-amber-500 bg-amber-500/10 border border-amber-500/20">
                                  {t("analysis.degradedBadge")}
                                </span>
                              )}
                            </div>
                            <div
                              className={cn(
                                "text-sm md:text-base font-bold tabular-nums mt-1",
                                (msg.data.market_intel.futures?.funding_rate_pct ?? 0) < 0
                                   ? "text-rose-500"
                                  : "text-emerald-500"
                              )}
                            >
                              {withUnit(msg.data.market_intel.futures?.funding_rate_pct, "%", t("analysis.notAvailable"))}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5 truncate">
                              {t("analysis.topLong")}: {withUnit(msg.data.market_intel.futures?.top_traders?.long_ratio, "%", t("analysis.notAvailable"))}
                            </div>
                          </div>

                          {/* Vector 1: Support & Resistance */}
                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                              {t("analysis.supportResistance")}
                            </div>
                            <div className="text-xs tabular-nums text-foreground mt-1 truncate">
                              S: ${msg.data.technical_metrics.key_levels.support}
                            </div>
                            <div className="text-xs tabular-nums text-foreground truncate">
                              R: ${msg.data.technical_metrics.key_levels.resistance}
                            </div>
                          </div>

                          {/* Vector 3: Binance Square Sentiment */}
                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5">
                                <MessageSquare className="w-3.5 h-3.5 text-primary" />
                                {t("analysis.announcementTone")}
                              </span>
                              {typeof msg.data.data_integrity === "object" && msg.data.data_integrity.social_sentiment === "DEGRADED" && (
                                <span className="px-1.5 py-0.5 rounded text-2xs text-amber-500 bg-amber-500/10 border border-amber-500/20" title={t("analysis.notAvailable")}>
                                  {t("analysis.notAvailable")}
                                </span>
                              )}
                            </div>
                            <div className="text-sm md:text-base font-bold tabular-nums text-foreground mt-1">
                              {withUnit(msg.data.social_sentiment?.bullish_pct, "% " + t("analysis.bullishShare"), t("analysis.notAvailable"))}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5 truncate" title={msg.data.social_sentiment?.fomo_status ?? undefined}>
                              {msg.data.social_sentiment?.fomo_status ?? t("analysis.notAvailable")}
                            </div>
                          </div>

                          {/* Vector 4: On-Chain TVL & Flow */}
                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5">
                                <Globe className="w-3.5 h-3.5 text-primary" />
                                {t("analysis.onchainFlow")}
                              </span>
                              {typeof msg.data.data_integrity === "object" && msg.data.data_integrity.onchain_macro !== "HEALTHY" && (
                                <span className="px-1.5 py-0.5 rounded text-2xs text-muted-foreground bg-muted border border-border/50">
                                  {t("analysis.degradedBadge")}
                                </span>
                              )}
                            </div>
                            <div className="text-sm md:text-base font-bold tabular-nums text-foreground mt-1">
                              {withUnit(msg.data.onchain_macro?.chain_tvl_billion_usd, t("analysis.billion"), t("analysis.notAvailable"))}
                            </div>
                            <div className="text-xs text-emerald-500 mt-0.5 truncate">
                              {msg.data.onchain_macro?.onchain_flow_status ?? t("analysis.notAvailable")}
                            </div>
                          </div>
                        </div>
                      ) : msg.data ? (
                        /* General Market Overview 4-Vector Telemetry Cards */
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5">
                                <Coins className="w-3.5 h-3.5 text-primary" />
                                {t("analysis.binanceBreadth")}
                              </span>
                              {typeof msg.data.data_integrity === "object" && msg.data.data_integrity.binance_spot === "DEGRADED" && (
                                <span className="px-1.5 py-0.5 rounded text-2xs text-amber-500 bg-amber-500/10 border border-amber-500/20">
                                  {t("analysis.degradedBadge")}
                                </span>
                              )}
                            </div>
                            <div className="text-sm md:text-base font-bold tabular-nums text-foreground mt-1">
                              {withUnit(msg.data.market_intel?.overview?.gainers_pct, "% " + t("analysis.gainers"), t("analysis.notAvailable"))}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {withUnit(msg.data.market_intel?.overview?.total_pairs, " " + t("analysis.usdtPairs"), t("analysis.notAvailable"))}
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center gap-1.5">
                              <Compass className="w-3.5 h-3.5 text-primary" />
                              {t("analysis.fearGreed")}
                            </div>
                            <div className="text-sm md:text-base font-bold tabular-nums text-foreground mt-1">
                              {withUnit(msg.data.market_intel?.overview?.fear_and_greed?.score, " / 100", t("analysis.notAvailable"))}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {msg.data.market_intel?.overview?.fear_and_greed?.label ?? ""}
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5">
                                <MessageSquare className="w-3.5 h-3.5 text-primary" />
                                {t("analysis.announcementTone")}
                              </span>
                              {typeof msg.data.data_integrity === "object" && msg.data.data_integrity.social_sentiment === "DEGRADED" && (
                                <span className="px-1.5 py-0.5 rounded text-2xs text-amber-500 bg-amber-500/10 border border-amber-500/20">
                                  {t("analysis.notAvailable")}
                                </span>
                              )}
                            </div>
                            <div className="text-sm md:text-base font-bold tabular-nums text-foreground mt-1">
                              {withUnit(msg.data.social_sentiment?.bullish_pct, "% " + t("analysis.bullishShare"), t("analysis.notAvailable"))}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5 truncate">
                              {msg.data.social_sentiment?.fomo_status ?? t("analysis.notAvailable")}
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
                            <div className="text-2xs text-muted-foreground flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5">
                                <Globe className="w-3.5 h-3.5 text-primary" />
                                {t("analysis.defiTvl")}
                              </span>
                              {typeof msg.data.data_integrity === "object" && msg.data.data_integrity.onchain_macro !== "HEALTHY" && (
                                <span className="px-1.5 py-0.5 rounded text-2xs text-muted-foreground bg-muted border border-border/50">
                                  {t("analysis.degradedBadge")}
                                </span>
                              )}
                            </div>
                            <div className="text-sm md:text-base font-bold tabular-nums text-foreground mt-1">
                              {withUnit(msg.data.onchain_macro?.chain_tvl_billion_usd, " " + t("analysis.billion"), t("analysis.notAvailable"))}
                            </div>
                            <div className="text-xs text-emerald-500 mt-0.5">
                              {msg.data.onchain_macro?.onchain_flow_status ?? t("analysis.notAvailable")}
                            </div>
                          </div>
                        </div>
                      ) : null}

                      {/* Trade Setup Box (If generated) */}
                      {msg.data?.trade_setup && (
                        <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-2.5">
                          {/* Data Integrity Warning & Action Gating Banner */}
                          {isActionGated(msg.data) && (
                            <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-start gap-2.5 text-amber-600 dark:text-amber-400 text-xs shadow-xs">
                              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                              <div className="space-y-1">
                                <div className="font-bold flex items-center gap-1.5 text-xs">
                                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                                  {t("analysis.simModeBanner")}
                                </div>
                                <div className="text-2xs opacity-90 leading-relaxed">
                                  {msg.data.data_integrity_details && msg.data.data_integrity_details.length > 0
                                    ? msg.data.data_integrity_details.join(" • ")
                                    : t("analysis.simModeDesc")}
                                </div>
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-primary">
                              <Zap className="w-3.5 h-3.5" />
                              {t("analysis.tradeSetupTitle")} ({msg.data.trade_setup.bias})
                            </div>
                            <div className="flex items-center gap-2 text-2xs">
                              {msg.data.ai_engine && (
                                <span className="px-2 py-0.5 rounded-full bg-muted border border-border/50 text-muted-foreground text-2xs font-semibold">
                                  Engine: <b className="text-foreground">{msg.data.ai_engine}</b>
                                </span>
                              )}
                              {msg.data.data_integrity && (() => {
                                const integrityStr = getOverallIntegrity(msg.data?.data_integrity);
                                return (
                                  <span
                                    className={cn(
                                      "px-2 py-0.5 rounded-full border text-2xs font-bold flex items-center gap-1",
                                      integrityStr === "HEALTHY"
                                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                                        : "bg-amber-500/10 border-amber-500/30 text-amber-500"
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "w-1.5 h-1.5 rounded-full",
                                        integrityStr === "HEALTHY" ? "bg-emerald-500" : "bg-amber-500 animate-pulse"
                                      )}
                                    />
                                    {integrityStr}
                                  </span>
                                );
                              })()}
                              <span className="text-muted-foreground">
                                R:R: <b className="text-foreground tabular-nums">{msg.data.trade_setup.risk_reward}</b>
                              </span>
                              <button
                                disabled={isActionGated(msg.data)}
                                onClick={() => {
                                  if (isActionGated(msg.data)) {
                                    toast.error(t("analysis.simCopyLockedToast"));
                                    return;
                                  }
                                  const s = msg.data!.trade_setup!;
                                  const text = `[${s.symbol}] ${s.bias} | Entry: ${s.entry_zone} | TP1: $${s.tp1 ?? s.target_tp} | TP2: $${s.tp2 ?? s.target_tp} | SL: $${s.stop_loss} | R:R: ${s.risk_reward}`;
                                  navigator.clipboard.writeText(text);
                                  toast.success(t("analysis.copySuccessToast"));
                                }}
                                className={cn(
                                  "flex items-center gap-1 px-2.5 py-1 rounded-md border text-2xs font-semibold transition-all",
                                  isActionGated(msg.data)
                                    ? "bg-muted/50 text-muted-foreground/60 border-border/40 cursor-not-allowed opacity-60"
                                    : "bg-primary/10 hover:bg-primary/20 text-primary border-primary/30 cursor-pointer shadow-xs"
                                )}
                                title={isActionGated(msg.data) ? t("analysis.simCopyLockedTitle") : t("analysis.copyOrderTitle")}
                              >
                                {isActionGated(msg.data) ? (
                                  <>
                                    <Lock className="w-3 h-3 text-amber-500" />
                                    <span>{t("analysis.btnLocked")}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>{t("analysis.btnCopy")}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="relative">
                            <div
                              className={cn(
                                "grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs tabular-nums transition-all",
                                isActionGated(msg.data) && "opacity-35 grayscale select-none filter blur-[0.5px] pointer-events-none"
                              )}
                            >
                              <div className="p-2 rounded-lg bg-background/80 border border-border/50">
                                <span className="text-muted-foreground block text-2xs">{t("analysis.entryZone")}</span>
                                <span className="font-semibold text-foreground text-xs">{msg.data.trade_setup.entry_zone}</span>
                              </div>
                              <div className="p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                                <span className="text-emerald-500 block text-2xs font-semibold">TP1 (1.5R - 40%)</span>
                                <span className="font-bold text-emerald-500 text-xs">${msg.data.trade_setup.tp1 ?? msg.data.trade_setup.target_tp}</span>
                              </div>
                              <div className="p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                                <span className="text-emerald-500 block text-2xs font-semibold">TP2 (2.5R - 30%)</span>
                                <span className="font-bold text-emerald-500 text-xs">${msg.data.trade_setup.tp2 ?? msg.data.trade_setup.target_tp}</span>
                              </div>
                              <div className="p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                                <span className="text-emerald-500 block text-2xs font-semibold">TP3 (3.8R)</span>
                                <span className="font-bold text-emerald-500 text-xs">${msg.data.trade_setup.tp3 ?? msg.data.trade_setup.target_tp}</span>
                              </div>
                              <div className="p-2 rounded-lg bg-rose-500/5 border border-rose-500/20">
                                <span className="text-rose-500 block text-2xs font-semibold">{t("analysis.stopLoss")}</span>
                                <span className="font-bold text-rose-500 text-xs">${msg.data.trade_setup.stop_loss}</span>
                              </div>
                            </div>

                            {isActionGated(msg.data) && (
                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <div className="px-3.5 py-1.5 rounded-full bg-background/95 border border-amber-500/50 text-amber-500 shadow-lg backdrop-blur-md flex items-center gap-1.5 text-2xs font-bold">
                                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                                  {t("analysis.simActionLockedBadge")}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Quant Grounding Citations */}
                          {msg.data?.quant_grounding_citations && msg.data.quant_grounding_citations.length > 0 && (
                            <div className="p-2 rounded-lg bg-background/60 border border-border/40 space-y-1">
                              <div className="text-2xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                <BookOpen className="w-3.5 h-3.5 text-primary" />
                                {t("analysis.quantGrounding")}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {msg.data.quant_grounding_citations.map((c, i) => (
                                  <span key={i} className="px-2 py-0.5 rounded bg-muted/80 text-foreground border border-border/50 text-2xs" title={c.source}>
                                    {c.title.replace(/[🛡️📈⚡🔬🧠🌐\s*]/g, " ").trim()}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Legal Disclaimer Footer */}
                          <div className="pt-2 border-t border-border/40 flex items-start gap-1.5 text-2xs text-muted-foreground/80 leading-relaxed">
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                            <span>
                              <b className="text-foreground">{t("analysis.disclaimerLabel")}</b>{" "}
                              {msg.data.trade_setup.disclaimer || t("analysis.disclaimerText")}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Dual-Source RAG Knowledge Base Citations */}
                      {msg.data?.knowledge_citations && msg.data.knowledge_citations.length > 0 && (
                        <div className="p-3 rounded-xl bg-card/80 border border-brand-yellow/30 space-y-2 shadow-xs">
                          <div className="text-2xs font-bold text-foreground flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-brand-yellow">
                              <BookOpen className="w-3.5 h-3.5" />
                              {t("analysis.dualSourceRag")}
                            </span>
                            <span className="text-2xs text-muted-foreground">
                              {t("analysis.referenceSources", { count: msg.data.knowledge_citations.length })}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {msg.data.knowledge_citations.map((k, i) => (
                              <div
                                key={i}
                                className="p-2.5 rounded-lg bg-muted/40 border border-border/50 text-2xs space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-foreground truncate max-w-[200px]" title={k.document_title}>
                                    {k.document_title}
                                  </span>
                                  <span className="px-2 py-0.5 rounded text-2xs font-bold tabular-nums bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 shrink-0">
                                    {(k.similarity * 100).toFixed(1)}% {t("analysis.match")}
                                  </span>
                                </div>
                                <p className="text-2xs text-muted-foreground line-clamp-2 italic bg-background/50 p-1.5 rounded border border-border/30">
                                  "{k.content.replace(/\n/g, " ").trim()}"
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <AnalysisAnswer
                        data={msg.data}
                        legacy={
                      <div className="pt-3 border-t border-border/40 text-xs md:text-sm font-sans space-y-2">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            h1: ({ children }) => (
                              <div className="text-sm md:text-base font-bold text-neutral-900 dark:text-neutral-100 mt-4 mb-2 pb-1 border-b border-border/50">
                                {children}
                              </div>
                            ),
                            h2: ({ children }) => (
                              <div className="text-sm md:text-base font-bold text-neutral-900 dark:text-neutral-100 mt-4 mb-2 pb-1 border-b border-border/50">
                                {children}
                              </div>
                            ),
                            h3: ({ children }) => (
                              <div className="text-sm md:text-base font-bold text-neutral-900 dark:text-neutral-100 mt-4 mb-2 pb-1 border-b border-border/50">
                                {children}
                              </div>
                            ),
                            h4: ({ children }) => (
                              <div className="text-xs md:text-sm font-bold text-neutral-900 dark:text-neutral-100 mt-4 mb-2 pb-1 border-b border-border/40">
                                {children}
                              </div>
                            ),
                            p: ({ children }) => {
                              const str = String(children || "").trim();
                              // Check if line is a section header like "Section 1: ...", "Part 1: ...", etc.
                              if (/^(?:Section\s+\d+:|Part\s+\d+:|Ph\u1ea7n\s+\d+:|第\s*\d+\s*[部章節]:|Ph\u00e2n t\u00edch to\u00e0n c\u1ea3nh|B\u00e1o c\u00e1o|Overview|Report|Analysis|分析レポート)/i.test(str)) {
                                return (
                                  <div className="text-sm md:text-base font-bold text-neutral-900 dark:text-neutral-100 mt-4 mb-2 pb-1 border-b border-border/40">
                                    {children}
                                  </div>
                                );
                              }
                              // Check if line is a section Note
                              if (/^(?:Note|Ghi ch\u00fa|注意|注記):\s*/i.test(str)) {
                                return (
                                  <div className="ml-4 text-xs italic text-muted-foreground/80 mt-1 mb-3.5">
                                    {children}
                                  </div>
                                );
                              }
                              // Check if line is an alert/warning
                              const isAlert = /warning|panic|caution|risk|danger|stop[\s-]?loss|c\u1ea3nh b\u00e1o|r\u1ee7i ro|b\u1eaby gi\u00e1|fakeout|c\u1eaft l\u1ed7|d\u1eebng l\u1ed7|警告|注意|リスク|損切り/i.test(str);
                              if (isAlert) {
                                return (
                                  <div className="ml-4 pl-3 py-1.5 my-2 border-l-2 border-rose-500 bg-rose-500/5 text-rose-600 dark:text-rose-400 text-xs md:text-sm font-normal rounded-r-md leading-relaxed">
                                    {children}
                                  </div>
                                );
                              }
                              return (
                                <p className="ml-4 leading-relaxed mb-2 text-neutral-900 dark:text-neutral-100 font-normal">
                                  {children}
                                </p>
                              );
                            },
                            ul: ({ children }) => <div className="ml-4 space-y-1 my-1.5">{children}</div>,
                            ol: ({ children }) => <div className="ml-4 space-y-1 my-1.5">{children}</div>,
                            li: ({ children }) => {
                              const str = String(children || "").trim();
                              // Check if list item is a Note
                              if (/^(?:Note|Ghi ch\u00fa|注意|注記):\s*/i.test(str)) {
                                return (
                                  <div className="text-xs italic text-muted-foreground/80 mt-1 mb-3">
                                    {children}
                                  </div>
                                );
                              }
                              return (
                                <div className="flex items-start gap-1.5 text-xs md:text-sm text-neutral-900 dark:text-neutral-100 font-normal leading-relaxed py-0.5">
                                  <span className="text-neutral-400 select-none">-</span>
                                  <div className="flex-1">{children}</div>
                                </div>
                              );
                            },
                            strong: ({ children }) => <span className="font-normal text-neutral-900 dark:text-neutral-100">{children}</span>,
                            b: ({ children }) => <span className="font-normal text-neutral-900 dark:text-neutral-100">{children}</span>,
                            em: ({ children }) => <span className="italic text-neutral-900 dark:text-neutral-100">{children}</span>,
                            code: ({ children }) => (
                              <code className="px-1.5 py-0.5 rounded bg-muted/60 text-xs text-neutral-900 dark:text-neutral-100 border border-border/50">
                                {children}
                              </code>
                            ),
                            blockquote: ({ children }) => (
                              <div className="ml-4 border-l-2 border-rose-500/80 pl-3 py-1.5 my-2 bg-rose-500/5 rounded-r-md text-xs text-rose-600 dark:text-rose-400">
                                {children}
                              </div>
                            ),
                          }}
                        >
                          {formatMarkdownText(msg.data?.ai_analysis_markdown || msg.text)}
                        </ReactMarkdown>
                      </div>
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-start gap-3 animate-pulse">
                <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center text-primary shrink-0">
                  <Sparkles className="w-4 h-4 animate-spin" />
                </div>
                <div className="bg-card border border-border rounded-2xl px-5 py-4 text-xs text-muted-foreground flex items-center gap-2 shadow-md">
                  <AnalysisProgress />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
        </div>

        {/* Sticky Bottom Input Bar when in conversation */}
        {messages.length > 0 && (
          <div className="p-4 border-t border-border/60 bg-card/60 backdrop-blur-md shrink-0">
            <div className="max-w-3xl mx-auto flex items-center gap-2 bg-background border border-border/80 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 rounded-xl p-2 shadow-lg">
              <input
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendQuery();
                  }
                }}
                placeholder={t("analysis.inputPlaceholder")}
                className="flex-1 bg-transparent border-none outline-none text-xs md:text-sm text-foreground px-2"
                disabled={isLoading}
              />
              <button
                onClick={() => handleSendQuery()}
                disabled={!inputQuery.trim() || isLoading}
                className="p-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-all shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Sidebar: Conversation History */}
      <AnalysisHistorySidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        isOpen={isSidebarOpen}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        onClearAll={handleClearAllSessions}
        onClose={() => setIsSidebarOpen(false)}
      />
    </div>
  </div>
);
}

// Icon helper component for Coins
function Coins({ className }: { className?: string }) {
  return <BarChart3 className={className} />;
}
