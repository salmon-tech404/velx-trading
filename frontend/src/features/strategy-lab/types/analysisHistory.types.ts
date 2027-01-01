import type { StructuredAnalysis } from "./analysisReport.types";

export interface MultiVectorDataIntegrity {
  overall: "HEALTHY" | "DEGRADED";
  binance_spot?: "HEALTHY" | "DEGRADED";
  binance_futures?: "HEALTHY" | "DEGRADED";
  social_sentiment?: "HEALTHY" | "DEGRADED";
  onchain_macro?: "HEALTHY" | "STATIC_FALLBACK" | "DEGRADED";
}

export interface AnalysisResponseData extends StructuredAnalysis {
  query: string;
  target_symbol?: string | null;
  mode: string;
  verdict: "BULLISH" | "BEARISH" | "NEUTRAL" | string;
  confidence_score: number;
  market_regime: string;
  market_intel: {
    overview: {
      status: string;
      total_pairs: number;
      gainers_pct: number;
      market_sentiment: string;
      fear_and_greed?: { score: number | null; label: string | null };
      top_gainers: Array<{ symbol: string; price: number; change_24h: number; volume_usd: number }>;
      top_losers: Array<{ symbol: string; price: number; change_24h: number; volume_usd: number }>;
      top_volume: Array<{ symbol: string; price: number; change_24h: number; volume_usd: number }>;
    };
    futures?: {
      symbol: string;
      funding_rate_pct: number | null;
      open_interest: number | null;
      top_traders: { long_ratio: number | null; short_ratio: number | null };
      squeeze_risk: string;
    } | null;
  };
  technical_metrics?: {
    symbol: string;
    interval: string;
    current_price: number;
    price_change_pct: number;
    rsi: number;
    trend_structure: string;
    ema: { ema20: number; ema50: number; ema200: number };
    bollinger: { upper: number; middle: number; lower: number; bandwidth_pct: number };
    macd: { histogram: number; signal: string };
    key_levels: { support: number; resistance: number; atr: number };
    volume_spike_ratio: number;
  } | null;
  social_sentiment?: {
    symbol: string;
    source: string;
    bullish_pct: number | null;
    bearish_pct: number | null;
    fomo_status: string | null;
    sentiment_tag: string;
    top_hashtags: string[];
    recent_headlines: string[];
  } | null;
  onchain_macro?: {
    symbol: string;
    chain_name: string;
    chain_tvl_usd: number | null;
    chain_tvl_billion_usd: number | null;
    chain_tvl_change_24h_pct: number | null;
    onchain_flow_status: string | null;
    top_chains_by_tvl: Array<{ chain: string; tvl_billion_usd: number }>;
    macro_events: Array<{ event: string; name_vi?: string | null; scheduled_at?: string | null }>;
  } | null;
  data_integrity?: "HEALTHY" | "DEGRADED" | "OFFLINE" | MultiVectorDataIntegrity;
  data_integrity_details?: string[];
  ai_engine?: string;
  quant_grounding_citations?: Array<{
    file: string;
    title: string;
    source?: string;
    score: number;
    principles: string[];
  }>;
  knowledge_citations?: Array<{
    chunk_id?: string;
    document_id: string;
    document_title: string;
    document_filename?: string;
    chunk_index?: number;
    content: string;
    metadata?: { page?: number; section?: string };
    similarity: number;
  }>;
  trade_setup?: {
    symbol: string;
    bias: "LONG" | "SHORT" | "WAIT_BREAKOUT" | "SELL_REJECTION" | "BUY_PULLBACK" | "WAIT_BREAKDOWN" | string;
    action_gated?: boolean;
    entry_zone: string;
    tp1?: number;
    tp2?: number;
    tp3?: number;
    target_tp: number;
    stop_loss: number;
    risk_reward: string;
    rationale: string;
    disclaimer?: string;
  } | null;
  ai_analysis_markdown: string;
}

export interface AnalysisMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  data?: AnalysisResponseData;
  timestamp: number;
}

export type AnalysisMode = "dual" | "market_only" | "quant_only";

export interface AnalysisSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  mode: AnalysisMode;
  messages: AnalysisMessage[];
}
