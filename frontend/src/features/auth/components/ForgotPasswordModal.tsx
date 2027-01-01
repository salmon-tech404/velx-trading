import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  X,
  Mail,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Clock,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
} from "lucide-react";
import { forgotPasswordApi, resetPasswordOtpApi } from "../services/authApi";
import { toast } from "sonner";

interface Props {
  onClose: () => void;
  onSuccess?: (email: string) => void;
}

export function ForgotPasswordModal({ onClose, onSuccess }: Props) {
  const { t } = useTranslation();
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 1: Request OTP for password reset
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    setErrorMessage(null);
    try {
      setIsSubmitting(true);
      const res = await forgotPasswordApi(cleanEmail);
      if (res.dev_otp) {
        setDevOtp(res.dev_otp);
      }
      setStep("otp");
      toast.success(res.message || t("auth.forgot.requestSuccess"));
    } catch (err: any) {
      setErrorMessage(err.message || t("auth.forgot.requestFailed"));
      toast.error(err.message || t("auth.forgot.requestFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    try {
      setIsResending(true);
      setErrorMessage(null);
      const res = await forgotPasswordApi(cleanEmail);
      if (res.dev_otp) {
        setDevOtp(res.dev_otp);
      }
      toast.success(res.message || t("auth.forgot.resendSuccess"));
    } catch (err: any) {
      toast.error(err.message || t("auth.forgot.resendFailed"));
    } finally {
      setIsResending(false);
    }
  };

  // Step 2: Submit OTP and new password
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otpCode.trim();

    if (cleanOtp.length !== 6) {
      setErrorMessage(t("auth.forgot.invalidLength"));
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage(t("auth.forgot.passwordMinLength"));
      return;
    }

    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setErrorMessage(t("auth.forgot.passwordAlphaNumeric"));
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage(t("auth.forgot.passwordMismatch"));
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await resetPasswordOtpApi(cleanEmail, cleanOtp, newPassword);
      toast.success(res.message || t("auth.forgot.resetSuccess"));
      if (onSuccess) {
        onSuccess(cleanEmail);
      } else {
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || t("auth.forgot.resetFailed"));
      toast.error(err.message || t("auth.forgot.resetFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyDevOtp = () => {
    if (!devOtp) return;
    navigator.clipboard.writeText(devOtp);
    setOtpCode(devOtp);
    setCopiedOtp(true);
    toast.success(t("auth.forgot.codeCopiedToast", { code: devOtp }));
    setTimeout(() => setCopiedOtp(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-card border border-border rounded-card-md shadow-floating p-6 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition cursor-pointer p-1 rounded-pill hover:bg-muted"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-pill bg-brand-yellow/15 border border-brand-yellow/30 text-brand-yellow mb-2 shadow-subtle">
            {step === "email" ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <h3 className="text-base font-bold text-foreground tracking-tight">
            {step === "email" ? t("auth.forgot.titleEmail") : t("auth.forgot.titleOtp")}
          </h3>
          <p className="text-xs text-muted-foreground mt-1 px-2">
            {step === "email" ? t("auth.forgot.subtitleEmail") : t("auth.forgot.subtitleOtp")}
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 mb-5">
          <div
            className={`h-1.5 rounded-full transition-all duration-300 ${
              step === "email" ? "w-8 bg-brand-yellow" : "w-3 bg-brand-yellow/40"
            }`}
          />
          <div
            className={`h-1.5 rounded-full transition-all duration-300 ${
              step === "otp" ? "w-8 bg-brand-yellow" : "w-3 bg-border"
            }`}
          />
        </div>

        {/* Error message alert */}
        {errorMessage && (
          <div className="mb-4 p-3 bg-financial-down/10 border border-financial-down/20 rounded-card-sm text-financial-down text-xs flex items-start gap-2">
            <span className="shrink-0 font-bold">•</span>
            <span>{errorMessage}</span>
          </div>
        )}

        {/* STEP 1: Email Form */}
        {step === "email" && (
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-2xs font-semibold text-muted-foreground flex items-center justify-between">
                <span>{t("auth.forgot.emailLabel")}</span>
                <span className="text-muted-foreground/60 font-normal">{t("auth.forgot.emailRequired")}</span>
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("auth.forgot.emailPlaceholder")}
                  className="w-full bg-background border border-border rounded-pill pl-9 pr-4 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition"
                />
                <Mail className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* Expiry Notice Callout */}
            <div className="p-3 bg-card-hover border border-border rounded-card-sm flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-brand-yellow shrink-0 mt-0.5" />
              <div className="text-2xs text-muted-foreground space-y-0.5">
                <span className="font-semibold text-foreground block">
                  {t("auth.forgot.expiryNoticeTitle")}
                </span>
                <span>
                  {t("auth.forgot.expiryNoticeDesc")}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !email.trim()}
              className="w-full py-2.5 px-4 bg-brand-yellow hover:bg-brand-yellow-hover text-brand-dark font-bold text-xs rounded-pill shadow-subtle transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>{t("auth.forgot.submittingEmail")}</span>
              ) : (
                <>
                  <span>{t("auth.forgot.submitEmail")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 2: OTP & New Password Form */}
        {step === "otp" && (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            {/* Account Info Pill */}
            <div className="flex items-center justify-between p-2.5 bg-background border border-border rounded-card-sm">
              <div className="flex items-center gap-2 truncate">
                <Mail className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                <span className="text-2xs text-foreground font-medium truncate">{email}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setErrorMessage(null);
                }}
                className="text-2xs text-brand-yellow hover:underline cursor-pointer shrink-0 ml-2"
              >
                {t("auth.login.changeEmail")}
              </button>
            </div>

            {/* Admin OTP System Policy Notice */}
            <div className="p-3 bg-brand-yellow/10 border border-brand-yellow/20 rounded-card-sm flex items-start gap-2.5 text-brand-yellow">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="text-2xs space-y-0.5">
                <span className="font-bold block">
                  {t("auth.forgot.adminPolicyTitle")}
                </span>
                <span className="text-muted-foreground block leading-relaxed">
                  {t("auth.forgot.adminPolicyDesc")}
                </span>
              </div>
            </div>

            {/* Dev Mode OTP Quick-fill */}
            {devOtp && (
              <div className="p-2.5 bg-card-hover border border-dashed border-brand-yellow/40 rounded-card-sm flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-2xs bg-brand-yellow/20 text-brand-yellow font-bold px-1.5 py-0.5 rounded">
                    {t("auth.forgot.devMode")}
                  </span>
                  <span className="text-2xs text-foreground tabular-nums font-bold tracking-wider">
                    {devOtp}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyDevOtp}
                  className="inline-flex items-center gap-1 text-2xs font-semibold text-brand-yellow hover:underline cursor-pointer px-2 py-1 rounded bg-brand-yellow/10 hover:bg-brand-yellow/20 transition"
                >
                  {copiedOtp ? (
                    <>
                      <Check className="w-3 h-3 text-financial-up" />
                      <span>{t("auth.forgot.copied")}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>{t("auth.forgot.pasteCode")}</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* 6-Digit OTP Field */}
            <div className="space-y-1.5">
              <label className="text-2xs font-semibold text-muted-foreground flex items-center justify-between">
                <span>{t("auth.forgot.otpInputLabel")}</span>
                <span className="text-brand-yellow tabular-nums text-2xs">{t("auth.forgot.otpValidDuration")}</span>
              </label>
              <input
                type="text"
                required
                maxLength={6}
                autoFocus
                inputMode="numeric"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                className="w-full bg-background border border-border rounded-pill px-4 py-2 text-center text-lg font-bold tabular-nums tracking-[0.3em] text-foreground focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition placeholder:tracking-normal"
              />
            </div>

            {/* New Password Field */}
            <div className="space-y-1.5">
              <label className="text-2xs font-semibold text-muted-foreground">
                {t("auth.forgot.newPasswordLabel")}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t("auth.forgot.newPasswordPlaceholder")}
                  className="w-full bg-background border border-border rounded-pill pl-4 pr-10 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Confirm New Password Field */}
            <div className="space-y-1.5">
              <label className="text-2xs font-semibold text-muted-foreground">
                {t("auth.forgot.confirmNewPasswordLabel")}
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t("auth.forgot.confirmNewPasswordPlaceholder")}
                  className="w-full bg-background border border-border rounded-pill pl-4 pr-10 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={
                isSubmitting ||
                otpCode.length !== 6 ||
                newPassword.length < 8 ||
                !confirmPassword
              }
              className="w-full py-2.5 px-4 bg-brand-yellow hover:bg-brand-yellow-hover text-brand-dark font-bold text-xs rounded-pill shadow-subtle transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>{t("auth.forgot.submittingReset")}</span>
              ) : (
                <>
                  <span>{t("auth.forgot.submitReset")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>

            {/* Secondary Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-border/60 text-2xs">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setErrorMessage(null);
                }}
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground cursor-pointer transition"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>{t("auth.forgot.backToEmail")}</span>
              </button>

              <button
                type="button"
                disabled={isResending}
                onClick={handleResendOtp}
                className="inline-flex items-center gap-1 text-brand-yellow hover:underline cursor-pointer disabled:opacity-50 transition"
              >
                <RefreshCw className={`w-3 h-3 ${isResending ? "animate-spin" : ""}`} />
                <span>{isResending ? t("auth.forgot.resendingBtn") : t("auth.forgot.resendBtn")}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
