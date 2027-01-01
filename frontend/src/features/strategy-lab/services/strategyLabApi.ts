import { api } from "@/lib/api";

export interface AnalysisRunItem {
  run_id: string;
  status: "QUEUED" | "PROCESSING" | "SUCCESS" | "FAILED";
  started_at: string;
  completed_at?: string;
  strategy_id: string;
  strategy_version: string;
  model_name: string;
  provider: string;
  trade_count: number;
  trade_ids: string[];
  report_file_name?: string;
  report_file_path?: string;
  error?: string;
  executive_summary?: string;
}

export interface AnalysisResponse {
  status: "success" | "error";
  run_id: string;
  report_file_name: string;
  report_file_path: string;
  trades_count: number;
  statistics: {
    sample_size: number;
    win_count: number;
    loss_count: number;
    win_rate_pct: number;
    avg_pnl_usd: number;
    avg_roi_pct: number;
    profit_factor?: number;
    max_drawdown_usd?: number;
    rule_violation_rate_pct?: number;
  };
  summary: string;
  loss_breakdown_count: number;
  parameter_recommendations: Array<{
    param_name: string;
    current_value: string;
    recommended_value: string;
    pct_change: string;
    rationale: string;
    expected_impact: string;
    potential_risks: string;
    priority: "HIGH" | "MEDIUM" | "LOW";
  }>;
  detected_patterns: Array<{
    pattern_name: string;
    affected_trades_count: number;
    affected_symbols: string[];
    description: string;
    quantitative_correlation: string;
  }>;
  confidence_score: number;
}

export interface TraderOption {
  userId: string;
  email: string;
  role: "user" | "admin";
  tradeCount: number;
}

export const strategyLabApi = {
  /** Trades of a single account; omitting userId analyses the caller's own history. */
  async getTrades(limit = 100, userId?: string): Promise<{ status: string; total: number; userId: string; trades: any[] }> {
    const scope = userId ? `&user_id=${encodeURIComponent(userId)}` : "";
    return api.get(`/api/strategy-lab/trades?limit=${limit}${scope}`);
  },

  async getTraders(): Promise<{ status: string; traders: TraderOption[] }> {
    return api.get("/api/strategy-lab/traders");
  },

  async syncTrades(trades: any[]) {
    return api.post("/api/strategy-lab/sync-trades", { trades });
  },

  async clearTrades(userId?: string, tradeId?: string): Promise<{ status: string; deleted_count: number }> {
    const params = new URLSearchParams();
    if (userId) params.append("user_id", userId);
    if (tradeId) params.append("trade_id", tradeId);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return api.delete(`/api/strategy-lab/trades${qs}`);
  },

  async triggerAnalysis(payload: {
    trades?: any[];
    outcome?: "ALL" | "WIN" | "LOSS";
    symbol?: string;
    strategy_id?: string;
    model_name?: string;
    provider?: string;
    language?: string;
    user_id?: string;
  }): Promise<AnalysisResponse> {
    return api.post("/api/strategy-lab/analyze", payload);
  },

  async getRuns(limit = 50): Promise<{ status: string; runs: AnalysisRunItem[] }> {
    return api.get(`/api/strategy-lab/runs?limit=${limit}`);
  },

  async getRunDetail(runId: string): Promise<{ status: string; run: AnalysisRunItem }> {
    return api.get(`/api/strategy-lab/runs/${encodeURIComponent(runId)}`);
  },

  async getReportContent(filename: string): Promise<{ status: string; filename: string; content: string }> {
    return api.get(`/api/strategy-lab/reports/${encodeURIComponent(filename)}`);
  },

  async getStrategies(): Promise<{ status: string; strategies: any[] }> {
    return api.get("/api/strategy-lab/strategies");
  },
};
