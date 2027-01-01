/**
 * Structured Market Search report returned by POST /api/analysis/query (backend market_analysis package).
 */

export type FactValue = number | string | boolean;

export interface Fact {
  id: string;
  key: string;
  label: string;
  value: FactValue;
  unit: string | null;
  source: string;
  as_of: string;
  scheduled_at?: string | null;
  impact_level?: string | null;
}

export interface FactSheet {
  symbol: string | null;
  generated_at: string;
  facts: Fact[];
  missing: string[];
  timings_ms?: Record<string, number>;
}

export interface ReportBullet {
  text: string;
  fact_ids: string[];
}

export interface ReportSection {
  title: string;
  bullets: ReportBullet[];
}

export interface AnalysisReport {
  tldr: string;
  sections: ReportSection[];
  bull_case: ReportBullet[];
  bear_case: ReportBullet[];
  watch_next: ReportBullet[];
  risk_notes: ReportBullet[];
}

export type Verdict = "BULLISH" | "BEARISH" | "NEUTRAL";

export interface VerdictComponent {
  name: "trend" | "momentum" | "derivatives" | "positioning" | "analog";
  value: number;
  weight: number;
  reason_fact_ids: string[];
}

export interface VerdictDetail {
  verdict: Verdict;
  score: number;
  confidence: number;
  components: VerdictComponent[];
  event_risk: { fact_id: string; name: string; scheduled_at: string | null } | null;
}

export interface ScenarioCondition {
  type: "close_above" | "close_below";
  timeframe: string;
  level: number;
}

export interface Scenario {
  direction: "bull" | "bear";
  trigger: ScenarioCondition;
  entry_zone: [number, number];
  stop_loss: number;
  tp1: number;
  tp2: number;
  tp3: number;
  risk_reward: Record<string, number>;
  invalidation: ScenarioCondition;
  fact_ids: string[];
}

export interface RemovedBullet {
  text: string;
  unverified_numbers: string[];
}

export interface ReportQuality {
  status: "ok" | "low";
  facts_count: number;
  bullet_count: number;
  removed_bullets: RemovedBullet[];
  unverified_numbers: string[];
  llm_engine: string;
  latency_ms: { fact_sheet: number; llm: number; total: number };
}

export interface StructuredAnalysis {
  status?: "ok" | "needs_symbol";
  message_key?: string;
  report?: AnalysisReport;
  fact_sheet?: { market?: FactSheet; token?: FactSheet };
  verdict_detail?: VerdictDetail;
  scenarios?: { bull: Scenario | null; bear: Scenario | null };
  quality?: ReportQuality;
}
