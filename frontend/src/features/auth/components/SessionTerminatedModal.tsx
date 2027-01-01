import { useTranslation } from "react-i18next";
import { ShieldAlert, LogIn, Laptop2 } from "lucide-react";
import { useAuthStore } from "../stores/authStore";

export function SessionTerminatedModal() {
  const { t } = useTranslation();
  const { isSessionTerminatedByAnotherDevice, dismissSessionTermination } = useAuthStore();

  if (!isSessionTerminatedByAnotherDevice) {
    return null;
  }

  const handleReLogin = () => {
    dismissSessionTermination();
    window.location.href = "/login";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-2xl border border-destructive/30 bg-card p-6 shadow-2xl space-y-6 text-card-foreground">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center shrink-0 border border-destructive/20">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              {t("auth.sessionTerminated.title", "Phiên đăng nhập đã kết thúc")}
            </h3>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
              <Laptop2 className="h-3.5 w-3.5" />
              {t("auth.sessionTerminated.subtitle", "Chính sách đăng nhập 1 thiết bị duy nhất")}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-muted/50 p-4 border border-border text-sm leading-relaxed text-muted-foreground">
          <p>
            {t(
              "auth.sessionTerminated.description",
              "Tài khoản của bạn vừa đăng nhập thành công trên một thiết bị khác. Để đảm bảo an toàn tài sản và giao dịch, hệ thống đã tự động kết thúc phiên làm việc trên thiết bị này."
            )}
          </p>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleReLogin}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition shadow"
          >
            <LogIn className="h-4 w-4" />
            {t("auth.sessionTerminated.reLogin", "Đăng nhập lại trên thiết bị này")}
          </button>
        </div>
      </div>
    </div>
  );
}
