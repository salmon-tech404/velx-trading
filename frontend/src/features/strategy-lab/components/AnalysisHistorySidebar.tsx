import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  History,
  Plus,
  Search,
  X,
  Trash2,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import type { AnalysisSession, AnalysisMode } from "../types/analysisHistory.types";

interface AnalysisHistorySidebarProps {
  sessions: AnalysisSession[];
  activeSessionId: string | null;
  isOpen: boolean;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export function AnalysisHistorySidebar({
  sessions,
  activeSessionId,
  isOpen,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onClearAll,
  onClose,
}: AnalysisHistorySidebarProps) {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  // Filter sessions by search query
  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      const matchTitle = s.title.toLowerCase().includes(q);
      const matchMessages = s.messages.some((m) => m.text.toLowerCase().includes(q));
      return matchTitle || matchMessages;
    });
  }, [sessions, searchQuery]);

  // Group sessions by date
  const groupedSessions = useMemo(() => {
    if (searchQuery.trim()) {
      return [{ label: "", sessions: filteredSessions }];
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const groups: { label: string; sessions: AnalysisSession[] }[] = [
      { label: t("analysis.history.today", "Hôm nay"), sessions: [] },
      { label: t("analysis.history.yesterday", "Hôm qua"), sessions: [] },
      { label: t("analysis.history.previous7Days", "7 ngày qua"), sessions: [] },
      { label: t("analysis.history.older", "Cũ hơn"), sessions: [] },
    ];

    filteredSessions.forEach((s) => {
      const d = new Date(s.updatedAt || s.createdAt);
      if (d >= today) {
        groups[0].sessions.push(s);
      } else if (d >= yesterday) {
        groups[1].sessions.push(s);
      } else if (d >= sevenDaysAgo) {
        groups[2].sessions.push(s);
      } else {
        groups[3].sessions.push(s);
      }
    });

    return groups.filter((g) => g.sessions.length > 0);
  }, [filteredSessions, searchQuery, t]);

  const formatSessionTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    if (isToday) {
      return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    }

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return t("analysis.history.yesterday", "Hôm qua");
    }

    return `${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1).toString().padStart(2, "0")}`;
  };

  const getModeLabel = (mode: AnalysisMode) => {
    switch (mode) {
      case "market_only":
        return "Market";
      case "quant_only":
        return "Quant";
      default:
        return "Dual";
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Mobile Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-background/70 backdrop-blur-xs lg:hidden animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sidebar Container */}
      <aside
        data-testid="analysis-history-sidebar"
        className={cn(
          "fixed lg:relative inset-y-0 right-0 z-50 lg:z-auto",
          "w-80 max-w-[85vw] lg:max-w-none lg:w-72 xl:w-80 h-full",
          "border-l border-border/60 bg-card/95 lg:bg-card/40 backdrop-blur-md shadow-2xl lg:shadow-none",
          "flex flex-col shrink-0 transition-all select-none"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-semibold tracking-tight text-foreground flex items-center gap-1.5">
                {t("analysis.history.title", "Lịch sử trò chuyện")}
                {sessions.length > 0 && (
                  <span className="text-2xs font-semibold px-1.5 py-0.2 rounded-full bg-primary/10 text-primary border border-primary/20">
                    {sessions.length}
                  </span>
                )}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onNewChat}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-xs font-semibold transition-all shadow-xs"
              title={t("layout.newChat", "Cuộc trò chuyện mới")}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("analysis.history.newChat", "Mới")}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-all"
              title={t("analysis.history.close", "Đóng")}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        {sessions.length > 0 && (
          <div className="p-3 border-b border-border/40 shrink-0">
            <div className="relative flex items-center">
              <Search className="absolute left-2.5 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("analysis.history.searchPlaceholder", "Tìm kiếm cuộc trò chuyện...")}
                className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-muted/50 border border-border/60 text-xs text-foreground placeholder:text-muted-foreground/70 outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 p-0.5 rounded text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Sessions List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {sessions.length === 0 ? (
            /* Empty State: No sessions */
            <div className="h-full flex flex-col items-center justify-center text-center p-4 text-muted-foreground">
              <div className="w-12 h-12 rounded-2xl bg-muted/60 border border-border/60 flex items-center justify-center mb-3 text-muted-foreground/70">
                <MessageSquare className="w-6 h-6" />
              </div>
              <p className="text-xs font-semibold text-foreground mb-1">
                {t("analysis.history.emptyTitle", "Chưa có lịch sử trò chuyện")}
              </p>
              <p className="text-2xs text-muted-foreground max-w-[200px] leading-relaxed mb-4">
                {t("analysis.history.emptySubtitle", "Các câu hỏi và phân tích thị trường sẽ được lưu tự động tại đây.")}
              </p>
              <button
                type="button"
                onClick={onNewChat}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-all shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t("layout.newChat", "Cuộc trò chuyện mới")}</span>
              </button>
            </div>
          ) : filteredSessions.length === 0 ? (
            /* Empty State: No search matches */
            <div className="py-8 text-center text-muted-foreground">
              <p className="text-xs">
                {t("analysis.history.noSearchResults", "Không tìm thấy cuộc trò chuyện phù hợp")}
              </p>
            </div>
          ) : (
            groupedSessions.map((group, gIdx) => (
              <div key={gIdx} className="space-y-1.5">
                {group.label && (
                  <div className="text-2xs font-semibold tracking-wider text-muted-foreground/70 px-2 py-0.5">
                    {group.label}
                  </div>
                )}
                <div className="space-y-1">
                  {group.sessions.map((session) => {
                    const isActive = session.id === activeSessionId;
                    return (
                      <div
                        key={session.id}
                        onClick={() => onSelectSession(session.id)}
                        className={cn(
                          "group relative flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-all",
                          isActive
                            ? "bg-primary/10 border-primary/30 text-primary shadow-xs"
                            : "bg-card/50 hover:bg-muted/60 border-border/40 text-foreground"
                        )}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectSession(session.id);
                          }
                        }}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <div
                            className={cn(
                              "w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 text-xs transition-colors",
                              isActive
                                ? "bg-primary/20 text-primary"
                                : "bg-muted text-muted-foreground group-hover:text-foreground"
                            )}
                          >
                            <MessageSquare className="w-3 h-3" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div
                              className={cn(
                                "font-medium truncate leading-tight mb-1 text-xs",
                                isActive ? "text-primary font-semibold" : "text-foreground"
                              )}
                              title={session.title}
                            >
                              {session.title || t("analysis.history.untitled", "Cuộc trò chuyện mới")}
                            </div>
                            <div className="flex items-center gap-2 text-2xs text-muted-foreground">
                              <span>{formatSessionTime(session.updatedAt || session.createdAt)}</span>
                              <span>•</span>
                              <span className="capitalize">{getModeLabel(session.mode)}</span>
                              <span>•</span>
                              <span>
                                {t("analysis.history.messagesCount", "{{count}} tin nhắn", {
                                  count: session.messages.length,
                                })}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Action buttons on hover */}
                        <div className="flex items-center shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteSession(session.id);
                            }}
                            className={cn(
                              "p-1.5 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-all",
                              isActive ? "opacity-90" : "opacity-0 group-hover:opacity-100"
                            )}
                            title={t("analysis.history.deleteTooltip", "Xóa cuộc trò chuyện")}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Bar */}
        {sessions.length > 0 && (
          <div className="p-3 border-t border-border/60 bg-muted/20 flex items-center justify-between shrink-0">
            <span className="text-2xs text-muted-foreground">
              {t("analysis.history.sessionCount", "{{count}} cuộc trò chuyện", { count: sessions.length })}
            </span>
            <button
              type="button"
              onClick={() => setIsClearConfirmOpen(true)}
              className="text-2xs font-medium text-muted-foreground hover:text-rose-500 hover:underline flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t("analysis.history.clearAll", "Xóa toàn bộ lịch sử")}</span>
            </button>
          </div>
        )}
      </aside>

      {/* Confirmation modal for clearing all sessions */}
      <ConfirmDialog
        open={isClearConfirmOpen}
        title={t("analysis.history.clearAllConfirmTitle", "Xóa toàn bộ lịch sử trò chuyện?")}
        description={t(
          "analysis.history.clearAllConfirmDesc",
          "Thao tác này sẽ xóa vĩnh viễn tất cả các cuộc trò chuyện và phân tích đã lưu trong trình duyệt."
        )}
        confirmLabel={t("common.confirm", "Xóa tất cả")}
        cancelLabel={t("common.cancel", "Hủy")}
        tone="destructive"
        onConfirm={() => {
          setIsClearConfirmOpen(false);
          onClearAll();
        }}
        onCancel={() => setIsClearConfirmOpen(false)}
      />
    </>
  );
}
