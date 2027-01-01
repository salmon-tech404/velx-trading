import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMarketRegimeStore } from "@/lib/marketRegimeStore";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { RefreshCw } from "lucide-react";

export function QuantSpeedometerGauge() {
  const { t } = useTranslation();
  const { regimeState, isEvaluating, evaluateRegime } = useMarketRegimeStore();
  const isSystemActive = useBinanceFuturesStore((s) => s.isSystemActive);

  useEffect(() => {
    if (!isSystemActive) return;
    evaluateRegime();
    const timer = setInterval(evaluateRegime, 15000);
    return () => clearInterval(timer);
  }, [isSystemActive, evaluateRegime]);

  const score = Math.min(100, Math.max(0, regimeState.score || 50));

  // Needle angle: 0 score = -90deg (pointing left), 100 score = +90deg (pointing right)
  const needleAngle = (score / 100) * 180 - 90;

  // Color mapping based on score using Binance design tokens
  const getZoneInfo = (s: number) => {
    if (s >= 75) {
      return {
        name: "Super Bullish",
        key: "superBullish",
        color: "#0ECB81", // Binance Up Green
        badgeBg: "bg-trading-up/15 text-trading-up border-trading-up/30",
        needleColor: "#0ECB81",
      };
    } else if (s >= 50) {
      return {
        name: "Bullish Trend",
        key: "bullishTrend",
        color: "#0ECB81", // Binance Up Green
        badgeBg: "bg-trading-up/15 text-trading-up border-trading-up/30",
        needleColor: "#0ECB81",
      };
    } else if (s >= 26) {
      return {
        name: "Choppy / Neutral",
        key: "choppyNeutral",
        color: "#F0B90B", // Binance Gold/Yellow
        badgeBg: "bg-brand-yellow/15 text-brand-yellow border-brand-yellow/30",
        needleColor: "#F0B90B",
      };
    } else {
      return {
        name: "Extreme Fear",
        key: "extremeFear",
        color: "#F6465D", // Binance Down Red
        badgeBg: "bg-trading-down/15 text-trading-down border-trading-down/30",
        needleColor: "#F6465D",
      };
    }
  };

  const zone = getZoneInfo(score);

  return (
    <div className="bg-card/90 backdrop-blur rounded-xl p-2.5 border border-border/80 shadow-xs flex flex-col justify-between h-full min-h-0 select-none overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between pb-1.5 border-b border-border/60 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-brand-yellow flex items-center justify-center text-black font-bold text-2xs shadow-xs">
            ₿
          </div>
          <h3 className="text-xs font-bold text-foreground tracking-tight flex items-center gap-1.5">
            <span>{t("dashboard.speedometer.title", "Quant Fear & Greed")}</span>
            {isEvaluating && <RefreshCw className="w-2.5 h-2.5 animate-spin text-muted-foreground" />}
          </h3>
        </div>
      </div>

      {/* Speedometer Arc SVG Graphic */}
      <div className="relative flex flex-col items-center justify-center my-auto pt-1 w-full">
        <div className="relative w-full max-w-[180px] aspect-[200/115] overflow-hidden flex items-end justify-center mx-auto">
          <svg viewBox="0 0 200 115" className="w-full h-full">
            <defs>
              <linearGradient id="quantArcGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#F6465D" />
                <stop offset="50%" stopColor="#F0B90B" />
                <stop offset="100%" stopColor="#0ECB81" />
              </linearGradient>
            </defs>

            {/* Semicircular Track (R = 80, Center = (100, 100)) */}
            <path
              d="M 20 100 A 80 80 0 0 1 180 100"
              fill="none"
              stroke="url(#quantArcGradient)"
              strokeWidth="16"
              strokeLinecap="round"
            />

            {/* Needle Pivot / Hub */}
            <circle cx="100" cy="100" r="9" fill="#181A20" stroke="#2B313A" strokeWidth="2" />
            <circle cx="100" cy="100" r="4" fill="#F0B90B" />
          </svg>

          {/* Needle Arrow with smooth rotation */}
          <div
            className="absolute left-1/2 bottom-[13%] origin-bottom transition-transform duration-700 ease-out z-10 pointer-events-none"
            style={{
              transform: `translateX(-50%) rotate(${needleAngle}deg)`,
              width: "3px",
              height: "58%",
            }}
          >
            <div
              className="w-full h-full rounded-t-full shadow-md"
              style={{ backgroundColor: zone.needleColor }}
            />
          </div>

          {/* Score Badge floating on left */}
          <div
            className={`absolute left-0.5 bottom-0.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center font-bold tabular-nums text-xs shadow-md border-2 border-background z-20 ${
              zone.color === "#F0B90B" ? "text-slate-950" : "text-white"
            }`}
            style={{ backgroundColor: zone.color }}
            title={t("dashboard.speedometer.pulseTitle", { score, defaultValue: `Market Momentum Score: ${score}/100` })}
          >
            {score}
          </div>
        </div>

        {/* Current State Name */}
        <div className="text-center mt-0.5">
          <div className="text-xs font-bold text-foreground leading-tight">
            {t(`dashboard.speedometer.${zone.key}`, zone.name)}
          </div>
          <div className="text-2xs text-muted-foreground tabular-nums leading-tight">
            {t("dashboard.speedometer.adaptiveTp", "Adaptive TP Multiplier:")} <b className="text-primary font-semibold">{regimeState.tpMultiplier}x</b> {regimeState.tpMultiplier >= 2.5 ? t("dashboard.speedometer.rideTrend", "(Ride Big Waves)") : t("dashboard.speedometer.safeScalp", "(Quick Scalp Target)")}
          </div>
        </div>
      </div>

      {/* Sub-Metrics Breakdown Strip with Informative Tooltips */}
      <div className="pt-1.5 border-t border-border/60 grid grid-cols-3 gap-1 text-center tabular-nums text-2xs shrink-0">
        <div
          className="p-1 rounded bg-muted/40 border border-border/50 cursor-help"
          title="Kaufman ER: Efficiency Ratio (0.0: Random Noise -> 1.0: Pure Trend)"
        >
          <div className="text-muted-foreground font-sans text-2xs">Kaufman ER</div>
          <div className="font-bold text-foreground">{regimeState.kaufmanEr}</div>
        </div>

        <div
          className="p-1 rounded bg-muted/40 border border-border/50 cursor-help"
          title={t("dashboard.speedometer.marketBreadth", "Top 50 Breadth")}
        >
          <div className="text-muted-foreground font-sans text-2xs">{t("dashboard.speedometer.marketBreadth", "Top 50 Breadth")}</div>
          <div className="font-bold text-foreground">{regimeState.marketBreadthPct}%</div>
        </div>

        <div
          className="p-1 rounded bg-muted/40 border border-border/50 cursor-help"
          title={t("dashboard.speedometer.takerBuyRatio", "Taker Buy Ratio")}
        >
          <div className="text-muted-foreground font-sans text-2xs">{t("dashboard.speedometer.takerBuyRatio", "Taker Buy Ratio")}</div>
          <div className="font-bold text-foreground">{regimeState.takerBuyPct}%</div>
        </div>
      </div>
    </div>
  );
}
