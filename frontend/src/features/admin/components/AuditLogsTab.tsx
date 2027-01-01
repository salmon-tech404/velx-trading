import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search, AlertTriangle, CheckCircle, Lock, RefreshCw } from "lucide-react";
import { useAdminStore } from "../stores/adminStore";
import { useAuthStore } from "@/features/auth";

export function AuditLogsTab() {
  const { t, i18n } = useTranslation();
  const { accessToken } = useAuthStore();
  const { auditLogs, auditLoading, loadAuditLogs } = useAdminStore();

  const [emailFilter, setEmailFilter] = useState("");
  const [eventTypeFilter, setEventTypeFilter] = useState("");

  const isVi = i18n.language === "vi";
  const localeStr = isVi ? "vi-VN" : "en-US";

  useEffect(() => {
    loadAuditLogs(accessToken, emailFilter, eventTypeFilter);
  }, [accessToken, emailFilter, eventTypeFilter, loadAuditLogs]);

  const getEventBadge = (type: string) => {
    switch (type) {
      case "LOGIN_SUCCESS":
        return (
          <span className="inline-flex items-center gap-1 text-2xs font-bold text-financial-up bg-financial-up/10 px-2 py-0.5 rounded-full">
            <CheckCircle className="w-3 h-3" />
            LOGIN_SUCCESS
          </span>
        );
      case "LOGIN_FAILED":
        return (
          <span className="inline-flex items-center gap-1 text-2xs font-bold text-financial-down bg-financial-down/10 px-2 py-0.5 rounded-full">
            <AlertTriangle className="w-3 h-3" />
            LOGIN_FAILED
          </span>
        );
      case "LOCKED_OUT":
        return (
          <span className="inline-flex items-center gap-1 text-2xs font-bold text-financial-down bg-financial-down/20 border border-financial-down/30 px-2 py-0.5 rounded-full">
            <Lock className="w-3 h-3" />
            LOCKED_OUT (15M)
          </span>
        );
      case "REGISTER":
        return (
          <span className="inline-flex items-center gap-1 text-2xs font-bold text-brand-yellow bg-brand-yellow/10 px-2 py-0.5 rounded-full">
            REGISTER
          </span>
        );
      case "PASSWORD_RESET_SUCCESS":
      case "PASSWORD_CHANGE":
        return (
          <span className="inline-flex items-center gap-1 text-2xs font-bold text-foreground bg-muted px-2 py-0.5 rounded-full">
            {type}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center text-2xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {type}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2 max-w-lg">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={emailFilter}
              onChange={(e) => setEmailFilter(e.target.value)}
              placeholder={t("admin.audit.searchPlaceholder")}
              className="w-full bg-card border border-border rounded-pill pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-brand-yellow focus:outline-none"
            />
          </div>

          <div className="relative">
            <select
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              className="bg-card border border-border rounded-pill px-3 py-2 text-xs text-foreground focus:border-brand-yellow focus:outline-none cursor-pointer"
            >
              <option value="">{t("admin.audit.filterAllEvents")}</option>
              <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
              <option value="LOGIN_FAILED">LOGIN_FAILED</option>
              <option value="LOCKED_OUT">LOCKED_OUT</option>
              <option value="REGISTER">REGISTER</option>
              <option value="PASSWORD_RESET_SUCCESS">PASSWORD_RESET_SUCCESS</option>
              <option value="PASSWORD_CHANGE">PASSWORD_CHANGE</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadAuditLogs(accessToken, emailFilter, eventTypeFilter)}
          className="p-2 text-muted-foreground hover:text-foreground bg-card border border-border rounded-pill hover:bg-muted transition cursor-pointer self-end sm:self-auto"
          title={t("macroCalendar.refresh", "Refresh")}
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Audit Logs Table */}
      <div className="bg-card border border-border rounded-card-md overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground text-2xs">
                <th className="py-3 px-4 font-semibold">{t("admin.audit.colTime")}</th>
                <th className="py-3 px-3 font-semibold">{t("admin.audit.colAdmin")}</th>
                <th className="py-3 px-3 font-semibold">{t("admin.audit.colAction")}</th>
                <th className="py-3 px-3 font-semibold">{t("admin.audit.colIp")}</th>
                <th className="py-3 px-4 font-semibold">{t("admin.audit.colDetails")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {auditLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    {t("admin.audit.loading")}
                  </td>
                </tr>
              ) : auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    {t("admin.audit.noLogsFound")}
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/20 transition">
                    <td className="py-2.5 px-4 text-2xs text-muted-foreground whitespace-nowrap tabular-nums">
                      {new Date(log.created_at).toLocaleString(localeStr)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-foreground">{log.email}</td>
                    <td className="py-2.5 px-3">{getEventBadge(log.event_type)}</td>
                    <td className="py-2.5 px-3 text-2xs text-muted-foreground tabular-nums">
                      {log.ip_address || "127.0.0.1"}
                    </td>
                    <td className="py-2.5 px-4 text-2xs text-muted-foreground">
                      {log.details && Object.keys(log.details).length > 0
                        ? JSON.stringify(log.details)
                        : "--"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
