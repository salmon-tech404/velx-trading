import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Bot, ExternalLink, Info, AlertTriangle, ShieldCheck, Zap, Power } from "lucide-react";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { botLogger } from "@/lib/botLogger";
import { toast } from "sonner";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

interface DashboardHeaderProps {
  onToggleMode?: (mode: "testnet" | "mainnet") => void;
}

export function DashboardHeader({ onToggleMode }: DashboardHeaderProps) {
  const { t } = useTranslation();
  const {
    activeMode,
    setActiveMode,
    liveBalance,
    availableBalance,
    autoTradingEnabled,
    setAutoTradingConfig,
    isSystemActive,
    toggleSystemActive,
  } = useBinanceFuturesStore();

  const handleModeChange = (mode: "testnet" | "mainnet") => {
    setActiveMode(mode);
    onToggleMode?.(mode);
    toast.info(t("dashboard.toast.switchedMode", { mode: mode === "testnet" ? t("dashboard.testnetMode") : t("dashboard.liveTrading") }));
  };

  const handleToggleAutoBot = () => {
    const nextState = !autoTradingEnabled;
    setAutoTradingConfig({ enabled: nextState });
    if (nextState) {
      botLogger.info("SYSTEM", "Bot Auto-Trading AI Scanner ON");
      toast.success(t("dashboard.toast.autoBotOn"));
    } else {
      botLogger.info("SYSTEM", "Bot Auto-Trading OFF");
      toast.info(t("dashboard.toast.autoBotOff"));
    }
  };

  const handleToggleSystem = () => {
    toggleSystemActive();
    if (isSystemActive) {
      toast.error(t("dashboard.toast.systemOffSuccess"));
    } else {
      toast.success(t("dashboard.toast.systemOnSuccess"));
    }
  };

  const isTestnet = activeMode === "testnet";

  // Real balance formatting from Binance API
  const displayBalance = liveBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const displayAvailable = availableBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-2.5 shrink-0">
      {/* Top Header Card (Robinhood Hero Banner) */}
      <Card variant="md" className="px-4 sm:px-6 py-3.5 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Portfolio Hero Balance & Quick Bot Indicator */}
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-pill bg-brand-yellow/15 text-brand-yellow border border-brand-yellow/30 flex items-center justify-center shrink-0 shadow-subtle">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xs font-bold text-muted-foreground">
                {isTestnet ? t("common.demoWallet", "Demo Wallet") : t("common.liveWallet", "Live Portfolio")}
              </span>
              <span className={`w-2 h-2 rounded-full ${isTestnet ? "bg-financial-up" : "bg-financial-down animate-pulse"}`} />
            </div>
            <div className="flex items-baseline gap-3 mt-0.5 flex-wrap">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black tabular-nums tracking-tight text-foreground font-sans">
                ${displayBalance}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                Available: <b className="text-foreground">${displayAvailable}</b>
              </span>
            </div>
          </div>
        </div>

        {/* Right: Master Toggles */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Master API Killswitch Pill */}
          <button
            type="button"
            onClick={handleToggleSystem}
            aria-label={isSystemActive ? t("dashboard.systemOn") : t("dashboard.systemOff")}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-pill text-xs font-bold transition-all cursor-pointer border shadow-subtle min-h-[38px] ${
              isSystemActive
                ? "bg-financial-up/15 border-financial-up/40 text-financial-up hover:bg-financial-up/25"
                : "bg-financial-down/20 border-financial-down/50 text-financial-down animate-pulse"
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{isSystemActive ? t("dashboard.systemOn") : t("dashboard.systemOff")}</span>
          </button>

          {/* Bot Auto-Trading Switch Pill */}
          <Button
            type="button"
            variant={autoTradingEnabled ? "primary" : "secondary"}
            size="md"
            onClick={handleToggleAutoBot}
            title={t("dashboard.botToggleTooltip")}
            aria-label={t("dashboard.botToggleTooltip")}
          >
            <Power className={`w-3.5 h-3.5 shrink-0 ${autoTradingEnabled ? "animate-pulse" : ""}`} />
            <span className="whitespace-nowrap">{t("dashboard.botTrading")}: {autoTradingEnabled ? "ON" : "OFF"}</span>
          </Button>

          {/* Mode Switcher Pills (Testnet vs Live) */}
          <div className="grid grid-cols-2 w-64 p-0.5 bg-background rounded-pill border border-border shadow-inner">
            <button
              type="button"
              onClick={() => handleModeChange("testnet")}
              title={t("order.testnetTooltip")}
              aria-label={t("order.testnetTooltip")}
              className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-bold transition-all cursor-pointer select-none whitespace-nowrap min-h-[34px] ${
                isTestnet
                  ? "bg-financial-up text-white shadow-subtle"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>{t("dashboard.testnetMode")}</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange("mainnet")}
              title={t("order.mainnetTooltip")}
              aria-label={t("order.mainnetTooltip")}
              className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-bold transition-all cursor-pointer select-none whitespace-nowrap min-h-[34px] ${
                !isTestnet
                  ? "bg-financial-down text-white shadow-subtle"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t("dashboard.liveTrading")}</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Environment Status Pill Banner */}
      <div
        className={`flex items-center justify-between px-4 py-1.5 rounded-pill text-xs font-medium border transition-colors ${
          isTestnet
            ? "bg-financial-up/10 border-financial-up/25 text-financial-up"
            : "bg-financial-down/10 border-financial-down/25 text-financial-down"
        }`}
      >
        <div className="flex items-center gap-2">
          {isTestnet ? (
            <Info className="w-3.5 h-3.5 text-financial-up shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 text-financial-down shrink-0" />
          )}
          <span className="text-xs font-medium">
            {isTestnet
              ? t("dashboard.testnetBanner")
              : t("dashboard.liveBanner")}
          </span>
        </div>
        <Link
          to="/settings"
          className="inline-flex items-center gap-1 text-xs font-bold underline underline-offset-2 hover:opacity-80 transition cursor-pointer shrink-0"
        >
          {t("dashboard.apiKeys")}
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
