import { create } from "zustand";

export interface StrategyItem {
  id: string;
  version?: string;
  name: string;
  author: string;
  bookTitle: string;
  coreHypothesis: string;
  marketRegime: string;
  entryRule: string;
  exitRule: string;
  riskRule: string;
  confidenceScore: number;
  winRate: number;
  profitFactor: number;
  timestamp?: string;
  category?: string;
  totalTrades?: number;
  sharpeRatio?: number;
  winRatePct?: number;
  dsrScore?: number;
  status?: "ACTIVE" | "SANDBOX_DRAFT" | "REJECTED" | "Verified" | "Active" | string;
  changelog?: string;
}

export interface AIReflection {
  id: string;
  batchId?: number;
  timestamp: string;
  symbol: string;
  direction?: "LONG" | "SHORT";
  entryPrice?: number;
  exitPrice?: number;
  pnlUsd: number;
  roiPct?: number;
  outcome?: string;
  strategyName: string;
  strategyId?: string;
  marketRegime?: string;
  setupScore?: number;
  entryReason?: string;
  lossReason?: string;
  postMortemDiagnosis: string;
  actionTaken: string;
  adjustment?: string;
  confidenceScore?: number;
  strategyMode?: string;
}

interface StrategyLabState {
  strategies: StrategyItem[];
  reflections: AIReflection[];
  liveReasoning: any[];
  selectedStrategyId: string | null;
  searchQuery: string;
  filterOutcome: string;
  setSelectedStrategyId: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
  setFilterOutcome: (f: string) => void;
  addReflection: (ref: AIReflection) => void;
  addLiveReasoning: (item: any) => void;
}

const DEFAULT_STRATEGIES: StrategyItem[] = [
  {
    id: "STRAT-001",
    version: "v1.2.0",
    name: "KAMA Adaptive Trend Swing",
    author: "Perry J. Kaufman",
    bookTitle: "Trading Systems and Methods (6th Ed)",
    coreHypothesis: "Kaufman Adaptive Moving Average eliminates market noise and adapts speed based on efficiency ratio.",
    marketRegime: "Strong Trend 1H",
    entryRule: "Price cross above KAMA filter with ER > 0.40 and Setup Score >= 70.",
    exitRule: "Take Profit at 2.0x ATR or trailing stop on KAMA reversal.",
    riskRule: "Stop Loss fixed at 1.0x ATR (Max Risk 1.5% capital).",
    confidenceScore: 0.88,
    winRate: 68.5,
    profitFactor: 2.15,
    category: "Trend Following",
    totalTrades: 142,
    sharpeRatio: 2.45,
    winRatePct: 68.5,
    dsrScore: 0.92,
    status: "Verified",
    changelog: "Eliminated lookahead bias & calibrated DSR Gate."
  },
  {
    id: "STRAT-004",
    version: "v1.1.0",
    name: "Bollinger Mean Reversion & Scalping",
    author: "John Bollinger",
    bookTitle: "Bollinger on Bollinger Bands",
    coreHypothesis: "Mean reversion inside range during chop regimes with %b bands.",
    marketRegime: "Sideways Accumulation",
    entryRule: "Price touches lower 2.0 std band with RSI < 35.",
    exitRule: "Exit at middle SMA20 baseline.",
    riskRule: "Tight Stop Loss at 1.2% capital breach.",
    confidenceScore: 0.75,
    winRate: 64.0,
    profitFactor: 1.85,
    category: "Mean Reversion",
    totalTrades: 89,
    sharpeRatio: 1.95,
    winRatePct: 64.0,
    dsrScore: 0.85,
    status: "Active",
    changelog: "Optimized 5m scalping timeframe."
  }
];

const DEFAULT_REFLECTIONS: AIReflection[] = [
  {
    id: "REF-001",
    batchId: 12,
    timestamp: "2026-08-30 22:20:00",
    symbol: "SOLUSDT",
    strategyName: "KAMA Adaptive Trend Swing",
    pnlUsd: 12.40,
    outcome: "Target Hit",
    postMortemDiagnosis: "Target filled at $138.45 (+2.4%). Continuation momentum remained strong.",
    actionTaken: "Maintain disciplined 1.0x ATR take profit target to protect returns.",
    confidenceScore: 0.88
  }
];

export const useStrategyLabStore = create<StrategyLabState>((set) => ({
  strategies: DEFAULT_STRATEGIES,
  reflections: DEFAULT_REFLECTIONS,
  liveReasoning: [],
  selectedStrategyId: "STRAT-001",
  searchQuery: "",
  filterOutcome: "all",
  setSelectedStrategyId: (id) => set({ selectedStrategyId: id }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setFilterOutcome: (f) => set({ filterOutcome: f }),
  addReflection: (ref) => set((s) => ({ reflections: [ref, ...s.reflections] })),
  addLiveReasoning: (item) => set((s) => ({ liveReasoning: [item, ...s.liveReasoning].slice(0, 100) }))
}));
