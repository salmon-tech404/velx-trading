import type { TFunction } from "i18next";
import type en from "@/i18n/locales/en.json";
import type { Fact, FactSheet, FactValue } from "../../types/analysisReport.types";

export type FactIndex = Map<string, Fact>;

/** Index facts by key (optionally only keys under `prefix`, with the prefix stripped). */
export function indexByKey(sheet: FactSheet | undefined, prefix = ""): FactIndex {
  const out: FactIndex = new Map();
  for (const fact of sheet?.facts ?? []) {
    if (prefix && !fact.key.startsWith(prefix)) continue;
    out.set(prefix ? fact.key.slice(prefix.length) : fact.key, fact);
  }
  return out;
}

export function indexById(sheets: Array<FactSheet | undefined>): Map<string, Fact> {
  const out = new Map<string, Fact>();
  for (const sheet of sheets) {
    for (const fact of sheet?.facts ?? []) out.set(fact.id, fact);
  }
  return out;
}

export function numberOf(index: FactIndex, key: string): number | null {
  const value = index.get(key)?.value;
  return typeof value === "number" ? value : null;
}

/** Display a fact value with its unit; USD amounts are compacted (12.3B). */
export function formatFactValue(value: FactValue, unit: string | null): string {
  if (typeof value !== "number") return String(value);
  if (unit === "USD") {
    const abs = Math.abs(value);
    if (abs >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
    return `$${value.toLocaleString("en-US")}`;
  }
  return unit === "%" ? `${value}%` : String(value);
}

export type MetricKey = keyof (typeof en)["analysisReport"]["metric"];
export type RegimeKey = keyof (typeof en)["analysisReport"]["regime"];

const METRIC_KEYS = new Set<string>([
  "close", "rsi", "macd_hist", "ema20", "ema50", "bb_width_pct", "atr", "adx", "er", "regime",
  "funding_now_pct", "funding_avg7d_pct", "basis_pct", "oi_now_usd", "oi_change_24h_pct", "oi_change_7d_pct",
  "top_trader_long_ratio", "global_long_ratio", "change_24h_pct", "bull_count", "bear_count",
  "prev_day_high", "prev_day_low", "week_high", "week_low", "gainers_pct", "fear_greed", "btc_dominance_pct",
  "total_mcap_change_24h_pct", "surge_count", "dump_count", "volume_24h_usd",
]);

export function isMetricKey(key: string | undefined): key is MetricKey {
  return key !== undefined && METRIC_KEYS.has(key);
}

export function isRegimeKey(key: string): key is RegimeKey {
  return key === "trending_up" || key === "trending_down" || key === "ranging";
}

/** Translated label for a fact key such as "tf.4h.rsi", "level.support.1", "deriv.funding_now_pct". */
export function factLabel(fact: Fact, t: TFunction): string {
  const parts = fact.key.replace(/^(btc|eth)\./, "").split(".");
  const asset = fact.key.match(/^(btc|eth)\./)?.[1]?.toUpperCase();
  const prefix = asset ? `${asset} ` : "";
  const tfMetric = parts[2];
  if (parts[0] === "tf" && isMetricKey(tfMetric)) {
    return `${prefix}${t(`analysisReport.metric.${tfMetric}`)} ${parts[1]}`;
  }
  if (parts[0] === "level" && (parts[1] === "support" || parts[1] === "resistance")) {
    const base = t(`analysisReport.metric.${parts[1]}`, { n: parts[2] });
    return parts[3] === "distance_pct" ? t("analysisReport.metric.distanceTo", { level: base }) : base;
  }
  if (parts[0] === "liq" && (parts[1] === "above" || parts[1] === "below")) {
    const base = parts[1] === "above" ? t("analysisReport.metric.liq_above") : t("analysisReport.metric.liq_below");
    return parts[3] === "distance_pct" ? t("analysisReport.metric.distanceTo", { level: base }) : base;
  }
  if (parts[0] === "analog") return `${t("analysisReport.blocks.analogs")} (${parts.slice(1).join(" ")})`;
  if (parts[0] === "event") return t("analysisReport.blocks.events");
  const metric = parts[parts.length - 1];
  if (isMetricKey(metric)) return `${prefix}${t(`analysisReport.metric.${metric}`)}`;
  return fact.label;
}
