import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Fact, ReportBullet, ReportSection, Scenario, VerdictDetail } from "../../types/analysisReport.types";
import { factLabel, formatFactValue, isMetricKey, isRegimeKey, numberOf, type FactIndex } from "./factUtils";

export function HelpTip({ text }: { text: string }) {
  return (
    <span title={text} aria-label={text} className="inline-flex cursor-help text-muted-foreground hover:text-foreground">
      <HelpCircle className="w-3 h-3" />
    </span>
  );
}

export function Block({ testId, title, help, children }: { testId: string; title: string; help?: string; children: ReactNode }) {
  return (
    <section data-testid={testId} className="rounded-xl border border-border/60 bg-muted/20 p-3.5 space-y-2">
      <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
        {title}
        {help && <HelpTip text={help} />}
      </h4>
      {children}
    </section>
  );
}

const verdictTone: Record<string, string> = {
  BULLISH: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
  BEARISH: "bg-rose-500/10 text-rose-500 border-rose-500/30",
  NEUTRAL: "bg-amber-500/10 text-amber-500 border-amber-500/30",
};

export function TldrBlock({ tldr, verdict }: { tldr: string; verdict?: VerdictDetail }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Block testId="report-tldr" title={t("analysisReport.blocks.tldr")}>
      <p className="text-sm leading-relaxed text-foreground">{tldr}</p>
      {verdict && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={cn("px-2.5 py-0.5 rounded-full border font-semibold", verdictTone[verdict.verdict])}>
              {t(`analysisReport.verdict.${verdict.verdict}`)}
            </span>
            <button type="button" onClick={() => setOpen((v) => !v)} className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline">
              {t("analysisReport.confidence", { value: verdict.confidence })}
            </button>
            <HelpTip text={t("analysisReport.confidenceHelp")} />
          </div>
          {open && (
            <table data-testid="verdict-components" className="w-full text-xs tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-left font-medium">{t("analysisReport.component.name")}</th>
                  <th className="text-right font-medium">{t("analysisReport.component.value")}</th>
                  <th className="text-right font-medium">{t("analysisReport.component.weight")}</th>
                </tr>
              </thead>
              <tbody>
                {verdict.components.map((c) => (
                  <tr key={c.name}>
                    <td>{t(`analysisReport.component.${c.name}`)}</td>
                    <td className={cn("text-right", c.value > 0 ? "text-emerald-500" : c.value < 0 ? "text-rose-500" : "")}>{c.value}</td>
                    <td className="text-right">{c.weight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Block>
  );
}

const TF_ROWS = ["regime", "rsi", "macd_hist", "adx", "er"] as const;
const TIMEFRAMES = ["15m", "1h", "4h", "1d"] as const;

export function TimeframeTable({ index }: { index: FactIndex }) {
  const { t } = useTranslation();
  const present = TIMEFRAMES.filter((tf) => index.has(`tf.${tf}.regime`));
  if (present.length === 0) return null;
  return (
    <Block testId="report-timeframes" title={t("analysisReport.blocks.timeframes")} help={t("analysisReport.help.timeframes")}>
      <table className="w-full text-xs tabular-nums">
        <thead className="text-muted-foreground">
          <tr>
            <th />
            {present.map((tf) => <th key={tf} className="text-right font-medium">{tf}</th>)}
          </tr>
        </thead>
        <tbody>
          {TF_ROWS.map((row) => (
            <tr key={row}>
              <td className="text-muted-foreground">{t(`analysisReport.metric.${row}`)}</td>
              {present.map((tf) => {
                const value = index.get(`tf.${tf}.${row}`)?.value;
                const text = row === "regime" && typeof value === "string" && isRegimeKey(value) ? t(`analysisReport.regime.${value}`) : value ?? "—";
                return <td key={tf} className="text-right">{String(text)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Block>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="flex justify-between gap-3 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("tabular-nums text-foreground", tone === "up" && "text-emerald-500", tone === "down" && "text-rose-500")}>{value}</span>
    </div>
  );
}

function factRow(index: FactIndex, key: string, label: string) {
  const fact = index.get(key);
  if (!fact) return null;
  return <Row key={key} label={label} value={formatFactValue(fact.value, fact.unit)} />;
}

export function LevelsBlock({ index }: { index: FactIndex }) {
  const { t } = useTranslation();
  const rows = [
    ...[1, 2].map((n) => ({ key: `level.resistance.${n}`, label: t("analysisReport.metric.resistance", { n }), tone: "down" as const })),
    ...[1, 2].map((n) => ({ key: `level.support.${n}`, label: t("analysisReport.metric.support", { n }), tone: "up" as const })),
    { key: "liq.above.1", label: t("analysisReport.metric.liq_above"), tone: undefined },
    { key: "liq.below.1", label: t("analysisReport.metric.liq_below"), tone: undefined },
  ].filter((r) => index.has(r.key));
  if (rows.length === 0) return null;
  return (
    <Block testId="report-levels" title={t("analysisReport.blocks.levels")} help={t("analysisReport.help.levels")}>
      {rows.map((r) => {
        const dist = numberOf(index, `${r.key}.distance_pct`);
        return <Row key={r.key} label={r.label} value={`${index.get(r.key)?.value}${dist !== null ? ` (${dist}%)` : ""}`} tone={r.tone} />;
      })}
    </Block>
  );
}

export function DerivativesBlock({ index }: { index: FactIndex }) {
  const { t } = useTranslation();
  const keys = ["deriv.funding_now_pct", "deriv.funding_avg7d_pct", "deriv.oi_now_usd", "deriv.oi_change_24h_pct",
    "deriv.oi_change_7d_pct", "deriv.top_trader_long_ratio", "deriv.global_long_ratio", "deriv.basis_pct"];
  const rows = keys.map((k) => {
    const metric = k.split(".")[1];
    return isMetricKey(metric) ? factRow(index, k, t(`analysisReport.metric.${metric}`)) : null;
  }).filter(Boolean);
  if (rows.length === 0) return null;
  return (
    <Block testId="report-derivatives" title={t("analysisReport.blocks.derivatives")} help={t("analysisReport.help.derivatives")}>
      {rows}
    </Block>
  );
}

export function AnalogBlock({ index }: { index: FactIndex }) {
  const { t } = useTranslation();
  const n = numberOf(index, "analog.1d.n");
  if (n === null) return null;
  const horizons = ["1d", "3d", "7d"].filter((h) => index.has(`analog.1d.h${h}.pct_positive`));
  return (
    <Block testId="report-analogs" title={t("analysisReport.blocks.analogs")} help={t("analysisReport.help.analogs")}>
      {horizons.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("analysisReport.analogInsufficient", { n })}</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">{t("analysisReport.analogSamples", { n })}</p>
          {horizons.map((h) => (
            <Row
              key={h}
              label={t("analysisReport.analogHorizon", { h })}
              value={t("analysisReport.analogStat", {
                pos: numberOf(index, `analog.1d.h${h}.pct_positive`),
                median: numberOf(index, `analog.1d.h${h}.median_pct`),
              })}
            />
          ))}
        </>
      )}
    </Block>
  );
}

function FactChips({ ids, facts }: { ids: string[]; facts: Map<string, Fact> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const cited = ids.map((id) => facts.get(id)).filter((f): f is Fact => Boolean(f));
  if (cited.length === 0) return null;
  return (
    <span className="relative inline-block ml-1">
      <button type="button" data-testid="fact-chip" onClick={() => setOpen((v) => !v)}
        className="px-1 rounded text-2xs border border-border/60 text-muted-foreground hover:text-foreground"
        title={t("analysisReport.showFacts")}>
        {cited.length}
      </button>
      {open && (
        <span className="absolute z-20 left-0 mt-1 w-64 rounded-lg border border-border bg-card p-2 shadow-lg text-2xs space-y-1 block">
          {cited.map((f) => (
            <span key={f.id} className="block">
              <span className="text-foreground">{factLabel(f, t)}: {formatFactValue(f.value, f.unit)}</span>
              <span className="block text-muted-foreground">{f.source}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

function BulletList({ bullets, facts }: { bullets: ReportBullet[]; facts: Map<string, Fact> }) {
  return (
    <ul className="space-y-1.5 text-sm leading-relaxed list-disc pl-4">
      {bullets.map((b, i) => (
        <li key={i}>
          {b.text}
          <FactChips ids={b.fact_ids} facts={facts} />
        </li>
      ))}
    </ul>
  );
}

export function SectionsBlock({ sections, extra, facts }: {
  sections: ReportSection[];
  extra: Array<{ title: string; bullets: ReportBullet[] }>;
  facts: Map<string, Fact>;
}) {
  const { t } = useTranslation();
  const all = [...sections, ...extra.filter((e) => e.bullets.length > 0)];
  return (
    <Block testId="report-sections" title={t("analysisReport.blocks.analysis")}>
      <div className="space-y-3">
        {all.map((s, i) => (
          <div key={i} className="space-y-1">
            <h5 className="text-xs font-semibold text-foreground">{s.title}</h5>
            <BulletList bullets={s.bullets} facts={facts} />
          </div>
        ))}
      </div>
    </Block>
  );
}

function ScenarioCard({ sc }: { sc: Scenario }) {
  const { t } = useTranslation();
  const bull = sc.direction === "bull";
  return (
    <div className={cn("rounded-lg border p-3 space-y-1", bull ? "border-emerald-500/30 bg-emerald-500/5" : "border-rose-500/30 bg-rose-500/5")}>
      <div className={cn("text-xs font-semibold", bull ? "text-emerald-500" : "text-rose-500")}>{t(`analysisReport.scenario.${sc.direction}`)}</div>
      <Row label={t("analysisReport.scenario.trigger")} value={t(`analysisReport.scenario.${sc.trigger.type}`, { tf: sc.trigger.timeframe, level: sc.trigger.level })} />
      <Row label={t("analysisReport.scenario.entry")} value={`${sc.entry_zone[0]} - ${sc.entry_zone[1]}`} />
      <Row label={t("analysisReport.scenario.stop")} value={String(sc.stop_loss)} tone="down" />
      {(["tp1", "tp2", "tp3"] as const).map((tp) => (
        <div key={tp} className="flex justify-between gap-3 text-xs">
          <span className="text-muted-foreground">{tp.toUpperCase()}</span>
          <span className="tabular-nums text-amber-500">{sc[tp]}{sc.risk_reward[tp] !== undefined ? ` (R:R ${sc.risk_reward[tp]})` : ""}</span>
        </div>
      ))}
      <Row label={t("analysisReport.scenario.invalidation")} value={t(`analysisReport.scenario.${sc.invalidation.type}`, { tf: sc.invalidation.timeframe, level: sc.invalidation.level })} />
    </div>
  );
}

export function ScenariosBlock({ scenarios }: { scenarios?: { bull: Scenario | null; bear: Scenario | null } }) {
  const { t } = useTranslation();
  const list = [scenarios?.bull, scenarios?.bear].filter((s): s is Scenario => Boolean(s));
  if (list.length === 0) return null;
  return (
    <Block testId="report-scenarios" title={t("analysisReport.blocks.scenarios")} help={t("analysisReport.help.scenarios")}>
      <div className="grid sm:grid-cols-2 gap-2.5">
        {list.map((sc) => <ScenarioCard key={sc.direction} sc={sc} />)}
      </div>
    </Block>
  );
}

export function EventsBlock({ index }: { index: FactIndex }) {
  const { t, i18n } = useTranslation();
  const events = [...index.entries()].filter(([k]) => k.startsWith("event.")).map(([, f]) => f);
  if (events.length === 0) return null;
  return (
    <Block testId="report-events" title={t("analysisReport.blocks.events")}>
      {events.map((e) => (
        <Row key={e.id} label={e.label || String(e.value)}
          value={e.scheduled_at ? new Date(e.scheduled_at).toLocaleString(i18n.language.startsWith("vi") ? "vi-VN" : "en-US") : "—"} />
      ))}
    </Block>
  );
}

export function SourcesBlock({ facts, generatedAt }: { facts: Fact[]; generatedAt?: string }) {
  const { t, i18n } = useTranslation();
  const sources = [...new Set(facts.map((f) => f.source))];
  return (
    <footer data-testid="report-sources" className="text-2xs text-muted-foreground space-y-0.5">
      <div>{t("analysisReport.sourcesLabel")}: {sources.join(" · ")}</div>
      {generatedAt && <div>{t("analysisReport.generatedAt", { time: new Date(generatedAt).toLocaleString(i18n.language.startsWith("vi") ? "vi-VN" : "en-US") })}</div>}
    </footer>
  );
}
