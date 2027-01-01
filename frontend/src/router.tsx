import { Suspense, lazy, useEffect, type ComponentType, type ReactNode } from "react";
import { createBrowserRouter, Navigate, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Layout } from "@/components/layout/Layout";
import { useAuthStore } from "@/features/auth";
import { toast } from "sonner";

import { FEATURE_FLAGS } from "@/config/featureFlags";

const LiveChart = lazy(() => import("@/features/live-chart").then((m) => ({ default: m.LiveChart })));
const MacroCalendarPage = lazy(() => import("@/features/macro-calendar").then((m) => ({ default: m.MacroCalendarPage })));
const Analysis = lazy(() => import("@/features/strategy-lab").then((m) => ({ default: m.Analysis })));
const Screener = lazy(() => import("@/features/radar-screener").then((m) => ({ default: m.Screener })));
const Tracker = lazy(() => import("@/features/positions-tracker").then((m) => ({ default: m.Tracker })));
const StrategyLab = lazy(() => import("@/features/strategy-lab").then((m) => ({ default: m.StrategyLab })));
const Settings = lazy(() => import("@/features/settings").then((m) => ({ default: m.Settings })));
const Docs = lazy(() => import("@/features/docs").then((m) => ({ default: m.Docs })));
const SquareStudio = lazy(() => import("@/features/square-studio").then((m) => ({ default: m.SquareStudioPage })));
const LoginPage = lazy(() => import("@/features/auth").then((m) => ({ default: m.LoginPage })));
const ResetPasswordPage = lazy(() => import("@/features/auth").then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import("@/features/auth").then((m) => ({ default: m.VerifyEmailPage })));
const AdminDashboard = lazy(() => import("@/features/admin").then((m) => ({ default: m.AdminDashboard })));

function PageLoader() {
  const { t } = useTranslation();
  return (
    <div className="flex h-[60vh] items-center justify-center text-muted-foreground font-sans text-sm">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
        {t("common.loadingSystem")}
      </div>
    </div>
  );
}

function wrap(Component: ComponentType) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  );
}

function AuthGuard({ children }: { children: ReactNode }) {
  const { user, isInitialized, initAuth } = useAuthStore();
  const location = useLocation();

  useEffect(() => {
    if (!isInitialized) {
      initAuth();
    }
  }, [isInitialized, initAuth]);

  if (!isInitialized) {
    return <PageLoader />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <>{children}</>;
}

function AdminGuard({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user, isInitialized } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (isInitialized) {
      if (!user) {
        navigate("/login", { replace: true });
      } else if (user.role !== "admin") {
        toast.error(t("router.adminAccessDenied"));
        navigate("/", { replace: true });
      }
    }
  }, [user, isInitialized, navigate, t]);

  if (!isInitialized) {
    return <PageLoader />;
  }

  if (!user || user.role !== "admin") {
    return null;
  }

  return <>{children}</>;
}

function ChartRedirect() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  useEffect(() => {
    toast.info(t("router.chartMovedToCalendar"));
    navigate("/calendar", { replace: true });
  }, [navigate, t]);

  return <PageLoader />;
}

export const router = createBrowserRouter([
  // Public standalone auth routes
  { path: "/login", element: wrap(LoginPage) },
  { path: "/register", element: wrap(LoginPage) },
  { path: "/reset-password", element: wrap(ResetPasswordPage) },
  { path: "/verify-email", element: wrap(VerifyEmailPage) },

  // Protected trading dashboard (requires authentication)
  {
    element: (
      <AuthGuard>
        <Layout />
      </AuthGuard>
    ),
    children: [
      // Home page is Market Search
      { path: "/", element: wrap(Analysis) },
      { path: "/analysis", element: wrap(Analysis) },
      { path: "/market-search", element: wrap(Analysis) },

      // Macro Calendar
      { path: "/calendar", element: wrap(MacroCalendarPage) },
      { path: "/macro-calendar", element: wrap(MacroCalendarPage) },

      // Legacy Chart redirect to Macro Calendar
      {
        path: "/chart",
        element: FEATURE_FLAGS.LEGACY_CHART_ENABLED ? wrap(LiveChart) : <ChartRedirect />,
      },

      // Trading features
      { path: "/screener", element: wrap(Screener) },
      { path: "/tracker", element: wrap(Tracker) },
      { path: "/settings", element: wrap(Settings) },

      // Internal admin-only tooling
      { path: "/strategy-lab", element: <AdminGuard>{wrap(StrategyLab)}</AdminGuard> },
      { path: "/square-studio", element: <AdminGuard>{wrap(SquareStudio)}</AdminGuard> },
      { path: "/admin", element: <AdminGuard>{wrap(AdminDashboard)}</AdminGuard> },

      // Documentation
      { path: "/docs", element: wrap(Docs) },

      // Fallbacks
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
