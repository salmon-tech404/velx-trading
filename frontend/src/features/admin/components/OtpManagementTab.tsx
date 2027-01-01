import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import { useAdminStore } from "../stores/adminStore";
import { useAuthStore } from "@/features/auth";
import { toast } from "sonner";

export function OtpManagementTab() {
  const { t, i18n } = useTranslation();
  const { accessToken } = useAuthStore();
  const { otps, otpsLoading, loadOtps, directVerifyOtp, regenerateOtp } = useAdminStore();

  const [searchTerm, setSearchTerm] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [processingUser, setProcessingUser] = useState<string | null>(null);

  const isVi = i18n.language === "vi";

  useEffect(() => {
    loadOtps(accessToken);
  }, [accessToken, loadOtps]);

  const handleCopy = (id: string, code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    toast.success(t("admin.otps.copySuccess", { code }));
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDirectVerify = async (email: string) => {
    setProcessingUser(email);
    try {
      const ok = await directVerifyOtp(accessToken, email);
      if (ok) {
        toast.success(t("admin.otps.directVerifySuccess", { email }));
      } else {
        toast.error(t("admin.otps.directVerifyFailed"));
      }
    } finally {
      setProcessingUser(null);
    }
  };

  const handleRegenerate = async (email: string) => {
    setProcessingUser(email);
    try {
      const res = await regenerateOtp(accessToken, email);
      toast.success(res.message || t("admin.otps.regenerateSuccess", { email }));
    } catch (err: any) {
      toast.error(err.message || t("admin.otps.regenerateFailed"));
    } finally {
      setProcessingUser(null);
    }
  };

  const filteredOtps = otps.filter((item) =>
    item.email?.toLowerCase().includes(searchTerm.toLowerCase().trim())
  );

  const formatExpiry = (expiresAt: string) => {
    try {
      const date = new Date(expiresAt);
      return date.toLocaleTimeString(isVi ? "vi-VN" : "en-US", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      });
    } catch {
      return expiresAt;
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-card border border-border rounded-card-md shadow-card">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-brand-yellow/10 border border-brand-yellow/20 rounded-pill text-brand-yellow">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-foreground tracking-tight whitespace-nowrap">
              {t("admin.otps.title")}
            </h2>
            <p className="text-2xs text-muted-foreground whitespace-nowrap">
              {t("admin.otps.subtitle")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t("admin.otps.searchPlaceholder")}
              className="w-full bg-background border border-border rounded-pill pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow transition"
            />
          </div>

          <button
            type="button"
            onClick={() => loadOtps(accessToken)}
            disabled={otpsLoading}
            className="px-3 py-1.5 bg-card hover:bg-muted border border-border rounded-pill text-xs font-semibold text-foreground transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            title={t("macroCalendar.refresh", "Refresh")}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${otpsLoading ? "animate-spin" : ""}`} />
            <span>{t("macroCalendar.refresh", "Refresh")}</span>
          </button>
        </div>
      </div>

      {/* OTP Table */}
      <div className="bg-card border border-border rounded-card-md shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-2xs tracking-wider text-muted-foreground font-semibold">
                <th className="py-3 px-4 whitespace-nowrap">{t("admin.otps.colEmail")}</th>
                <th className="py-3 px-4 whitespace-nowrap">{t("admin.otps.colCode")}</th>
                <th className="py-3 px-4 whitespace-nowrap">{t("admin.otps.colStatus")}</th>
                <th className="py-3 px-4 whitespace-nowrap">{t("admin.otps.colAttempts")}</th>
                <th className="py-3 px-4 whitespace-nowrap">{t("admin.otps.colExpiresAt")}</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">{t("admin.otps.colActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {otpsLoading && otps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-muted-foreground">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-brand-yellow" />
                      <span className="whitespace-nowrap">{t("admin.otps.loading")}</span>
                    </div>
                  </td>
                </tr>
              ) : filteredOtps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-muted-foreground">
                    <span className="whitespace-nowrap">{t("admin.otps.noOtpsFound")}</span>
                  </td>
                </tr>
              ) : (
                filteredOtps.map((item) => {
                  const isVerified = item.status === "verified";
                  const isExpired = item.status === "expired";

                  return (
                    <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                      {/* Email & Role */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{item.email}</span>
                          <span className="text-2xs px-1.5 py-0.5 rounded bg-muted border border-border text-muted-foreground">
                            {item.role === "admin" ? "Admin" : "User"}
                          </span>
                        </div>
                      </td>

                      {/* OTP Code */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {item.otp_code ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="text-sm font-bold tracking-wider px-2.5 py-1 rounded bg-background border border-border text-brand-yellow select-all tabular-nums">
                              {item.otp_code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(item.id, item.otp_code)}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-brand-yellow transition cursor-pointer"
                              title={t("admin.otps.copyTooltip")}
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3.5 h-3.5 text-financial-up" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-2xs italic">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 text-financial-up bg-financial-up/10 border border-financial-up/20 px-2 py-0.5 rounded-full text-2xs font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t("admin.otps.statusUsed")}</span>
                          </span>
                        ) : isExpired ? (
                          <span className="inline-flex items-center gap-1 text-muted-foreground bg-muted border border-border px-2 py-0.5 rounded-full text-2xs font-semibold">
                            <AlertCircle className="w-3 h-3" />
                            <span>{t("admin.otps.statusExpired")}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-brand-yellow bg-brand-yellow/10 border border-brand-yellow/20 px-2 py-0.5 rounded-full text-2xs font-semibold">
                            <Clock className="w-3 h-3" />
                            <span>{t("admin.otps.statusActive")}</span>
                          </span>
                        )}
                      </td>

                      {/* Attempts */}
                      <td className="py-3 px-4 whitespace-nowrap text-2xs text-muted-foreground tabular-nums">
                        <span>{item.attempts_count || 0}/5</span>
                      </td>

                      {/* Expiration */}
                      <td className="py-3 px-4 whitespace-nowrap text-2xs text-muted-foreground">
                        <span>{formatExpiry(item.expires_at)}</span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {/* Direct Verify Button */}
                          {!isVerified && (
                            <button
                              type="button"
                              onClick={() => handleDirectVerify(item.email)}
                              disabled={processingUser === item.email}
                              className="px-2.5 py-1 bg-financial-up/15 hover:bg-financial-up/25 border border-financial-up/30 text-financial-up rounded-pill text-2xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              title={t("admin.otps.directVerifyBtn")}
                            >
                              <ShieldCheck className="w-3 h-3" />
                              <span>{t("admin.otps.directVerifyBtn")}</span>
                            </button>
                          )}

                          {/* Regenerate OTP Button */}
                          {!isVerified && (
                            <button
                              type="button"
                              onClick={() => handleRegenerate(item.email)}
                              disabled={processingUser === item.email}
                              className="px-2.5 py-1 bg-card hover:bg-muted border border-border text-foreground rounded-pill text-2xs font-semibold transition flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              title={t("admin.otps.regenerateBtn")}
                            >
                              <RotateCcw className="w-3 h-3 text-brand-yellow" />
                              <span>{t("admin.otps.regenerateBtn")}</span>
                            </button>
                          )}

                          {isVerified && (
                            <span className="text-2xs text-muted-foreground italic">
                              {t("admin.otps.statusCompleted")}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
