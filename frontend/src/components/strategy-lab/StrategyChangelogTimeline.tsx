import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  GitCommit,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  Clock,
  BookOpen,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export interface ChangelogItem {
  version_tag: string;
  timestamp: string;
  trigger_summary: string;
  root_cause_analysis: string;
  academic_reference: string;
  parameter_changes: Record<string, { old: any; new: any; reason: string }>;
  trade_off: string;
  evaluation_plan: string;
  status: string;
}

const DEFAULT_CHANGELOG_SAMPLES: ChangelogItem[] = [
  {
    version_tag: "Strategy v1.2 → v1.3",
    timestamp: "2026-08-24 20:00:00",
    trigger_summary: "5-Trade cycle: 3/5 losses on TUTUSDT, XRPUSDT. Largest loss: TUTUSDT (-58.4%).",
    root_cause_analysis: "Market exhibited severe whip-sawing against strong trend phase (Kaufman ER = 0.442). Price adhered to Bollinger bands instead of reverting.",
    academic_reference: "Kaufman ER (Trading Systems & Methods Ch.17) & De Prado Triple Barrier (AFML Ch.3)",
    parameter_changes: {
      minSetupScore: { old: 65, new: 78, reason: "Elevate candlestick quality threshold + indicator convergence" },
      kaufmanER_Filter: { old: 0.45, new: 0.35, reason: "Only trigger mean reversion when ER confirms sideways chop" },
      hardStopLossRoi: { old: "-50%", new: "-15%", reason: "Enforce strict emergency stop loss against drawdowns" },
    },
    trade_off: "Order frequency reduced by ~35%, eliminating bottom-fishing traps during strong trend regimes.",
    evaluation_plan: "Re-evaluate after next 15 trades. Criteria: Win Rate >= 50%, Max Loss <= -15%.",
    status: "ACTIVE_PROBATION",
  },
  {
    version_tag: "Strategy v1.1 → v1.2",
    timestamp: "2026-08-23 18:30:00",
    trigger_summary: "Initiated 5m Scalping model across 15 Binance Futures pairs.",
    root_cause_analysis: "Optimized KAMA quantitative computation latency and liquidity sweep wick detection.",
    academic_reference: "Developing High-Frequency Trading Systems (Sebastien Donadio Ch.8)",
    parameter_changes: {
      timeframe: { old: "15m", new: "5m", reason: "Capture short-term swings and accelerate capital rotation" },
      minVolumeSpike: { old: "1.2x", new: "1.8x", reason: "Confirm institutional order absorption" },
    },
    trade_off: "Increased signal count with strict requirement on fast execution.",
    evaluation_plan: "Monitor initial 20 scalping trades.",
    status: "VERIFIED",
  },
];

export function StrategyChangelogTimeline() {
  const { t } = useTranslation();
  const [changelogs, setChangelogs] = useState<ChangelogItem[]>(DEFAULT_CHANGELOG_SAMPLES);
  const [loading, setLoading] = useState(false);

  const fetchChangelogs = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/optimization/changelog?limit=10");
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          setChangelogs(data);
        }
      }
    } catch {
      // Keep defaults
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChangelogs();
    const interval = setInterval(fetchChangelogs, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-card/80 backdrop-blur-md rounded-xl border border-border/70 p-4 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-border/60">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-500 border border-amber-500/20">
            <GitCommit className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              {t("dashboard.strategyEvolutionChangelog")}
              <span className="text-2xs font-sans px-1.5 py-0.2 rounded bg-primary/10 text-primary border border-primary/20">
                {t("strategyLab.changelog.badge")}
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("strategyLab.changelog.subtitle")}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchChangelogs}
          disabled={loading}
          className="p-1.5 rounded-lg border border-border/70 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition cursor-pointer"
          title={t("strategyLab.changelog.refreshTitle")}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-primary" : ""}`} />
        </button>
      </div>

      {/* Timeline Stream */}
      <div className="space-y-3.5 overflow-y-auto max-h-[420px] pr-1">
        {changelogs.map((item, idx) => {
          const isLatest = idx === 0;
          return (
            <div
              key={idx}
              className={`p-3.5 rounded-xl border transition-all ${
                isLatest
                  ? "bg-primary/5 border-primary/40 shadow-xs"
                  : "bg-background/60 border-border/60 hover:bg-muted/40"
              }`}
            >
              {/* Version Header Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-sans font-bold text-foreground flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    {item.version_tag}
                  </span>
                  {isLatest && (
                    <span className="text-2xs font-bold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      {t("strategyLab.changelog.currentLive")}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-2xs tabular-nums text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {item.timestamp}
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500 font-sans font-semibold border border-amber-500/20">
                    {item.status}
                  </span>
                </div>
              </div>

              {/* Body Details */}
              <div className="mt-2.5 space-y-2 text-xs">
                {/* 1. Trigger */}
                <div className="flex items-start gap-1.5 text-xs">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-rose-500">{t("strategyLab.changelog.trigger")} </span>
                    <span className="text-foreground">{item.trigger_summary}</span>
                  </div>
                </div>

                {/* 2. Academic Root Cause */}
                <div className="p-2.5 rounded-lg bg-muted/40 border border-border/40 text-xs leading-relaxed">
                  <div className="font-semibold text-primary mb-0.5 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    {t("strategyLab.changelog.rootCause")}
                  </div>
                  <p className="text-foreground">{item.root_cause_analysis}</p>
                  <p className="text-2xs text-muted-foreground mt-1">
                    {t("strategyLab.changelog.evidence")} <em>{item.academic_reference}</em>
                  </p>
                </div>

                {/* 3. Parameter Changes Table */}
                {item.parameter_changes && Object.keys(item.parameter_changes).length > 0 && (
                  <div>
                    <span className="font-semibold text-muted-foreground text-xs tracking-wider block mb-1">
                      {t("strategyLab.changelog.paramUpgrades")}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {Object.entries(item.parameter_changes).map(([paramKey, diff]) => (
                        <div
                          key={paramKey}
                          className="p-2 rounded-lg bg-background/80 border border-border/60 tabular-nums text-xs"
                        >
                          <div className="text-muted-foreground font-sans font-medium text-2xs">
                            {paramKey}
                          </div>
                          <div className="flex items-center gap-1.5 my-0.5">
                            <span className="text-rose-500 line-through">{String(diff.old)}</span>
                            <ArrowRight className="w-2.5 h-2.5 text-muted-foreground" />
                            <span className="text-emerald-500 font-bold">{String(diff.new)}</span>
                          </div>
                          <div className="text-2xs text-muted-foreground font-sans truncate" title={diff.reason}>
                            {diff.reason}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. Trade-off & Validation Plan */}
                <div className="pt-2 border-t border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{t("strategyLab.changelog.tradeOff")} <b className="text-foreground">{item.trade_off}</b></span>
                  </span>
                  <span>{t("strategyLab.changelog.plan")} <b className="text-foreground">{item.evaluation_plan}</b></span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
