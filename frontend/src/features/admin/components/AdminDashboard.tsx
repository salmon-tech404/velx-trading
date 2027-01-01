import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import {
  Users,
  KeyRound,
  Lock,
  ArrowLeft,
  SlidersHorizontal,
  TrendingUp,
  ShieldCheck,
  CandlestickChart,
  BookOpen,
  Send,
} from "lucide-react";
import { useAdminStore, type AdminTab } from "../stores/adminStore";
import { useAuthStore } from "@/features/auth";
import { SystemConfigTab } from "./SystemConfigTab";
import { UserManagementTab } from "./UserManagementTab";
import { OtpManagementTab } from "./OtpManagementTab";
import { TradeAnalyticsTab } from "./TradeAnalyticsTab";
import { AuditLogsTab } from "./AuditLogsTab";
import { KnowledgeBaseTab } from "./KnowledgeBaseTab";
import { TelegramWhitelistTab } from "./TelegramWhitelistTab";

interface AdminTabDef {
  id: AdminTab;
  labelKey: string;
  icon: typeof SlidersHorizontal;
  descriptionKey: string;
}

const ADMIN_TABS: AdminTabDef[] = [
  {
    id: "configs",
    labelKey: "admin.tabs.configs.label",
    icon: SlidersHorizontal,
    descriptionKey: "admin.tabs.configs.desc",
  },
  {
    id: "users",
    labelKey: "admin.tabs.users.label",
    icon: Users,
    descriptionKey: "admin.tabs.users.desc",
  },
  {
    id: "otps",
    labelKey: "admin.tabs.otps.label",
    icon: KeyRound,
    descriptionKey: "admin.tabs.otps.desc",
  },
  {
    id: "analytics",
    labelKey: "admin.tabs.analytics.label",
    icon: TrendingUp,
    descriptionKey: "admin.tabs.analytics.desc",
  },
  {
    id: "audit",
    labelKey: "admin.tabs.audit.label",
    icon: ShieldCheck,
    descriptionKey: "admin.tabs.audit.desc",
  },
  {
    id: "knowledge",
    labelKey: "admin.tabs.knowledge.label",
    icon: BookOpen,
    descriptionKey: "admin.tabs.knowledge.desc",
  },
  {
    id: "telegram",
    labelKey: "admin.tabs.telegram.label",
    icon: Send,
    descriptionKey: "admin.tabs.telegram.desc",
  },
];

export function AdminDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isInitialized } = useAuthStore();
  const { activeTab, setActiveTab } = useAdminStore();

  useEffect(() => {
    if (isInitialized && (!user || user.role !== "admin")) {
      navigate("/login");
    }
  }, [user, isInitialized, navigate]);

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-card border border-border rounded-card-md p-6 text-center space-y-3">
          <Lock className="w-10 h-10 text-financial-down mx-auto" />
          <h2 className="text-base font-bold text-foreground">{t("admin.dashboard.adminRequiredTitle")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("admin.dashboard.adminRequiredDesc")}
          </p>
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="px-4 py-2 bg-brand-yellow text-brand-dark font-bold text-xs rounded-pill"
          >
            {t("admin.dashboard.loginAsAdmin")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-4 overflow-hidden [scrollbar-gutter:stable]">
      {/* 1. Header Bar (Stationary, Non-scrolling) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-testid="admin-back-trading-btn"
            onClick={() => navigate("/")}
            className="p-2.5 bg-card hover:bg-muted border border-border rounded-pill text-muted-foreground hover:text-foreground transition-colors duration-150 cursor-pointer shadow-subtle group shrink-0"
            title={t("admin.dashboard.backToTradingTooltip")}
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold text-foreground tracking-tight">
                {t("admin.dashboard.title")}
              </h1>
              <span className="bg-brand-yellow/20 text-brand-yellow border border-brand-yellow/30 text-2xs font-bold px-2.5 py-0.5 rounded-full shadow-subtle flex items-center gap-1.5 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-yellow animate-pulse" />
                {t("admin.dashboard.badge")}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 font-medium">
              {t("admin.dashboard.subtitle")}
            </p>
          </div>
        </div>

        {/* Quick Action Button on Right */}
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-card hover:bg-muted border border-border text-xs font-bold text-muted-foreground hover:text-foreground transition-colors duration-150 cursor-pointer shadow-subtle"
          >
            <CandlestickChart className="w-3.5 h-3.5 text-brand-yellow" />
            <span>{t("admin.dashboard.backToTrading")}</span>
          </button>
        </div>
      </div>

      {/* 2. Modern Redesigned Dedicated Navigation Tab Bar */}
      <div className="bg-card/75 border border-border/80 rounded-card-md p-1.5 shadow-subtle backdrop-blur-xs shrink-0">
        <nav
          aria-label="Admin Navigation Tabs"
          className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none"
        >
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`admin-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-card-sm text-xs font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap select-none shrink-0",
                  isActive
                    ? "bg-brand-yellow text-brand-dark shadow-subtle ring-1 ring-brand-yellow/50"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
                title={t(tab.descriptionKey as any)}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0 transition-colors duration-150",
                    isActive ? "text-brand-dark" : "text-muted-foreground"
                  )}
                />
                <span>{t(tab.labelKey as any)}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* 3. Main Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 pb-6 [scrollbar-gutter:stable]">
        <div key={activeTab} className="animate-in fade-in duration-200">
          {activeTab === "configs" && <SystemConfigTab />}
          {activeTab === "users" && <UserManagementTab />}
          {activeTab === "otps" && <OtpManagementTab />}
          {activeTab === "analytics" && <TradeAnalyticsTab />}
          {activeTab === "audit" && <AuditLogsTab />}
          {activeTab === "knowledge" && <KnowledgeBaseTab />}
          {activeTab === "telegram" && <TelegramWhitelistTab />}
        </div>
      </div>
    </div>
  );
}
