import { useState, useEffect, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Lock,
  Mail,
  CheckCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  ArrowLeft,
  Moon,
  Sun,
  Languages,
} from "lucide-react";
import { useAuthStore } from "../stores/authStore";
import { ForgotPasswordModal } from "./ForgotPasswordModal";
import { toast } from "sonner";
import { useDarkMode } from "@/hooks/useDarkMode";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import i18n from "@/i18n";
import { safeSet } from "@/lib/storage";

/** Accept only same-site absolute paths so a crafted state can't drive an open redirect. */
function safeRedirectTarget(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value;
}

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isInitialized, initAuth, login, register, verifyOtp, resendOtp, isLoading, error, clearError } = useAuthStore();
  const { dark, toggle: toggleTheme } = useDarkMode();

  const redirectTo = safeRedirectTarget((location.state as { from?: unknown } | null)?.from);

  const [mode, setMode] = useState<"login" | "register" | "verify_otp">(() =>
    location.pathname === "/register" ? "register" : "login"
  );

  useEffect(() => {
    if (!isInitialized) {
      initAuth();
    }
  }, [isInitialized, initAuth]);

  useEffect(() => {
    if (isInitialized && user) {
      navigate(redirectTo, { replace: true });
    }
  }, [isInitialized, user, navigate, redirectTo]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);

  // OTP state
  const [otpCode, setOtpCode] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  // Password strength calculation
  const getPasswordStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return score;
  };
  const pwdScore = getPasswordStrength(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();

    if (mode === "verify_otp") {
      if (!otpCode.trim() || otpCode.trim().length !== 6) {
        toast.error(t("auth.login.enterCompleteOtp"));
        return;
      }
      const success = await verifyOtp(email, otpCode.trim());
      if (success) {
        toast.success(t("auth.login.activateSuccess"));
        navigate(redirectTo, { replace: true });
      } else {
        toast.error(error || t("auth.login.activateFailed"));
      }
      return;
    }

    if (!email.trim() || !password.trim()) {
      toast.error(t("auth.login.requiredFields"));
      return;
    }

    if (mode === "register") {
      if (password !== confirmPassword) {
        toast.error(t("auth.login.passwordMismatch"));
        return;
      }
      if (password.length < 8) {
        toast.error(t("auth.login.passwordMinLength"));
        return;
      }

      try {
        const res = await register(email, password);
        setDevOtp(res.dev_otp || null);
        setMode("verify_otp");
        toast.success(res.message || t("auth.login.registerSuccess"));
      } catch (err: any) {
        toast.error(err.message || t("auth.login.registerFailed"));
      }
    } else {
      const success = await login(email, password);
      if (success) {
        toast.success(t("auth.login.loginSuccess"));
        navigate(redirectTo, { replace: true });
      } else {
        toast.error(error || t("auth.login.loginFailed"));
      }
    }
  };

  const handleResendOtp = async () => {
    if (!email) return;
    setResending(true);
    try {
      const res = await resendOtp(email);
      if (res?.dev_otp) {
        setDevOtp(res.dev_otp);
      }
      toast.success(res.message || t("auth.login.resendSuccess"));
    } catch (err: any) {
      toast.error(err.message || t("auth.login.resendFailed"));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 bg-background text-foreground overflow-y-auto">
      {/* Top right theme & language switch */}
      <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="p-2 rounded-pill bg-card border border-border text-muted-foreground hover:text-foreground transition cursor-pointer shadow-subtle"
        >
          {dark ? <Sun className="w-3.5 h-3.5 text-brand-yellow" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
        <div className="relative flex items-center bg-card border border-border rounded-pill px-2 py-1 text-xs shadow-subtle">
          <Languages className="w-3.5 h-3.5 text-brand-yellow mr-1 shrink-0" />
          <select
            value={SUPPORTED_LANGUAGES.find((l) => i18n.language?.startsWith(l.code))?.code || "en"}
            onChange={(e) => {
              const code = e.target.value;
              i18n.changeLanguage(code);
              safeSet("qa-lang", code);
            }}
            className="bg-transparent text-xs text-muted-foreground hover:text-foreground outline-none cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} className="bg-card text-foreground text-xs">
                {lang.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="w-full max-w-md bg-card/95 border border-border rounded-card-md shadow-card p-6 sm:p-8 backdrop-blur-md animate-in fade-in zoom-in-95 duration-200">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full border border-brand-yellow/40 mb-3 shadow-glow-yellow overflow-hidden bg-brand-yellow/10">
            {mode === "verify_otp" ? (
              <KeyRound className="w-7 h-7 text-brand-yellow" />
            ) : (
              <img src="/logo.jpg" alt="Veltrix Trading" className="w-full h-full object-cover" />
            )}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {mode === "verify_otp"
              ? t("auth.login.titleOtp")
              : mode === "login"
              ? t("auth.login.title")
              : t("auth.login.titleRegister")}
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            {mode === "verify_otp"
              ? t("auth.login.subtitleOtp")
              : mode === "login"
              ? t("auth.login.subtitleLogin")
              : t("auth.login.subtitleRegister")}
          </p>
        </div>

        {/* Mode Switcher Tabs (Only shown when not in OTP mode) */}
        {mode !== "verify_otp" && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-background rounded-pill border border-border mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                clearError();
              }}
              className={`py-1.5 text-xs font-semibold rounded-pill transition cursor-pointer whitespace-nowrap ${
                mode === "login"
                  ? "bg-brand-yellow text-brand-dark shadow-subtle"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("auth.login.tabLogin")}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                clearError();
              }}
              className={`py-1.5 text-xs font-semibold rounded-pill transition cursor-pointer whitespace-nowrap ${
                mode === "register"
                  ? "bg-brand-yellow text-brand-dark shadow-subtle"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("auth.login.tabRegister")}
            </button>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-financial-down/10 border border-financial-down/20 rounded-card-sm text-financial-down text-xs">
              {error}
            </div>
          )}

          {/* OTP Verification Mode View */}
          {mode === "verify_otp" ? (
            <div className="space-y-4">
              {/* Target Email Banner */}
              <div className="p-3 bg-muted/50 border border-border rounded-card-sm flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-2xs tracking-wider text-muted-foreground font-semibold">
                    {t("auth.login.targetAccount")}
                  </span>
                  <div className="text-xs font-semibold text-foreground">{email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="text-2xs text-brand-yellow hover:underline cursor-pointer whitespace-nowrap"
                >
                  {t("auth.login.changeEmail")}
                </button>
              </div>

              {/* Dev/Internal OTP Notification Badge */}
              {devOtp && (
                <div className="p-3 bg-brand-yellow/10 border border-brand-yellow/30 rounded-card-sm text-center space-y-1">
                  <div className="text-2xs text-muted-foreground">
                    {t("auth.login.devOtpNotice")}
                  </div>
                  <div className="text-base font-bold text-brand-yellow tracking-[0.25em] tabular-nums">{devOtp}</div>
                </div>
              )}

              {/* 6-Digit OTP Input */}
              <div className="space-y-1.5">
                <label className="text-2xs font-semibold tracking-wider text-muted-foreground block text-center">
                  {t("auth.login.enterOtpLabel")}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="••••••"
                    className="w-full bg-background border border-border rounded-pill px-4 py-2.5 text-center text-xl font-bold tracking-[0.4em] text-foreground focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition placeholder:tracking-normal"
                  />
                </div>
                <p className="text-2xs text-muted-foreground text-center">
                  {t("auth.login.otpDurationNotice")}
                </p>
              </div>

              {/* Submit OTP Button */}
              <button
                type="submit"
                disabled={isLoading || otpCode.length !== 6}
                className="w-full py-2.5 px-4 bg-brand-yellow hover:bg-brand-yellow-hover text-brand-dark font-bold text-xs rounded-pill shadow-subtle transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isLoading ? (
                  <span>{t("auth.login.checking")}</span>
                ) : (
                  <>
                    <span>{t("auth.login.submitVerify")}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Resend OTP & Back Action */}
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending}
                  className="inline-flex items-center gap-1.5 text-xs text-brand-yellow hover:underline cursor-pointer font-semibold disabled:opacity-50 whitespace-nowrap"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`} />
                  <span>{t("auth.login.resendOtp")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    clearError();
                  }}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t("auth.login.backToLogin")}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Email */}
              <div className="space-y-1.5">
                <label className="text-2xs font-semibold tracking-wider text-muted-foreground">
                  {t("auth.login.emailLabel")}
                </label>
                <div className="relative flex items-center">
                  <Mail className="absolute left-3 w-4 h-4 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("auth.login.emailPlaceholder")}
                    className="w-full bg-background border border-border rounded-pill pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-2xs font-semibold tracking-wider text-muted-foreground">
                    {t("auth.login.passwordLabel")}
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(true)}
                      className="text-2xs text-brand-yellow hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {t("auth.login.forgotPassword")}
                    </button>
                  )}
                </div>
                <div className="relative flex items-center">
                  <Lock className="absolute left-3 w-4 h-4 text-muted-foreground" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("auth.login.passwordPlaceholder")}
                    className="w-full bg-background border border-border rounded-pill pl-9 pr-10 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password strength meter for registration */}
                {mode === "register" && password.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="flex gap-1 h-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`flex-1 rounded-full transition-colors ${
                            pwdScore >= step
                              ? pwdScore <= 2
                                ? "bg-financial-down"
                                : pwdScore === 3
                                ? "bg-brand-yellow"
                                : "bg-financial-up"
                              : "bg-border"
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-2xs text-muted-foreground flex justify-between">
                      <span className="whitespace-nowrap">{t("auth.login.strengthLabel")}</span>
                      <span className="font-semibold text-foreground whitespace-nowrap">
                        {pwdScore <= 1
                          ? t("auth.login.strengthWeak")
                          : pwdScore === 2
                          ? t("auth.login.strengthFair")
                          : pwdScore === 3
                          ? t("auth.login.strengthGood")
                          : t("auth.login.strengthStrong")}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm Password for Registration */}
              {mode === "register" && (
                <div className="space-y-1.5">
                  <label className="text-2xs font-semibold tracking-wider text-muted-foreground">
                    {t("auth.login.confirmPasswordLabel")}
                  </label>
                  <div className="relative flex items-center">
                    <CheckCircle className="absolute left-3 w-4 h-4 text-muted-foreground" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t("auth.login.confirmPasswordPlaceholder")}
                      className="w-full bg-background border border-border rounded-pill pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-yellow focus:ring-1 focus:ring-brand-yellow transition"
                    />
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 py-2.5 px-4 bg-brand-yellow hover:bg-brand-yellow-hover text-brand-dark font-bold text-xs rounded-pill shadow-subtle transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isLoading ? (
                  <span>{t("auth.login.processing")}</span>
                ) : (
                  <>
                    <span>{mode === "login" ? t("auth.login.submitLogin") : t("auth.login.submitRegister")}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </>
          )}
        </form>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-border text-center">
          <p className="text-2xs text-muted-foreground">
            Veltrix Quantitative Trading System
          </p>
        </div>
      </div>

      {showForgotModal && (
        <ForgotPasswordModal
          onClose={() => setShowForgotModal(false)}
          onSuccess={(resetEmail) => {
            setShowForgotModal(false);
            setEmail(resetEmail);
            setPassword("");
            setMode("login");
          }}
        />
      )}
    </div>
  );
}
