export type Direction = 'LONG' | 'SHORT';

export type TradingStrategyType = 'tp_target' | 'scalping';

export type AIPersonaType = 'zyphor_clean' | 'pro_quant' | 'concise_signal' | 'smart_money';

export type PublishMode = 'manual' | 'auto';

export type HistoryFilterType = 'all' | 'win' | 'loss';

// 'published' = a news article (no TP/SL), never counted as a signal win or loss.
export type SignalStatus = 'tp1_hit' | 'tp2_hit' | 'tp3_hit' | 'sl_hit' | 'published';

export interface AttachedImageItem {
  id: string;
  dataUrl: string;
}

export interface TokenSignal {
  key: string;
  symbol: string;
  direction: Direction;
  rawPrice: number;
  change: string;
  score?: number;
  thesis?: string;
  rsi?: number;
}

export interface ScheduleSessions {
  asia: boolean;
  europe: boolean;
  us: boolean;
}

export interface ScheduleConfig {
  dailyLimit: number;
  cooldownMinutes: number;
  sessions: ScheduleSessions;
  minScore: number;
  noDuplicateHours: number;
  autoDisclaimer: boolean;
  filterJunkCoins: boolean;
  squareApiKey?: string;
  creatorId?: string;
  mode?: PublishMode;
  slType?: "fixed" | "random";
  slPercent?: number;
  slMinPercent?: number;
  slMaxPercent?: number;
  fallbackToTemplate?: boolean;
}

export interface SquarePostHistoryItem {
  id: string;
  symbol: string;
  direction: Direction;
  publishedAt: string;
  entry: number;
  tp1: number;
  tp2?: number;
  tp3?: number;
  sl: number;
  views: number;
  likes: number;
  status: SignalStatus;
  squareUrl: string;
  postContent?: string;
}

export interface PromptConfig {
  systemPrompt: string;
  userPromptTemplate: string;
  version?: number;
}

export interface NewsPromptConfig {
  systemPrompt: string;
  userPromptTemplate: string;
}

export interface SquareQuotaInfo {
  publishedToday: number;
  dailyLimit: number;
  cooldownRemainingMinutes: number;
  cooldownRemainingSeconds?: number;
  cooldownTotalSeconds?: number;
  mode: PublishMode;
}

export interface NextCandidateSetup {
  symbol: string;
  direction: "LONG" | "SHORT";
  key: string;
  score: number;
  raw_price: number;
  entry: string;
  tp1: string;
  tp2: string;
  tp3: string;
  sl: string;
  sl_percent: number;
  compact_display: string;
}

export interface AutopilotTelemetry {
  running: boolean;
  mode: PublishMode;
  current_session: string | null;
  current_time_vn: string;
  check_interval_seconds: number;
  last_cycle_time: number | null;
  last_result: any | null;
  total_auto_published: number;
  quota: SquareQuotaInfo;
  next_candidate?: NextCandidateSetup | null;
}

// ---------------------------------------------------------------------------
// Dual Studio Mode (Trading Signals vs In-Depth News)
// ---------------------------------------------------------------------------

export type StudioMode = 'trading' | 'news' | 'token';

export interface TokenMarketSnapshot {
  symbol: string;
  timestamp_utc: string;
  price: number | null;
  price_formatted: string;
  change_24h_pct: number | null;
  change_24h_formatted: string;
  high_24h: number | null;
  low_24h: number | null;
  volume_24h_usd: number | null;
  volume_24h_formatted: string;
  funding_rate: number | null;
  funding_rate_pct: number | null;
  funding_rate_formatted: string;
  open_interest: number | null;
  open_interest_usd: number | null;
  oi_24h_change_pct: number | null;
  top_long_ratio: number | null;
  top_short_ratio: number | null;
  rsi_4h: number | null;
  trend_4h: string | null;
  support_4h: number | null;
  resistance_4h: number | null;
  rsi_1d: number | null;
  trend_1d: string | null;
  support_1d: number | null;
  resistance_1d: number | null;
}

export interface TokenPromptResponse {
  status: string;
  symbol: string;
  token_name: string;
  language: 'vi' | 'en';
  prompt: string;
  snapshot: TokenMarketSnapshot;
  missing_fields: string[];
  fetched_at: string;
}


export type NewsTopicCategory =
  | 'all'
  | 'macro_btc'
  | 'ai_crypto'
  | 'trading_intel'
  | 'eth_l2'
  | 'defi_rwa'
  | 'regulation'
  | 'security'
  | 'altcoins'
  | 'general_crypto';

export type NewsVerificationStatus = 'verified' | 'single_source' | 'unverified' | 'conflict';

export type NewsArticleLength = 'in_depth_2500' | 'deep_dive' | 'standard' | 'concise' | (string & {});

export type NewsArticleTone = 'analytical' | 'neutral' | 'educational' | 'institutional';

export interface NewsSourceItem {
  name: string;
  source_id?: string;
  title: string;
  url: string;
  published_at: string;
  tier?: 'official' | 'top_tier_media' | 'secondary';
  is_live?: boolean;
}

export type NewsSelectionMode = 'hot' | 'token' | 'category';

export interface DuplicateRiskInfo {
  similar_title: string;
  similarity: number;
}

export interface NewsStoryTopic {
  id: string;
  title: string;
  summary: string;
  topic: string;
  sources: NewsSourceItem[];
  verified_source_count: number;
  verification_status: NewsVerificationStatus;
  badge_text: string;
  badge_color: 'emerald' | 'amber' | 'slate' | 'rose';
  confidence_score: number;
  published_at: string;
  hot_score?: number;
  related_tokens?: string[];
  article_ids?: string[];
  already_written?: boolean;
  written_at?: string | null;
  empty_reason?: string;
}

export interface NewsConfig {
  selectedTopicCategory: NewsTopicCategory;
  timeRangeHours: number;
  language: 'vi' | 'en';
  targetLength: NewsArticleLength;
  tone: NewsArticleTone;
  searchKeywords: string;
  prioritySources: string[];
  excludedSources: string[];
}

export interface LiquidationMagnetDetail {
  price: number;
  volume_usd: number;
  distance_pct: number;
}

export interface LiquidationHeatmapStats {
  current_price: number;
  upside_magnet: LiquidationMagnetDetail | null;
  downside_magnet: LiquidationMagnetDetail | null;
  total_short_liq: number;
  total_long_liq: number;
  magnet_bias: 'BULLISH_MAGNET' | 'BEARISH_MAGNET' | 'BALANCED';
}

export interface LiquidationHeatmapData {
  symbol: string;
  timeframe: string;
  current_price: number;
  price_min: number;
  price_max: number;
  timestamps: string[];
  raw_timestamps: number[];
  prices: number[];
  matrix: [number, number, number][];
  klines: [number, number, number, number, number][];
  max_intensity: number;
  stats: LiquidationHeatmapStats;
  cached: boolean;
  /** Expired cache served while Binance is unreachable from the backend */
  stale?: boolean;
  age_seconds?: number;
  updated_at: string;
}

export type LiquidationPalette = 'classic' | 'magma' | 'cyber' | 'gold';


