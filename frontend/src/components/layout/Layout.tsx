import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  CandlestickChart,
  Flame,
  Crosshair,
  BookOpen,
  Moon,
  Sun,
  Languages,
  Menu,
  X,
  FlaskConical,
  SlidersHorizontal,
  ChevronsUpDown,
  Key,
  Shield,
  ShieldAlert,
  Radio,
  Power,
  Search,
  Sparkles,
  LogOut,
  CalendarDays,
  Bot,
  User,
  Palette,
  ChevronDown,
  MoreHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useDarkMode } from "@/hooks/useDarkMode";
import { safeGet, safeSet } from "@/lib/storage";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import i18n from "@/i18n";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { useGlobalBotTradingEngine } from "@/features/positions-tracker/hooks/useGlobalBotTradingEngine";
import { useAuthStore, MigrationBanner } from "@/features/auth";
import { toast } from "sonner";

interface NavItem {
  to: string;
  icon: typeof CandlestickChart;
  labelKey: string;
  fallback: string;
  /** Internal tooling: hidden from the nav unless the signed-in user is an admin. */
  adminOnly?: boolean;
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { to: "/", icon: Sparkles, labelKey: "nav.analysis", fallback: "Market search" },
  { to: "/calendar", icon: CalendarDays, labelKey: "nav.calendar", fallback: "Macro Calendar" },
  { to: "/tracker", icon: Crosshair, labelKey: "nav.positions", fallback: "Position" },
  { to: "/strategy-lab", icon: FlaskConical, labelKey: "nav.strategyLab", fallback: "Strategy Lab", adminOnly: true },
  { to: "/screener", icon: Flame, labelKey: "nav.watchlist", fallback: "Watchlist" },
  { to: "/square-studio", icon: Radio, labelKey: "nav.squareStudio", fallback: "Square Studio", adminOnly: true },
];

export function Layout() {
  // 24/7 Global Background Trading Engine (Scanner, Account Sync, Triple Barrier Defense)
  useGlobalBotTradingEngine();

  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { dark, toggle } = useDarkMode();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [traderName, setTraderName] = useState(() => safeGet("qa-trader-name") || "Alpha Trader");
  const [quickSearchInput, setQuickSearchInput] = useState("");

  const isItemActive = (to: string) => {
    if (to === "/") return pathname === "/" || pathname.startsWith("/analysis") || pathname.startsWith("/market-search");
    if (to === "/calendar") return pathname.startsWith("/calendar") || pathname.startsWith("/macro-calendar");
    return pathname.startsWith(to);
  };

  const {
    activeMode,
    setActiveMode,
    liveBalance,
    availableBalance,
    isSystemActive,
    toggleSystemActive,
  } = useBinanceFuturesStore();

  const isTestnet = activeMode === "testnet";

  const handleToggleSystem = () => {
    toggleSystemActive();
    if (isSystemActive) {
      toast.error(t("dashboard.toast.systemOffSuccess"));
    } else {
      toast.success(t("dashboard.toast.systemOnSuccess"));
    }
  };

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = quickSearchInput.trim();
    if (!query) return;
    // If user types a question or multi-word search, route to Market Search AI
    if (query.includes(" ") || query.length > 8) {
      navigate(`/?q=${encodeURIComponent(query)}`);
      setQuickSearchInput("");
      return;
    }
    const cleanSym = query.toUpperCase().replace("/", "");
    const formatted = cleanSym.endsWith("USDT") ? cleanSym : `${cleanSym}USDT`;
    navigate(`/screener?symbol=${formatted}`);
    setQuickSearchInput("");
  };

  const { user } = useAuthStore();

  const navItems = useMemo(
    () => PRIMARY_NAV_ITEMS.filter((item) => !item.adminOnly || user?.role === "admin"),
    [user?.role]
  );

  const [moreNavOpen, setMoreNavOpen] = useState(false);
  const moreNavRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreNavOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (moreNavRef.current && !moreNavRef.current.contains(e.target as Node)) {
        setMoreNavOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [moreNavOpen]);

  const primaryNavItems = useMemo(() => navItems.slice(0, 3), [navItems]);
  const secondaryNavItems = useMemo(() => navItems.slice(3), [navItems]);
  const isSecondaryActive = useMemo(
    () => secondaryNavItems.some((item) => isItemActive(item.to)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [secondaryNavItems, pathname]
  );

  // Sync trader name across tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "qa-trader-name") {
        setTraderName(e.newValue || "Alpha Trader");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <div className="h-screen h-[100dvh] max-h-screen w-full bg-background text-foreground flex flex-col font-sans antialiased select-none overflow-hidden">
      <MigrationBanner />
      {/* ========================================================================= */}
      {/* 1. ROBINHOOD SIGNATURE STICKY TOP NAVIGATION BAR (72px Desktop / 60px Mobile) */}
      {/* ========================================================================= */}
      {pathname.startsWith("/admin") ? (
        <header className="shrink-0 z-50 h-[72px] max-md:h-[60px] w-full border-b border-border/80 glass-header px-4 sm:px-6 lg:px-8 flex items-center justify-between transition-all bg-card/40 backdrop-blur-md">
          {/* Left Section: Admin Branding & Control Center */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <Link to="/" className="flex items-center gap-2.5 group" aria-label="Veltrix Trading">
              <div className="w-9 h-9 rounded-full overflow-hidden border border-brand-yellow/30 shadow-subtle group-hover:scale-105 transition-transform shrink-0 flex items-center justify-center bg-brand-yellow/10">
                <img src="/logo.jpg" alt="Veltrix Trading" className="w-full h-full object-cover rounded-full" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-extrabold tracking-tight text-foreground flex items-center gap-1">
                  VELTRIX <span className="text-brand-yellow">TRADING</span>
                </span>
                <span className="text-2xs text-muted-foreground -mt-0.5 font-normal tracking-wide">
                  Admin Control Center
                </span>
              </div>
            </Link>
            <span className="px-2.5 py-1 rounded-pill bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30 text-2xs font-extrabold shadow-subtle hidden sm:flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-brand-yellow" />
              Admin Portal
            </span>
          </div>

          {/* Center Section: System Status Indicator */}
          <div className="hidden lg:flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-card border border-border/80 text-2xs text-muted-foreground shadow-subtle">
            <span className="w-2 h-2 rounded-full bg-financial-up animate-pulse" />
            <span>{t("layout.adminFullAuthority")}</span>
          </div>

          {/* Right Section: Quick Return to Trading & Profile Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              data-testid="return-to-trading-btn"
              onClick={() => navigate("/")}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-brand-yellow/15 hover:bg-brand-yellow text-brand-yellow hover:text-brand-dark border border-brand-yellow/30 font-bold text-xs transition-all cursor-pointer shadow-subtle group"
              title={t("layout.backToTrading")}
            >
              <CandlestickChart className="w-3.5 h-3.5 text-brand-yellow group-hover:text-brand-dark transition-colors" />
              <span className="hidden sm:inline">{t("layout.back")}</span>
              <span>Trading</span>
            </button>

            <UserProfileCard
              traderName={traderName}
              activeMode={activeMode}
              onSwitchMode={setActiveMode}
              dark={dark}
              onToggleTheme={toggle}
            />
          </div>
        </header>
      ) : (
        <header className="shrink-0 z-50 h-[72px] max-md:h-[60px] w-full border-b border-border/80 glass-header px-4 sm:px-6 lg:px-8 flex items-center justify-between transition-all">
          {/* Left Section: Logo & Robinhood Pill Search */}
          <div className="flex items-center gap-4 sm:gap-6 shrink-0">
            <Link to="/" className="flex items-center gap-2.5 group" aria-label="Veltrix Trading">
              <div className="w-9 h-9 rounded-full overflow-hidden border border-brand-yellow/30 shadow-subtle group-hover:scale-105 transition-transform shrink-0 flex items-center justify-center bg-brand-yellow/10">
                <img src="/logo.jpg" alt="Veltrix Trading" className="w-full h-full object-cover rounded-full" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-extrabold tracking-tight text-foreground flex items-center gap-1">
                  VELTRIX <span className="text-brand-yellow">TRADING</span>
                </span>
                <span className="text-2xs text-muted-foreground -mt-0.5 font-normal tracking-wide">
                  Veltrix Trading
                </span>
              </div>
            </Link>

            {/* Robinhood-Style Pill Search Input */}
            <form
              onSubmit={handleQuickSearchSubmit}
              className="hidden 2xl:flex items-center relative w-56 2xl:w-64"
            >
              <Search className="w-3.5 h-3.5 absolute left-3 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder={t("actions.searchPlaceholder", "Search e.g. BTC, ETH...")}
                value={quickSearchInput}
                onChange={(e) => setQuickSearchInput(e.target.value)}
                className="w-full bg-card/80 border border-border hover:border-brand-yellow/50 focus:border-brand-yellow text-xs rounded-pill pl-8 pr-8 py-2 text-foreground placeholder:text-muted-foreground outline-none transition-all font-medium"
              />
              <button
                type="button"
                onClick={() => navigate("/")}
                title={t("nav.analysis", "Market Search (Gemini AI)")}
                className="absolute right-2.5 p-1 rounded-full text-muted-foreground hover:text-brand-yellow transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Center Section: Pill Navigation Tabs (Robinhood Signature Style) */}
          <nav
            aria-label={t("layout.mainNavigation")}
            className="hidden lg:flex items-center gap-1.5 lg:gap-2 p-1 bg-card/70 rounded-pill border border-border/70 shadow-subtle"
          >
            {/* Primary Navigation Tabs (Always shown on lg & xl) */}
            {primaryNavItems.map(({ to, icon: Icon, labelKey, fallback }) => {
              const isActive = isItemActive(to);

              return (
                <Link
                  key={to}
                  to={to}
                  className={cn(
                    "px-3.5 py-1.5 rounded-pill text-xs font-bold transition-colors duration-150 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0",
                    isActive
                      ? "bg-brand-yellow text-black shadow-subtle"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <Icon className={cn("w-3.5 h-3.5", isActive ? "text-black" : "text-muted-foreground")} />
                  <span>{t(labelKey, fallback)}</span>
                </Link>
              );
            })}

            {/* Secondary Navigation Tabs (inline only when wide enough for search + wallet too) */}
            {secondaryNavItems.map(({ to, icon: Icon, labelKey, fallback }) => {
              const isActive = isItemActive(to);

              return (
                <Link
                  key={to}
                  to={to}
                  className={cn(
                    "hidden min-[1800px]:flex px-3.5 py-1.5 rounded-pill text-xs font-bold transition-colors duration-150 items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0",
                    isActive
                      ? "bg-brand-yellow text-black shadow-subtle"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <Icon className={cn("w-3.5 h-3.5", isActive ? "text-black" : "text-muted-foreground")} />
                  <span>{t(labelKey, fallback)}</span>
                </Link>
              );
            })}

            {/* More Dropdown (below 1800px) */}
            {secondaryNavItems.length > 0 && (
              <div className="relative min-[1800px]:hidden" ref={moreNavRef}>
                <button
                  type="button"
                  onClick={() => setMoreNavOpen((prev) => !prev)}
                  className={cn(
                    "px-3 py-1.5 rounded-pill text-xs font-bold transition-colors duration-150 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0",
                    isSecondaryActive
                      ? "bg-brand-yellow text-black shadow-subtle"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                  aria-expanded={moreNavOpen}
                  aria-haspopup="true"
                  title={t("layout.more", "More")}
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                  <span>{t("layout.more", "More")}</span>
                  <ChevronDown className={cn("w-3 h-3 transition-transform", moreNavOpen && "rotate-180")} />
                </button>

                {moreNavOpen && (
                  <div className="absolute top-full mt-2 right-0 min-w-[190px] bg-card/95 backdrop-blur-md border border-border rounded-xl shadow-floating p-1.5 z-50 flex flex-col gap-1 animate-in fade-in zoom-in-95">
                    {secondaryNavItems.map(({ to, icon: Icon, labelKey, fallback }) => {
                      const isActive = isItemActive(to);
                      return (
                        <Link
                          key={to}
                          to={to}
                          onClick={() => setMoreNavOpen(false)}
                          className={cn(
                            "px-3 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap",
                            isActive
                              ? "bg-brand-yellow text-black"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                          )}
                        >
                          <Icon className={cn("w-3.5 h-3.5", isActive ? "text-black" : "text-muted-foreground")} />
                          <span>{t(labelKey, fallback)}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </nav>

          {/* Right Section: Balances, Environment Toggle, System Switch & Profile */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Quick Wallet Pill (Tabular Figures) */}
            <div className="hidden min-[1800px]:flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-card border border-border text-xs shadow-subtle">
              <span className="text-2xs tracking-wider text-muted-foreground font-sans font-medium">
                {isTestnet ? t("common.demoWallet", "DEMO") : t("common.liveWallet", "LIVE")}
              </span>
              <span className="font-bold text-financial-up tabular-nums">
                ${liveBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="w-1 h-1 rounded-full bg-border" />
              <span className="text-2xs text-muted-foreground font-sans">
                ${availableBalance.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
              </span>
            </div>

            {/* Testnet vs Live Mode Switcher (Pill) */}
            <div className="hidden sm:flex items-center p-0.5 bg-card rounded-pill border border-border shadow-inner">
              <button
                type="button"
                onClick={() => setActiveMode("testnet")}
                className={cn(
                  "px-2.5 py-1 rounded-pill text-2xs font-bold transition-all cursor-pointer",
                  isTestnet ? "bg-financial-up text-white shadow-subtle" : "text-muted-foreground hover:text-foreground"
                )}
              >
                Testnet
              </button>
              <button
                type="button"
                onClick={() => setActiveMode("mainnet")}
                className={cn(
                  "px-2.5 py-1 rounded-pill text-2xs font-bold transition-all cursor-pointer",
                  !isTestnet ? "bg-financial-down text-white shadow-subtle" : "text-muted-foreground hover:text-foreground"
                )}
              >
                Mainnet
              </button>
            </div>

            {/* System Killswitch Pill */}
            <button
              type="button"
              onClick={handleToggleSystem}
              title={isSystemActive ? t("dashboard.systemOn") : t("dashboard.systemOff")}
              aria-label={isSystemActive ? t("dashboard.systemOn") : t("dashboard.systemOff")}
              className={cn(
                "p-2 rounded-pill border transition-all cursor-pointer flex items-center justify-center shadow-subtle",
                isSystemActive
                  ? "bg-financial-up/15 border-financial-up/40 text-financial-up hover:bg-financial-up/25"
                  : "bg-financial-down/20 border-financial-down/50 text-financial-down animate-pulse"
              )}
            >
              <Power className="w-4 h-4" />
            </button>

            {/* User Profile Card Pill */}
            <UserProfileCard
              traderName={traderName}
              activeMode={activeMode}
              onSwitchMode={setActiveMode}
              dark={dark}
              onToggleTheme={toggle}
            />

            {/* Mobile Menu Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-pill bg-card border border-border text-muted-foreground hover:text-foreground transition cursor-pointer"
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </header>
      )}

      {/* ========================================================================= */}
      {/* 2. MOBILE SLIDE-OVER DRAWER (Settings, Docs, Quick Switch) */}
      {/* ========================================================================= */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 lg:hidden animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-0 right-0 h-full w-72 bg-background border-l border-border p-4 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full overflow-hidden border border-brand-yellow/30 shrink-0">
                    <img src="/logo.jpg" alt="Veltrix Trading" className="w-full h-full object-cover rounded-full" />
                  </div>
                  <span className="font-bold text-sm text-foreground">Veltrix Trading</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close mobile menu"
                  className="p-1.5 rounded-pill bg-card text-muted-foreground hover:text-foreground cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Mobile Navigation Links */}
              <div className="space-y-1">
                {navItems.map(({ to, icon: Icon, labelKey, fallback }) => {
                  const isActive = isItemActive(to);
                  return (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center gap-3 px-3.5 py-2.5 rounded-pill text-xs font-semibold transition-all min-h-[44px]",
                        isActive
                          ? "bg-brand-yellow text-black font-bold"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      )}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{t(labelKey, fallback)}</span>
                    </Link>
                  );
                })}
              </div>

              {/* Mobile Mode Switch */}
              <div className="pt-2 border-t border-border">
                <div className="text-2xs font-semibold text-muted-foreground px-2 mb-2">
                  Trading Mode
                </div>
                <div className="grid grid-cols-2 gap-2 bg-card p-1 rounded-pill border border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMode("testnet");
                      setMobileMenuOpen(false);
                    }}
                    className={cn(
                      "py-2 rounded-pill text-xs font-bold transition min-h-[40px] cursor-pointer",
                      isTestnet ? "bg-financial-up text-white" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Testnet
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMode("mainnet");
                      setMobileMenuOpen(false);
                    }}
                    className={cn(
                      "py-2 rounded-pill text-xs font-bold transition min-h-[40px] cursor-pointer",
                      !isTestnet ? "bg-financial-down text-white" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Live Mainnet
                  </button>
                </div>
              </div>

              {/* Settings and Docs Links */}
              <div className="pt-2 border-t border-border space-y-1">
                <Link
                  to="/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-pill text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 min-h-[44px]"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>{t("nav.settings")}</span>
                </Link>
                <Link
                  to="/docs"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-pill text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 min-h-[44px]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{t("nav.docs")}</span>
                </Link>
              </div>
            </div>

            {/* Mobile Footer */}
            <div className="pt-4 border-t border-border flex items-center justify-between text-2xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <img src="/logo.jpg" alt="Veltrix" className="w-4 h-4 rounded-full object-cover shrink-0 border border-brand-yellow/20" />
                <span>Veltrix Trading Pro</span>
              </div>
              <span className="bg-card px-2 py-0.5 rounded-pill border border-border">v0.1.14</span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. MAIN CONTENT VIEWPORT */}
      {/* ========================================================================= */}
      <main id="main" className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden relative pb-16 md:pb-0">
        <Outlet />
      </main>

      {/* ========================================================================= */}
      {/* 4. ROBINHOOD MOBILE BOTTOM DOCK (Clean, High Ergonomics on Mobile) */}
      {/* ========================================================================= */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 h-16 bg-background/95 backdrop-blur-md border-t border-border z-40 flex md:hidden items-center justify-around px-2"
      >
        {navItems.slice(0, 5).map(({ to, icon: Icon, labelKey, fallback }) => {
          const isActive = isItemActive(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-pill min-h-[44px] min-w-[44px] transition-all",
                isActive ? "text-brand-yellow font-bold scale-105" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-4 h-4" />
              <span className="text-2xs tracking-tight">{t(labelKey, fallback).split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/* ========================================================================= */
/* USER PROFILE PILL COMPONENT                                               */
/* ========================================================================= */
interface UserProfileCardProps {
  traderName: string;
  activeMode: "testnet" | "mainnet";
  onSwitchMode?: (mode: "testnet" | "mainnet") => void;
  dark: boolean;
  onToggleTheme: () => void;
}

function UserProfileCard({ traderName, activeMode, dark, onToggleTheme }: UserProfileCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menuStyle, setMenuStyle] = useState<{ right: number; top: number; width: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent | TouchEvent) => {
      if (triggerRef.current && !triggerRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement | null;
        if (!target?.closest("[data-profile-menu]")) setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("touchstart", onClick);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("touchstart", onClick);
    };
  }, [open]);

  const handleToggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const menuWidth = Math.min(280, window.innerWidth - 16);
      const rightPos = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, window.innerWidth - rect.right));
      setMenuStyle({
        right: rightPos,
        top: rect.bottom + 8,
        width: menuWidth,
      });
    }
    setOpen((prev) => !prev);
  };

  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const isTestnet = activeMode === "testnet";
  const isAdmin = user?.role === "admin";

  const displayTitle = user ? user.email.split("@")[0] : (traderName || t("layout.guest"));
  const initials = user
    ? user.email.slice(0, 2).toUpperCase()
    : (traderName || "G").slice(0, 2).toUpperCase();

  const currentLang = SUPPORTED_LANGUAGES.find((l) => i18n.language?.startsWith(l.code)) || SUPPORTED_LANGUAGES[0];

  const SETTINGS_SHORTCUTS = [
    { tab: "binance", icon: Key, labelKey: "settings.binanceTab" as const },
    { tab: "llm", icon: Bot, labelKey: "settings.llmTab" as const },
    { tab: "risk", icon: Shield, labelKey: "settings.riskTab" as const },
    { tab: "strategy", icon: SlidersHorizontal, labelKey: "settings.strategyTab" as const },
    { tab: "profile", icon: User, labelKey: "settings.profileTab" as const },
    { tab: "preferences", icon: Palette, labelKey: "settings.preferencesTab" as const },
  ];

  return (
    <div className="relative flex items-center gap-2">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-label="User profile and settings"
        className={cn(
          "flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-pill bg-card border border-border transition cursor-pointer shadow-subtle hover:border-brand-yellow/40",
          open && "border-brand-yellow/60 bg-muted"
        )}
      >
        <div className="relative">
          <div className={cn(
            "w-7 h-7 rounded-full border flex items-center justify-center font-extrabold text-xs shadow-subtle",
            isAdmin
              ? "bg-brand-yellow/20 border-brand-yellow text-brand-yellow"
              : user
              ? "bg-gradient-to-tr from-brand-yellow/20 to-brand-yellow/40 border-brand-yellow/40 text-brand-yellow"
              : "bg-muted border-border text-muted-foreground"
          )}>
            {initials}
          </div>
          <span
            className={cn(
              "absolute bottom-0 right-0 w-2 h-2 rounded-full ring-2 ring-card",
              isTestnet ? "bg-financial-up" : "bg-financial-down animate-pulse"
            )}
          />
        </div>
        <div className="hidden sm:flex items-center gap-1.5 max-w-[110px] truncate">
          <span className="text-xs font-semibold text-foreground truncate">
            {displayTitle}
          </span>
          {isAdmin && (
            <span className="px-1.5 py-0.2 bg-brand-yellow/20 text-brand-yellow text-2xs font-bold rounded">
              Admin
            </span>
          )}
        </div>
        <ChevronsUpDown className="w-3 h-3 text-muted-foreground hidden sm:inline" />
      </button>

      {/* Floating Profile Menu */}
      {open && menuStyle && (
        <div
          data-profile-menu
          style={{
            position: "fixed",
            right: menuStyle.right,
            top: menuStyle.top,
            width: menuStyle.width,
            zIndex: 9999,
          }}
          className="rounded-card-md border border-border bg-card/95 text-foreground shadow-floating p-3 text-xs space-y-2.5 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md max-h-[88vh] overflow-y-auto"
        >
          {/* Trader Details Header */}
          <div className="flex items-center gap-2.5 pb-2 border-b border-border">
            <div className={cn(
              "w-9 h-9 rounded-full border flex items-center justify-center font-bold text-xs",
              isAdmin
                ? "bg-brand-yellow/25 border-brand-yellow text-brand-yellow shadow-glow-yellow"
                : user
                ? "bg-brand-yellow/20 border-brand-yellow/30 text-brand-yellow"
                : "bg-muted border-border text-muted-foreground"
            )}>
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xs text-foreground truncate">
                  {user ? user.email : t("layout.guestAccount")}
                </span>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setOpen(false)}
                    title={t("layout.switchToAdmin")}
                    className="px-1.5 py-0.2 bg-brand-yellow/20 hover:bg-brand-yellow/35 text-brand-yellow text-2xs font-bold rounded cursor-pointer transition select-none"
                  >
                    Admin
                  </Link>
                )}
              </div>
              <div className="text-2xs text-muted-foreground flex items-center gap-1 mt-0.5">
                <span className={cn("w-1.5 h-1.5 rounded-full", isTestnet ? "bg-financial-up" : "bg-financial-down")} />
                Binance Futures · {isTestnet ? "Testnet" : "Live"}
              </div>
            </div>
          </div>

          {/* Quick Access Links */}
          <div className="space-y-1">
            {/* Settings Tabs Hyperlinks */}
            {SETTINGS_SHORTCUTS.map((item) => {
              const Icon = item.icon;
              const isCurrent = pathname === "/settings" && searchParams.get("tab") === item.tab;
              return (
                <Link
                  key={item.tab}
                  to={`/settings?tab=${item.tab}`}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2 px-2.5 py-1.5 rounded-pill transition text-xs select-none",
                    isCurrent
                      ? "bg-brand-yellow text-brand-dark font-bold shadow-subtle"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className={cn("w-3.5 h-3.5 shrink-0", isCurrent ? "text-brand-dark" : "text-brand-yellow")} />
                  <span className="truncate">{t(item.labelKey)}</span>
                </Link>
              );
            })}

            {/* Documentation Hyperlink */}
            <Link
              to="/docs"
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-2 px-2.5 py-1.5 rounded-pill transition text-xs select-none",
                pathname.startsWith("/docs")
                  ? "bg-brand-yellow text-brand-dark font-bold shadow-subtle"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              <BookOpen className="w-3.5 h-3.5 text-financial-up shrink-0" />
              <span>{t("nav.docs")}</span>
            </Link>
          </div>

          {/* Theme and Language Preferences */}
          <div className="pt-1.5 border-t border-border/70 space-y-1">
            {/* Theme Switcher - Smooth Sliding Switch between Sun & Moon */}
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-pill text-xs select-none text-muted-foreground hover:text-foreground hover:bg-muted transition">
              <div className="flex items-center gap-2">
                <Sun className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                <span>{t("layout.theme")}</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={dark}
                aria-label={dark ? t("layout.dark") : t("layout.light")}
                onClick={onToggleTheme}
                className="relative inline-flex items-center w-12 h-6 p-0.5 rounded-full bg-muted border border-border/80 transition-colors duration-200 cursor-pointer select-none focus:outline-hidden shrink-0 shadow-inner"
              >
                {/* Stationary icons in background */}
                <span className="absolute left-1.5 flex items-center justify-center pointer-events-none">
                  <Sun className={cn("w-3 h-3 transition-opacity duration-200", !dark ? "text-amber-500 opacity-100" : "text-muted-foreground/40 opacity-30")} />
                </span>
                <span className="absolute right-1.5 flex items-center justify-center pointer-events-none">
                  <Moon className={cn("w-3 h-3 transition-opacity duration-200", dark ? "text-brand-yellow opacity-100" : "text-muted-foreground/40 opacity-30")} />
                </span>

                {/* Sliding Thumb pill */}
                <span
                  className={cn(
                    "pointer-events-none relative z-10 flex items-center justify-center w-5 h-5 rounded-full bg-brand-yellow text-brand-dark shadow-subtle transition-transform duration-200 ease-in-out",
                    dark ? "translate-x-6" : "translate-x-0"
                  )}
                >
                  {dark ? (
                    <Moon className="w-3 h-3 text-brand-dark" />
                  ) : (
                    <Sun className="w-3 h-3 text-brand-dark" />
                  )}
                </span>
              </button>
            </div>

            {/* Language Selector */}
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-pill text-xs select-none text-muted-foreground hover:text-foreground hover:bg-muted transition">
              <div className="flex items-center gap-2">
                <Languages className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                <span>{t("layout.language")}</span>
              </div>
              <div className="relative flex items-center">
                <select
                  value={currentLang.code}
                  onChange={(e) => {
                    const code = e.target.value;
                    i18n.changeLanguage(code);
                    safeSet("qa-lang", code);
                  }}
                  className="bg-transparent border-0 text-muted-foreground hover:text-foreground text-xs font-normal rounded-pill pl-1 pr-4 py-0.5 outline-none cursor-pointer transition appearance-none text-right"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-card text-foreground text-xs">
                      {lang.label}
                    </option>
                  ))}
                </select>
                <ChevronsUpDown className="w-3 h-3 text-muted-foreground absolute right-0 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Logout button for authenticated user */}
          <div className="pt-1.5 border-t border-border">
            <button
              type="button"
              onClick={async () => {
                await logout();
                setOpen(false);
                toast.success(t("layout.logoutSuccess"));
                navigate("/login");
              }}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-pill text-financial-down hover:bg-financial-down/10 transition text-xs font-semibold cursor-pointer w-full text-left"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{t("layout.logout")}</span>
            </button>
          </div>

          {/* Footer */}
          <div className="pt-2 border-t border-border flex items-center justify-between text-2xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <img src="/logo.jpg" alt="Veltrix" className="w-3.5 h-3.5 rounded-full object-cover shrink-0 border border-brand-yellow/20" />
              <span>Veltrix Trading</span>
            </div>
            <span>v0.1.14</span>
          </div>
        </div>
      )}
    </div>
  );
}
