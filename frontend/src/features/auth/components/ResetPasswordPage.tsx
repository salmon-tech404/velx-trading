import React, { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router";
import { useTranslation } from "react-i18next";
import { KeyRound, CheckCircle, ArrowRight, ShieldAlert } from "lucide-react";
import { resetPasswordApi } from "../services/authApi";
import { toast } from "sonner";

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error(t("auth.reset.tokenMissing"));
      return;
    }
    if (password.length < 8) {
      toast.error(t("auth.reset.passwordMinLength"));
      return;
    }
    if (password !== confirmPassword) {
      toast.error(t("auth.reset.passwordMismatch"));
      return;
    }

    try {
      setIsSubmitting(true);
      await resetPasswordApi(token, password);
      setSuccess(true);
      toast.success(t("auth.reset.resetSuccess"));
    } catch (err: any) {
      toast.error(err.message || t("auth.reset.resetFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center p-4 bg-background text-foreground overflow-y-auto">
        <div className="max-w-md w-full bg-card border border-border rounded-card-md p-6 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-financial-down mx-auto" />
          <h2 className="text-base font-bold text-foreground">{t("auth.reset.missingTokenTitle")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("auth.reset.missingTokenDesc")}
          </p>
          <Link
            to="/login"
            className="inline-block px-4 py-2 bg-brand-yellow text-brand-dark font-bold text-xs rounded-pill"
          >
            {t("auth.reset.backToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-background text-foreground overflow-y-auto">
      <div className="max-w-md w-full bg-card border border-border rounded-card-md p-6 sm:p-8 shadow-card backdrop-blur-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-brand-yellow/15 border border-brand-yellow/30 text-brand-yellow mb-3">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-foreground">{t("auth.reset.title")}</h1>
          <p className="text-xs text-muted-foreground mt-1">
            {t("auth.reset.subtitle")}
          </p>
        </div>

        {success ? (
          <div className="space-y-4 text-center">
            <div className="p-4 bg-financial-up/10 border border-financial-up/20 rounded-card-sm text-financial-up text-xs space-y-2">
              <CheckCircle className="w-6 h-6 mx-auto" />
              <p className="font-semibold">{t("auth.reset.successTitle")}</p>
              <p className="text-muted-foreground text-2xs">
                {t("auth.reset.successDesc")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="w-full py-2.5 px-4 bg-brand-yellow text-brand-dark font-bold text-xs rounded-pill shadow-subtle hover:bg-brand-yellow-hover transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{t("auth.reset.proceedToLogin")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-2xs font-semibold text-muted-foreground">
                {t("auth.reset.newPasswordLabel")}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("auth.reset.newPasswordPlaceholder")}
                className="w-full bg-background border border-border rounded-pill px-4 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-2xs font-semibold text-muted-foreground">
                {t("auth.reset.confirmPasswordLabel")}
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("auth.reset.confirmPasswordPlaceholder")}
                className="w-full bg-background border border-border rounded-pill px-4 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || password.length < 8 || !confirmPassword}
              className="w-full mt-2 py-2.5 px-4 bg-brand-yellow hover:bg-brand-yellow-hover text-brand-dark font-bold text-xs rounded-pill shadow-subtle transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>{t("auth.reset.submitting")}</span>
              ) : (
                <>
                  <span>{t("auth.reset.submit")}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
