export const DISPLAY_ORDER = [
  "sharpe_ratio", "sortino_ratio", "calmar_ratio", "max_drawdown", "win_rate", "total_pnl"
];

export function abbreviateNum(val: number): string {
  if (val === null || val === undefined || isNaN(val)) return "0";
  if (Math.abs(val) >= 1e9) return (val / 1e9).toFixed(2) + "B";
  if (Math.abs(val) >= 1e6) return (val / 1e6).toFixed(2) + "M";
  if (Math.abs(val) >= 1e3) return (val / 1e3).toFixed(2) + "K";
  return val.toFixed(2);
}

export function formatMetricVal(key: string, val: number): string {
  if (key.includes("pct") || key.includes("rate") || key.includes("drawdown")) {
    return `${(val * (Math.abs(val) <= 1.0 ? 100 : 1)).toFixed(2)}%`;
  }
  return Number(val).toFixed(2);
}

export function getMetricLabel(key: string): string {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function metricSentiment(key: string, val: number): "positive" | "negative" | "neutral" {
  if (key.includes("drawdown") || key.includes("loss")) return val > 0 ? "negative" : "positive";
  if (val > 0) return "positive";
  if (val < 0) return "negative";
  return "neutral";
}
