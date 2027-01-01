import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router";
import { useTranslation } from "react-i18next";
import { CheckCircle2, XCircle, Loader2, ArrowRight } from "lucide-react";
import { verifyEmailApi } from "../services/authApi";

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let isMounted = true;
    async function verify() {
      if (!token) {
        setLoading(false);
        setMessage(t("auth.verifyEmail.tokenMissing"));
        return;
      }
      try {
        const res = await verifyEmailApi(token);
        if (isMounted) {
          setSuccess(true);
          setMessage(res.message || t("auth.verifyEmail.defaultSuccess"));
        }
      } catch (err: any) {
        if (isMounted) {
          setSuccess(false);
          setMessage(err.message || t("auth.verifyEmail.defaultFailed"));
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    verify();
    return () => {
      isMounted = false;
    };
  }, [token, t]);

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-background text-foreground overflow-y-auto">
      <div className="max-w-md w-full bg-card border border-border rounded-card-md p-6 sm:p-8 text-center shadow-card backdrop-blur-md">
        {loading ? (
          <div className="space-y-4">
            <Loader2 className="w-10 h-10 text-brand-yellow animate-spin mx-auto" />
            <h2 className="text-base font-bold text-foreground">{t("auth.verifyEmail.verifyingTitle")}</h2>
            <p className="text-xs text-muted-foreground">{t("auth.verifyEmail.verifyingSubtitle")}</p>
          </div>
        ) : success ? (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-full bg-financial-up/15 border border-financial-up/30 text-financial-up flex items-center justify-center mx-auto shadow-glow-green">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-foreground">{t("auth.verifyEmail.successTitle")}</h2>
            <p className="text-xs text-muted-foreground">{message}</p>
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="w-full py-2.5 px-4 bg-brand-yellow text-brand-dark font-bold text-xs rounded-pill shadow-subtle hover:bg-brand-yellow-hover transition flex items-center justify-center gap-1.5 cursor-pointer mt-4 whitespace-nowrap"
            >
              <span>{t("auth.verifyEmail.loginNow")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-full bg-financial-down/15 border border-financial-down/30 text-financial-down flex items-center justify-center mx-auto shadow-glow-red">
              <XCircle className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-foreground">{t("auth.verifyEmail.failedTitle")}</h2>
            <p className="text-xs text-muted-foreground">{message}</p>
            <Link
              to="/login"
              className="inline-block mt-4 px-4 py-2 bg-muted hover:bg-muted/80 text-foreground font-semibold text-xs rounded-pill transition whitespace-nowrap"
            >
              {t("auth.verifyEmail.backToLogin")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
