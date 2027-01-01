// ============================================================================
// ENGLISH DOCUMENTATION CONTENT BUNDLE (Pure English)
// ============================================================================
import type React from "react";
import {
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
  Bot,
  AlertTriangle,
  Power,
} from "lucide-react";
import type { DocsBundle, DocSectionProps, NavCategory, TocItem, DocUiStrings } from "../types";

export const UI_STRINGS_EN: DocUiStrings = {
  breadcrumbRoot: "Documentation",
  breadcrumbSub: "System & Architecture",
  searchPlaceholder: "Search documentation...",
  ctrlK: "Ctrl+K",
  tocHeader: "On This Page",
  copyPage: "Copy page link",
  copiedPageToast: "Documentation link copied to clipboard",
  copiedCodeToast: "Copied to clipboard",
  toChart: "To Chart",
};

export const DOC_CATEGORIES_EN: NavCategory[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    items: [
      { id: "quickstart", label: "Quickstart Guide" },
      { id: "system-architecture", label: "System Architecture" },
      { id: "trading-lifecycle", label: "Standard Trading Lifecycle" },
    ],
  },
  {
    id: "technical-charts",
    title: "Technical Charts",
    items: [
      { id: "chart-candlestick", label: "Candlestick & Price Data" },
      { id: "chart-indicators", label: "KAMA & Structural Stop Loss" },
      { id: "chart-signals", label: "Buy, Sell & Take Profit Signals" },
      { id: "chart-exit-tiers", label: "Exit Tiers & Breakeven" },
      { id: "chart-controls", label: "Toolbar & System Controls" },
    ],
  },
  {
    id: "radar-screener",
    title: "Radar Screener",
    items: [
      { id: "screener-filters", label: "Market Classification Filters" },
      { id: "screener-scoring", label: "Opportunity Quality Scoring" },
      { id: "screener-confluence", label: "Multi-Timeframe Confluence & Kaufman ER" },
    ],
  },
  {
    id: "positions-tracker",
    title: "Positions & Control Terminal",
    items: [
      { id: "tracker-account", label: "Account Metrics & Emergency Stop" },
      { id: "quant-market-gauge", label: "Market Momentum Gauge & Dynamic TP" },
      { id: "tracker-order-placement", label: "One-Click Bracket Order" },
      { id: "tracker-active-positions", label: "Active Positions Manager" },
      { id: "tracker-bot-automation", label: "Bot Automation & Equity Growth" },
    ],
  },
  {
    id: "strategy-lab",
    title: "Strategy Lab & AI Reflections",
    items: [
      { id: "strategy-catalog", label: "Quantitative Strategy Catalog" },
      { id: "strategy-live-reasoning", label: "Real-Time AI Reasoning Stream" },
      { id: "strategy-reflections", label: "Post-Trade AI Reflections Log" },
    ],
  },
  {
    id: "square-studio",
    title: "Binance Square Studio & Auto-Pilot",
    items: [
      { id: "square-overview", label: "Dual-Mode Studio Overview (Signals & News)" },
      { id: "square-autopilot-vs-manual", label: "Manual Review vs Auto-Pilot Daemon" },
      { id: "square-safety-guardrails", label: "Safety Guardrails & Anti-Duplicate Rules" },
    ],
  },
  {
    id: "system-settings",
    title: "System Settings & Configuration",
    items: [
      { id: "settings-binance-api", label: "Exchange API Connectivity (Testnet & Live)" },
      { id: "settings-llm-ai", label: "Artificial Intelligence & LLM Setup" },
      { id: "settings-risk-bot", label: "Risk Management & Bot Automation" },
      { id: "settings-profile-theme", label: "Profile & Visual Theme Customization" },
    ],
  },
  {
    id: "quant-encyclopedia",
    title: "Quant Encyclopedia & Algorithms",
    items: [
      { id: "quant-master-overview", label: "4-Layer Quantitative Architecture" },
      { id: "quant-meta-labeling", label: "Meta-Labeling & Regime Decision Filter" },
      { id: "quant-triple-barrier", label: "Triple Barrier Capital Management" },
      { id: "quant-adaptive-kama-zscore", label: "Kaufman ER & Bollinger Z-Score" },
      { id: "quant-telemetry-ai-lab", label: "Quant DNA & AI Reflection Engine" },
    ],
  },
];

export const TABLE_OF_CONTENTS_EN: Record<string, TocItem[]> = {
  "quant-master-overview": [
    { id: "qmo-intro", label: "1. Purpose & 4-Layer Architecture" },
    { id: "qmo-workflow", label: "2. 6-Step System Pipeline" },
    { id: "qmo-rationale", label: "3. Multi-Factor Quant Design Rationale" },
  ],
  "quant-meta-labeling": [
    { id: "qml-purpose", label: "1. Purpose & Academic Foundation" },
    { id: "qml-rules", label: "2. Four Regime Zones & Decision Rules" },
    { id: "qml-example", label: "3. Real-World Case: Eliminating Falling Knives" },
  ],
  "quant-triple-barrier": [
    { id: "qtb-purpose", label: "1. Capital Stagnation & Algorithm Origin" },
    { id: "qtb-barriers", label: "2. Three-Barrier Structure (TP, SL, Time Horizon)" },
    { id: "qtb-example", label: "3. Real-World Case: High Capital Velocity" },
  ],
  "quant-adaptive-kama-zscore": [
    { id: "qak-kaufman", label: "1. Kaufman Efficiency Ratio & Self-Adaptation" },
    { id: "qak-zscore", label: "2. Bollinger Z-Score & Mean-Reversion Bottom Picking" },
    { id: "qak-synergy", label: "3. Algorithmic Synergy & Confluence" },
  ],
  "quant-telemetry-ai-lab": [
    { id: "qtl-dna", label: "1. Quant DNA Snapshot" },
    { id: "qtl-terminal", label: "2. Standardized Quantitative Terminal Log" },
    { id: "qtl-ai-flow", label: "3. AI Telemetry Ingestion & Auto-Optimization" },
  ],
  quickstart: [
    { id: "qs-intro", label: "1. Overview & Core Features" },
    { id: "qs-api-setup", label: "2. API Key Configuration" },
    { id: "qs-demo-testnet", label: "3. Testnet & Sandbox Environment" },
    { id: "qs-code-sample", label: "4. Sample Code: First Trade Execution" },
  ],
  "system-architecture": [
    { id: "sa-overview", label: "1. Terminal Architecture Overview" },
    { id: "sa-components", label: "2. Five Core Functional Modules" },
    { id: "sa-security", label: "3. Local Storage Security Architecture" },
  ],
  "trading-lifecycle": [
    { id: "tl-steps", label: "1. Five-Step Trading Workflow" },
    { id: "tl-confluence-rule", label: "2. Mandatory Confluence Principle" },
    { id: "tl-capital-protection", label: "3. Automated Capital Protection" },
  ],
  "chart-candlestick": [
    { id: "cc-candlestick", label: "1. Japanese Candlesticks & Price Colors" },
    { id: "cc-tooltip", label: "2. Hover Price Tooltip & OHLC" },
    { id: "cc-volume", label: "3. Volume Histogram Analysis" },
  ],
  "chart-indicators": [
    { id: "ci-kama", label: "1. Kaufman Adaptive Moving Average (KAMA)" },
    { id: "ci-trailing", label: "2. Dynamic Structural Stop Loss" },
    { id: "ci-synergy", label: "3. KAMA & Trailing Stop Synergy" },
  ],
  "chart-signals": [
    { id: "cs-buy-triangle", label: "1. Green Upward Triangle & Confluence Score" },
    { id: "cs-sell-triangle", label: "2. Red Downward Triangle" },
    { id: "cs-take-profit-diamond", label: "3. Golden Take-Profit Diamond" },
  ],
  "chart-exit-tiers": [
    { id: "ce-tp1", label: "1. Green Dashed Line: 1.5R Take Profit" },
    { id: "ce-be", label: "2. Orange Dashed Line: Breakeven Stop" },
    { id: "ce-engine", label: "3. Four-Tier Automated Exit Engine" },
  ],
  "chart-controls": [
    { id: "ct-power-button", label: "1. System Master Power Switch" },
    { id: "ct-timeframes", label: "2. Multi-Timeframe Selector" },
    { id: "ct-hud-metrics", label: "3. Trend & Momentum HUD Metrics" },
    { id: "ct-history-pan", label: "4. Zoom Slider & Historical Data Pan" },
  ],
  "screener-filters": [
    { id: "sf-modes", label: "1. Market Screener Modes" },
    { id: "sf-search-watchlist", label: "2. Search & Watchlist Management" },
    { id: "sf-realtime-scan", label: "3. Real-Time Scan Frequency" },
  ],
  "screener-scoring": [
    { id: "ss-weights", label: "1. 0 to 100 Scoring Weights Model" },
    { id: "ss-tiers", label: "2. Three Opportunity Quality Tiers" },
    { id: "ss-exit-tier-column", label: "3. Asset Exit Tier Column" },
  ],
  "screener-confluence": [
    { id: "sc-multi-tf", label: "1. 5m & 1h Multi-Timeframe Confluence" },
    { id: "sc-kaufman-er", label: "2. Kaufman Efficiency Ratio & Market Regime" },
    { id: "sc-filter-noise", label: "3. Choppy Market Noise Filter" },
  ],
  "quant-market-gauge": [
    { id: "qg-intro", label: "1. Introducing Veltrix Quant Momentum Gauge" },
    { id: "qg-pillars", label: "2. Four Quant Pillars (0 - 100 Score Calculation)" },
    { id: "qg-zones", label: "3. Four Market Zones & Metric Definitions" },
    { id: "qg-dynamic-tp", label: "4. Impact on Dynamic Take Profit Multiplier" },
    { id: "qg-logic-impact", label: "5. Comprehensive Impact on Bot Entry & Risk Logic" },
  ],
  "tracker-account": [
    { id: "ta-metrics", label: "1. Four Essential Account Metrics" },
    { id: "ta-kill-switch", label: "2. Emergency Master Kill Switch" },
    { id: "ta-sync-status", label: "3. Exchange Data Synchronization" },
  ],
  "tracker-order-placement": [
    { id: "to-bracket", label: "1. One-Click Bracket Order (TP & SL)" },
    { id: "to-inputs", label: "2. Leverage Selection & Margin Input" },
    { id: "to-auto-calc", label: "3. Automated Entry & Exit Calculation" },
  ],
  "tracker-active-positions": [
    { id: "tp-table-cols", label: "1. Open Positions Table Metrics" },
    { id: "tp-close-position", label: "2. Instant Market Close Action" },
    { id: "tp-risk-ratio", label: "3. Margin Ratio & Liquidation Price Control" },
  ],
  "tracker-bot-automation": [
    { id: "tb-switch", label: "1. Bot Automation Activation Toggle" },
    { id: "tb-rules", label: "2. Position Entry Rules & Safety Thresholds" },
    { id: "tb-logs-equity", label: "3. Bot Activity Log & Equity Growth Curve" },
  ],
  "strategy-catalog": [
    { id: "st-core-strats", label: "1. Six Core Quantitative Strategies" },
    { id: "st-kama-pullback", label: "2. STRAT-001: KAMA Adaptive Trend Pullback" },
    { id: "st-liquidity-sweep", label: "3. STRAT-002: Institutional Liquidity Sweep & Reversal" },
    { id: "st-mean-reversion", label: "4. STRAT-004: Z-Score Statistical Mean Reversion" },
    { id: "st-triple-barrier", label: "5. STRAT-006: Triple Barrier Dynamic Sizing & Circuit Breaker" },
  ],
  "strategy-live-reasoning": [
    { id: "sr-ai-engine", label: "1. AI Scanner Real-Time Reasoning Engine" },
    { id: "sr-market-regime", label: "2. Four Quant Metric Layers & Regime Classification" },
    { id: "sr-signals-stream", label: "3. Live Reasoning Stream Per Pair" },
    { id: "sr-decision-logic", label: "4. Position Entry vs. Rejection Logic" },
  ],
  "strategy-reflections": [
    { id: "sf-terminal-log", label: "1. Closed Trades Terminal Log (Single-Line Log)" },
    { id: "sf-barrier-types", label: "2. Exit Barrier Classifications (Barrier Hit Types)" },
    { id: "sf-mcp-engine", label: "3. AI Post-Mortem Engine & MCP Protocol" },
    { id: "sf-five-steps", label: "4. Five-Step Automated Quant Autopsy Workflow" },
    { id: "sf-safety-storage", label: "5. Markdown File Storage & Advisory Safety Principle" },
  ],
  "settings-binance-api": [
    { id: "sb-dual-env", label: "1. Dual Independent Testnet & Live Environments" },
    { id: "sb-keys-input", label: "2. API Key Entry & Connectivity Testing" },
    { id: "sb-no-withdraw", label: "3. Security Policy: No Withdrawal Permissions" },
  ],
  "settings-llm-ai": [
    { id: "sl-providers", label: "1. Four Artificial Intelligence Providers" },
    { id: "sl-model-presets", label: "2. Recommended Models by Use Case" },
    { id: "sl-params", label: "3. Temperature, Timeout & Reasoning Depth Tuning" },
  ],
  "settings-risk-bot": [
    { id: "srb-capital-trade", label: "1. Capital Margin Allocation Per Trade" },
    { id: "srb-max-positions", label: "2. Maximum Concurrent Open Positions" },
    { id: "srb-min-score", label: "3. Minimum Quality Score Threshold for Bot" },
  ],
  "settings-profile-theme": [
    { id: "sp-name-sound", label: "1. Display Identifier & Audio Alert Signals" },
    { id: "sp-dark-light", label: "2. Dark & Light Theme Modes" },
    { id: "sp-storage-sync", label: "3. Secure Browser Local Storage Architecture" },
  ],
  "square-overview": [
    { id: "so-dual-mode", label: "1. Dual Studio Architecture: Trading Signals vs In-Depth News" },
    { id: "so-signals-mode", label: "2. Trading Signals Studio Mode" },
    { id: "so-news-mode", label: "3. Institutional In-Depth News Studio Mode" },
  ],
  "square-autopilot-vs-manual": [
    { id: "sam-manual-review", label: "1. Manual Review: Human-in-the-Loop Sovereign Control" },
    { id: "sam-autopilot-worker", label: "2. Auto-Pilot Mode: 3 Global Liquidity Trading Sessions" },
    { id: "sam-comparison", label: "3. Feature Comparison Matrix: Manual vs Auto-Pilot" },
  ],
  "square-safety-guardrails": [
    { id: "ssg-no-draft-publish", label: "1. Draft Isolation: Does Auto-Pilot Publish My Drafts or Manual Posts?" },
    { id: "ssg-no-duplicate", label: "2. 4-Hour Token Anti-Duplication Lock (No-Duplicate Hours)" },
    { id: "ssg-cooldown-quota", label: "3. Throttle Cooldown & Global Daily Quota Protection" },
    { id: "ssg-news-safety", label: "4. News Editorial Isolation: Why In-Depth News Is Strictly Manual" },
  ],
};



export const QuantMasterOverviewSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Quant Encyclopedia & Algorithms</span>
          <span>/</span>
          <span className="text-foreground">4-Layer Quantitative Architecture</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          4-Layer Quantitative Architecture (End-to-End Quant Engine)
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Comprehensive guide explaining the architecture, operating principles, end-to-end execution pipeline, and design rationale behind the institutional-grade quantitative trading engine.
        </p>
      </div>

      <div id="qmo-intro" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Purpose & 4-Layer Architecture</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The <strong>Veltrix Trading Quant Engine</strong> is engineered to eliminate human emotional biases (FOMO, panic, holding losing trades, premature profit taking). Instead of relying on isolated technical indicators prone to noise, the system seamlessly connects <strong>4 sequential quantitative layers</strong>:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-bold text-primary tabular-nums">LAYER 1: SCANNING & REGIME FILTER</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Scans TOP 100 Binance Futures pairs every 7 seconds, computes setup scores, and applies the <strong>Meta-Labeling Regime Filter</strong> to eliminate 100% of counter-trend setups.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-bold text-emerald-500 tabular-nums">LAYER 2: DYNAMIC SIZING & CAPITAL MANAGEMENT</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dynamically sizes position notional, manages leverage, and enforces a maximum of 5 concurrent open positions to guarantee capital preservation and margin safety.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-bold text-amber-500 tabular-nums">LAYER 3: MULTI-LAYER TRIPLE BARRIER METHOD</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Protects trades with 3 distinct barriers: Dynamic Take Profit (Upper TP), Structural Capital Defense (Lower SL), and a 45-minute Vertical Time Barrier that closes stagnant trades to release capital.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-bold text-purple-500 tabular-nums">LAYER 4: AI STRATEGY LAB & QUANT TELEMETRY</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Snapshots the full quantitative DNA into the Strategy Lab telemetry log, enabling artificial intelligence (AI/LLM) agents to perform post-mortem autopsy and parameter optimization.
            </p>
          </div>
        </div>
      </div>

      <div id="qmo-workflow" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. 6-Step System Pipeline</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs text-muted-foreground tabular-nums leading-relaxed">
          <div><strong>[STEP 1 - INGESTION]:</strong> Ingest 5m & 1h candlestick streams via Binance REST API & WebSocket User Data Streams.</div>
          <div><strong>[STEP 2 - MOMENTUM GAUGE]:</strong> Compute real-time quantitative momentum and sentiment metrics (Quant Fear & Greed 0 - 100).</div>
          <div><strong>[STEP 3 - META FILTER]:</strong> Evaluate setup scores and pass through Meta-Labeling (Lock Longs in Fear, Lock Shorts in Greed).</div>
          <div><strong>[STEP 4 - EXECUTION]:</strong> Instant bracket order execution on Binance and snapshot trade Quant DNA Telemetry.</div>
          <div><strong>[STEP 5 - 3S MONITORING]:</strong> Monitor 3 barriers (TP target hit, structural SL defense, 45m timeout release).</div>
          <div><strong>[STEP 6 - POST-MORTEM]:</strong> Close position, record cumulative PnL, and log standardized single-line telemetry for AI review.</div>
        </div>
      </div>

      <div id="qmo-rationale" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Multi-Factor Quant Design Rationale</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          In hyper-volatile crypto markets, standalone indicators like RSI or MACD frequently generate false signals (oversold conditions continuing to collapse). By synthesizing <strong>Kaufman Price Efficiency (ER)</strong>, <strong>Market Breadth</strong>, and <strong>Taker Buy Flow Volume</strong>, the system achieves superior risk-adjusted alpha and resilient capital protection.
        </p>
      </div>
    </article>
  );
};

export const QuantMetaLabelingSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Quant Encyclopedia & Algorithms</span>
          <span>/</span>
          <span className="text-foreground">Meta-Labeling & Regime Filter</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Meta-Labeling & Market Regime Filter
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Secondary algorithmic filter based on Marcos López de Prado's methodology, dynamically classifying market regimes to reject counter-trend trades.
        </p>
      </div>

      <div id="qml-purpose" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Purpose & Academic Foundation</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Invented by <strong>Marcos López de Prado</strong> (author of <em>Advances in Financial Machine Learning</em>), <strong>Meta-Labeling</strong> addresses a core quantitative challenge: primary trading models may identify trade directions, but a secondary model must decide whether to actually execute the trade based on market regime context.
        </p>
      </div>

      <div id="qml-rules" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Four Regime Zones & Decision Rules</h2>
        <div className="border border-border/60 rounded-xl overflow-hidden text-xs">
          <table className="w-full text-left">
            <thead className="bg-muted/50 text-muted-foreground tabular-nums">
              <tr>
                <th className="py-2.5 px-3">Gauge Score</th>
                <th className="py-2.5 px-3">Market Regime</th>
                <th className="py-2.5 px-3">Meta-Labeling Execution Policy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              <tr className="hover:bg-muted/30">
                <td className="py-2.5 px-3 font-bold text-rose-500">0 - 25</td>
                <td className="py-2.5 px-3 font-semibold text-foreground">Extreme Fear / Capitulation</td>
                <td className="py-2.5 px-3 text-rose-400 font-bold">BLOCK 100% LONGS. Only permit breakdown Shorts.</td>
              </tr>
              <tr className="hover:bg-muted/30">
                <td className="py-2.5 px-3 font-bold text-amber-500">26 - 49</td>
                <td className="py-2.5 px-3 font-semibold text-foreground">Choppy / Neutral Consolidation</td>
                <td className="py-2.5 px-3 text-amber-400">Scalping mode (+20% ROI target), early breakeven trailing (+10% ROI).</td>
              </tr>
              <tr className="hover:bg-muted/30">
                <td className="py-2.5 px-3 font-bold text-lime-500">50 - 74</td>
                <td className="py-2.5 px-3 font-semibold text-foreground">Bullish Trend Momentum</td>
                <td className="py-2.5 px-3 text-lime-400">Permit standard LONG/SHORT execution with 1:2 R:R targets.</td>
              </tr>
              <tr className="hover:bg-muted/30">
                <td className="py-2.5 px-3 font-bold text-emerald-400">75 - 100</td>
                <td className="py-2.5 px-3 font-semibold text-foreground">Super Bullish Mania</td>
                <td className="py-2.5 px-3 text-emerald-400 font-bold">BLOCK 100% SHORTS. Expand TP target to 3.0x with Trailing Stop!</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div id="qml-example" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Real-World Case: Eliminating Falling Knives</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs text-muted-foreground leading-relaxed">
          <p>
            <strong>Prior failure mode:</strong> <code>TRUMPUSDT</code> triggered an oversold RSI of 28 on the 5m chart, firing a technical BUY signal. However, broad market panic was unfolding: the Gauge stood at <code>16/100 (Extreme Fear)</code> and Taker Buy ratio was only <code>15%</code>. A naive bot would enter a LONG and get liquidated or stopped out at -19%.
          </p>
          <p className="text-emerald-500 font-semibold">
            <strong>With Meta-Labeling:</strong> Because the Gauge score is 16 (&lt; 25), regardless of how enticing the technical pattern is, the Meta-Labeling filter immediately issues: <em>"REJECT LONG ORDER"</em>. Capital is 100% safeguarded!
          </p>
        </div>
      </div>
    </article>
  );
};

export const QuantTripleBarrierSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Quant Encyclopedia & Algorithms</span>
          <span>/</span>
          <span className="text-foreground">Triple Barrier Capital Management</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Triple Barrier Capital Management Method
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Marcos López de Prado's classic position holding framework: take profits decisively, cap losses structurally, and liberate stagnant capital after 45 minutes.
        </p>
      </div>

      <div id="qtb-purpose" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Capital Stagnation & Algorithm Origin</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          A prevalent flaw in retail and naive automated trading is <strong>holding trades indefinitely during dead consolidations</strong>. When all 5 slots are held in flat markets for hours, the terminal is unable to capture explosive trending breakouts occurring elsewhere across the market.
        </p>
      </div>

      <div id="qtb-barriers" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Three-Barrier Structure (TP, SL, Time Horizon)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1.5">
            <span className="text-xs font-bold text-emerald-500 tabular-nums">1. UPPER TP BARRIER</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Triggers when profit reaches <strong>+22% to +35% ROI</strong> (or price touches dynamic TP). The bot locks in gains immediately without waiting for adverse reversals.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-1.5">
            <span className="text-xs font-bold text-rose-500 tabular-nums">2. LOWER SL BARRIER</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Triggers when market invalidates key structural support (or breaches -20% ROI). Closes the position immediately to cap drawdown strictly within predefined limits.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1.5">
            <span className="text-xs font-bold text-amber-500 tabular-nums">3. VERTICAL TIME BARRIER</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Triggers when a trade has remained open past <strong>45 minutes</strong> without touching TP or SL (hovering flat around +/- 3%). Automatically exits on timeout to recycle capital!
            </p>
          </div>
        </div>
      </div>

      <div id="qtb-example" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Real-World Case: High Capital Velocity</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs text-muted-foreground leading-relaxed">
          <p>
            • <strong>High Alpha Winner:</strong> <code>PROMUSDT Short</code> reaches +34.16% ROI -&gt; Instantly strikes Upper Barrier and auto-closes, yielding +$34.14 USDT profit.
          </p>
          <p>
            • <strong>Stagnant Position:</strong> <code>BTRUSDT</code> sits flat for 45 minutes yielding 0.00% -&gt; Strikes Vertical Time Barrier and auto-exits, freeing 1 position slot for <code>XMRUSDT</code> which is surging!
          </p>
        </div>
      </div>
    </article>
  );
};

export const QuantAdaptiveKamaZscoreSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Quant Encyclopedia & Algorithms</span>
          <span>/</span>
          <span className="text-foreground">Kaufman ER & Bollinger Z-Score</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Kaufman Efficiency Ratio (ER) & Bollinger Z-Score
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Mathematical formulation and application of noise-filtering price efficiency and statistical mean-reversion extremes.
        </p>
      </div>

      <div id="qak-kaufman" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Kaufman Efficiency Ratio & Self-Adaptation</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <strong>Kaufman Efficiency Ratio (ER)</strong> measures the ratio between net directional price displacement and the cumulative sum of price volatility across each candle:
        </p>
        <div className="p-3 rounded-xl border border-border/60 bg-muted/30 tabular-nums text-xs text-center text-foreground font-bold">
          ER = |Price(t) - Price(t-N)| / Sum(|Price(i) - Price(i-1)|)
        </div>
        <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 pl-2">
          <li><strong>ER &gt; 0.60 (Pure Directional Trend):</strong> Crisp candle bodies, minimal wicks -&gt; Ideal for Trend Following alpha.</li>
          <li><strong>ER &lt; 0.25 (Choppy Noise):</strong> Severe wick whipsaws, high friction -&gt; Switch automatically to short scalps or stand aside.</li>
        </ul>
      </div>

      <div id="qak-zscore" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Bollinger Z-Score & Mean-Reversion Bottom Picking</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Following Dr. Ernest Chan (<em>Algorithmic Trading</em>), the <strong>Z-Score</strong> measures statistical standard deviations of price relative to its 20-period moving average:
        </p>
        <div className="p-3 rounded-xl border border-border/60 bg-muted/30 tabular-nums text-xs text-center text-foreground font-bold">
          Z-Score = (Price(t) - SMA(20)) / StandardDeviation σ(20)
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          When <strong>Z-Score &le; -2.2</strong> (price dislocated 2.2 standard deviations outside the lower Bollinger Band) combined with RSI &lt; 30, the probability of an explosive mean-reversion bounce exceeds <strong>78%</strong>!
        </p>
      </div>

      <div id="qak-synergy" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Algorithmic Synergy & Confluence</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The bot reconciles both indicators simultaneously: When market exhibits <code>low ER</code> but prints an <code>extreme Z-Score (&le; -2.2)</code>, the bot triggers the <strong>Bollinger Mean Reversion Scalping</strong> engine to harvest rapid 1 to 3 candle bounces!
        </p>
      </div>
    </article>
  );
};

export const QuantTelemetryAiLabSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Quant Encyclopedia & Algorithms</span>
          <span>/</span>
          <span className="text-foreground">Quant DNA & AI Reflection Engine</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Quant DNA Snapshot & AI Strategy Lab
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Machine-learning-ready telemetry recording 100% of execution context, allowing AI agents to diagnose patterns and automatically optimize trading parameters.
        </p>
      </div>

      <div id="qtl-dna" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Quant DNA Snapshot</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          To empower AI agents with deep post-mortem analysis of every win or loss, the system captures an immutable snapshot of all quantitative variables at the exact millisecond of order fill:
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums text-xs">
          <div className="p-2.5 rounded-lg border bg-card/60 text-center">
            <span className="text-2xs text-muted-foreground font-sans block">Gauge Score</span>
            <strong className="text-primary">16 / 100</strong>
          </div>
          <div className="p-2.5 rounded-lg border bg-card/60 text-center">
            <span className="text-2xs text-muted-foreground font-sans block">Kaufman ER</span>
            <strong className="text-foreground">0.09 (Chop)</strong>
          </div>
          <div className="p-2.5 rounded-lg border bg-card/60 text-center">
            <span className="text-2xs text-muted-foreground font-sans block">Top 50 Breadth</span>
            <strong className="text-foreground">20% Uptrend</strong>
          </div>
          <div className="p-2.5 rounded-lg border bg-card/60 text-center">
            <span className="text-2xs text-muted-foreground font-sans block">Taker Buy Flow</span>
            <strong className="text-foreground">15% Accumulation</strong>
          </div>
        </div>
      </div>

      <div id="qtl-terminal" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Standardized Quantitative Terminal Log</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Inside the <strong>Strategy Lab</strong>, each closed position is compressed into a <strong>Single-Line Log</strong> encapsulating the complete trade lifecycle:
        </p>
        <div className="p-3 rounded-xl border border-border/80 bg-[#090d13] text-[#7ee787] tabular-nums text-xs overflow-x-auto">
          [2026-08-31 12:34:41] #1 BTRUSDT | SHORT 20x | In: $0.14987 -&gt; Out: $0.14845 | PnL: +$18.88 (+18.88% ROI) | Dur: 46m | Barrier: [UPPER_TP] SCALPING_TARGET_HIT | Regime: EXTREME_FEAR (16) | Breadth: 20% | TakerBuy: 15% | ER: 0.09 | RSI: 42 | ZScore: -2.1 | SL: $0.1510 | TP1: $0.1480
        </div>
      </div>

      <div id="qtl-ai-flow" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. AI Telemetry Ingestion & Auto-Optimization</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs text-muted-foreground leading-relaxed">
          <p>
            <strong>Step 1:</strong> Click <strong>"Copy Closed Trades for AI"</strong> on the Strategy Lab dashboard.
          </p>
          <p>
            <strong>Step 2:</strong> Paste (Ctrl+V) the payload directly into the Antigravity AI assistant chat.
          </p>
          <p>
            <strong>Step 3:</strong> AI compares win/loss distributions against market regimes (Regime, ER, Taker Buy), pinpoints performance bottlenecks, and proposes code and configuration updates to continually compound system alpha!
          </p>
        </div>
      </div>
    </article>
  );
};

export const QuickstartSectionEn: React.FC<DocSectionProps> = ({
  codeLang,
  setCodeLang,
  osTab,
  setOsTab,
  copiedCodeId,
  handleCopy,
  onNavigateSection,
}) => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Getting Started</span>
          <span>/</span>
          <span className="text-foreground">Quickstart Guide</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Quickstart Guide
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          System setup, sandbox testnet connectivity, and executing your first quantitative trading cycle.
        </p>
      </div>

      <div className="p-4 rounded-xl border border-border/60 bg-card/60 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold text-foreground">Safe Testnet Sandbox</span>
          </div>
          <p className="text-xs text-muted-foreground">
            The platform includes integrated support for Binance Testnet with virtual balances to verify execution algorithms without real capital risk.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateSection?.("settings-binance-api")}
          className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-foreground text-background hover:opacity-90 transition cursor-pointer shrink-0"
        >
          View API Settings
        </button>
      </div>

      <div id="qs-intro" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Overview & Core Features</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Alpha Terminal is an advanced quantitative trading system integrating multi-timeframe 5m and 1h analytics, automated optimal entry discovery, 4-tier risk management bracket exits, and non-stop autonomous bot execution.
        </p>
      </div>

      <div id="qs-api-setup" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. API Key Configuration</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          To obtain free testnet credentials from Binance: log in to your Binance Futures account, navigate to the Futures Testnet portal, generate a new API key pair, and enter your API Key and Secret into the Settings panel.
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-1 border-b border-border/60 pb-1">
            <button
              type="button"
              onClick={() => setOsTab("unix")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                osTab === "unix" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              macOS / Linux
            </button>
            <button
              type="button"
              onClick={() => setOsTab("windows")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                osTab === "windows" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              Windows PowerShell
            </button>
          </div>

          <div className="relative rounded-xl border border-border/60 bg-muted/40 p-3 tabular-nums text-xs overflow-x-auto">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  osTab === "unix"
                    ? 'export BINANCE_API_KEY="your_api_key_here"\nexport BINANCE_API_SECRET="your_api_secret_here"'
                    : '$env:BINANCE_API_KEY="your_api_key_here"\n$env:BINANCE_API_SECRET="your_api_secret_here"',
                  "env-copy"
                )
              }
              className="absolute top-2.5 right-2.5 p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              title="Copy"
            >
              {copiedCodeId === "env-copy" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <pre className="text-foreground leading-relaxed">
              {osTab === "unix" ? (
                <>
                  <span className="text-muted-foreground">1</span>  export BINANCE_API_KEY=<span className="text-emerald-500">"your_api_key_here"</span>
                  {"\n"}
                  <span className="text-muted-foreground">2</span>  export BINANCE_API_SECRET=<span className="text-emerald-500">"your_api_secret_here"</span>
                </>
              ) : (
                <>
                  <span className="text-muted-foreground">1</span>  $env:BINANCE_API_KEY = <span className="text-emerald-500">"your_api_key_here"</span>
                  {"\n"}
                  <span className="text-muted-foreground">2</span>  $env:BINANCE_API_SECRET = <span className="text-emerald-500">"your_api_secret_here"</span>
                </>
              )}
            </pre>
          </div>
        </div>
      </div>

      <div id="qs-demo-testnet" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Testnet & Sandbox Environment</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The terminal provides an integrated mock testnet toggle. In testnet mode, orders are processed against synthetic exchange depth, ensuring zero risk to your live trading balances.
        </p>
      </div>

      <div id="qs-code-sample" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. Sample Code: First Trade Execution</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Below is a programmatic example of dispatching a bracket market order with automatic stop-loss and take-profit triggers:
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-1 border-b border-border/60 pb-1">
            <button
              type="button"
              onClick={() => setCodeLang("typescript")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                codeLang === "typescript" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              TypeScript
            </button>
            <button
              type="button"
              onClick={() => setCodeLang("python")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                codeLang === "python" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              Python
            </button>
            <button
              type="button"
              onClick={() => setCodeLang("curl")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                codeLang === "curl" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              cURL
            </button>
          </div>

          <div className="relative rounded-xl border border-border/60 bg-muted/40 p-3 tabular-nums text-xs overflow-x-auto">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  codeLang === "typescript"
                    ? `import { BinanceClient } from "@binance/connector-typescript";\n\nconst client = new BinanceClient({ apiKey, apiSecret });\nconst order = await client.newOrder("BTCUSDT", "BUY", "MARKET", {\n  quantity: 0.05,\n});`
                    : codeLang === "python"
                    ? `import requests\n\nres = requests.post(\n    "https://fapi.binance.com/fapi/v1/order",\n    json={"symbol": "BTCUSDT", "side": "BUY", "quantity": 0.05},\n    headers={"X-MBX-APIKEY": api_key}\n)`
                    : `curl -X POST "https://fapi.binance.com/fapi/v1/order" \\\n  -H "X-MBX-APIKEY: $BINANCE_API_KEY" \\\n  -d "symbol=BTCUSDT&side=BUY&type=MARKET&quantity=0.05"`,
                  "code-sample-copy"
                )
              }
              className="absolute top-2.5 right-2.5 p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              title="Copy"
            >
              {copiedCodeId === "code-sample-copy" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <pre className="text-foreground leading-relaxed">
              {codeLang === "typescript" && (
                <>
                  <span className="text-muted-foreground">1</span>  <span className="text-purple-400">import</span> {"{ BinanceClient }"}{" "}
                  <span className="text-purple-400">from</span> <span className="text-emerald-500">"@binance/connector-typescript"</span>;{"\n"}
                  <span className="text-muted-foreground">2</span>  {"\n"}
                  <span className="text-muted-foreground">3</span>  <span className="text-blue-400">const</span> client ={" "}
                  <span className="text-purple-400">new</span> <span className="text-amber-400">BinanceClient</span>({"{"} apiKey, apiSecret {"}"});{"\n"}
                  <span className="text-muted-foreground">4</span>  <span className="text-blue-400">const</span> order ={" "}
                  <span className="text-purple-400">await</span> client.<span className="text-amber-400">newOrder</span>(
                  <span className="text-emerald-500">"BTCUSDT"</span>, <span className="text-emerald-500">"BUY"</span>, <span className="text-emerald-500">"MARKET"</span>, {"{"}
                  {"\n"}
                  <span className="text-muted-foreground">5</span>    quantity: <span className="text-cyan-400">0.05</span>,{"\n"}
                  <span className="text-muted-foreground">6</span>  {"}"});
                </>
              )}
              {codeLang === "python" && (
                <>
                  <span className="text-muted-foreground">1</span>  <span className="text-purple-400">import</span> requests{"\n"}
                  <span className="text-muted-foreground">2</span>  {"\n"}
                  <span className="text-muted-foreground">3</span>  res = requests.<span className="text-amber-400">post</span>({" \n"}
                  <span className="text-muted-foreground">4</span>      <span className="text-emerald-500">"https://fapi.binance.com/fapi/v1/order"</span>,{"\n"}
                  <span className="text-muted-foreground">5</span>      json={"{"}<span className="text-emerald-500">"symbol"</span>: <span className="text-emerald-500">"BTCUSDT"</span>, <span className="text-emerald-500">"side"</span>: <span className="text-emerald-500">"BUY"</span>, <span className="text-emerald-500">"quantity"</span>: <span className="text-cyan-400">0.05</span>{"}"},{"\n"}
                  <span className="text-muted-foreground">6</span>      headers={"{"}<span className="text-emerald-500">"X-MBX-APIKEY"</span>: api_key{"}"}{"\n"}
                  <span className="text-muted-foreground">7</span>  )
                </>
              )}
              {codeLang === "curl" && (
                <>
                  <span className="text-muted-foreground">1</span>  curl -X POST <span className="text-emerald-500">"https://fapi.binance.com/fapi/v1/order"</span> \{"\n"}
                  <span className="text-muted-foreground">2</span>    -H <span className="text-cyan-400">"X-MBX-APIKEY: $BINANCE_API_KEY"</span> \{"\n"}
                  <span className="text-muted-foreground">3</span>    -d <span className="text-emerald-500">"symbol=BTCUSDT&side=BUY&type=MARKET&quantity=0.05"</span>
                </>
              )}
            </pre>
          </div>
        </div>
      </div>
    </article>
  );
};

export const SystemArchitectureSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Getting Started</span>
          <span>/</span>
          <span className="text-foreground">System Architecture</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          System Architecture
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Modular subsystem architecture and client-side security principles of Alpha Terminal.
        </p>
      </div>

      <div id="sa-overview" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Terminal Architecture Overview</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Alpha Terminal is architected around clean modular decoupling between the high-performance visual presentation layer, client-side quantitative calculation engine, browser-based state persistence, and direct low-latency real-time market data transport.
        </p>
      </div>

      <div id="sa-components" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Five Core Functional Modules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-semibold text-foreground block">Chart Terminal</span>
            <p className="text-xs text-muted-foreground">
              Technical analytics environment featuring real-time candlesticks, Kaufman Adaptive Moving Average (KAMA), structural stop-loss bands, and quantitative entry/exit signals.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-semibold text-foreground block">Radar Screener</span>
            <p className="text-xs text-muted-foreground">
              Continuous whole-market surveillance scanner ranking setup quality scores and classifying multi-timeframe market regimes.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-semibold text-foreground block">Positions Manager</span>
            <p className="text-xs text-muted-foreground">
              Real-time portfolio overview, one-click bracket order placement, automated bot activation toggles, and master kill-switch protection.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-semibold text-foreground block">Strategy Lab</span>
            <p className="text-xs text-muted-foreground">
              Algorithmic performance metrics, live AI reasoning streams, and systematic post-trade reflection logs for continuous optimization.
            </p>
          </div>
        </div>
      </div>

      <div id="sa-security" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Local Storage Security Architecture</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          All sensitive credentials including API keys are retained exclusively in the user's browser local storage. Keys are never transmitted to any third-party intermediate server. We strongly recommend configuring API keys with read and futures trading permissions only, strictly disabling withdrawal permissions.
        </p>
      </div>
    </article>
  );
};



export const TradingLifecycleSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Getting Started</span>
          <span>/</span>
          <span className="text-foreground">Standard Trading Lifecycle</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Standard Trading Lifecycle
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          End-to-end steps of a complete quantitative trading cycle, from signal detection to post-trade reflection.
        </p>
      </div>

      <div id="tl-steps" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Five-Step Trading Workflow</h2>
        <div className="space-y-2">
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Step 1: Market Scanning & Quality Scoring</span>
            <p className="text-muted-foreground mt-0.5">
              The Radar Screener continuously surveys pairs, scoring setups from 0 to 100 based on moving average confluence, momentum metrics, and Kaufman efficiency.
            </p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Step 2: Multi-Timeframe Trend Confirmation</span>
            <p className="text-muted-foreground mt-0.5">
              Inspect the 1-hour trend direction to ensure trades align with macro directional momentum, eliminating whipsaws.
            </p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Step 3: One-Click Bracket Execution</span>
            <p className="text-muted-foreground mt-0.5">
              Place bracket orders directly with automated position sizing, pre-calculated stop-loss, and multi-tier profit targets.
            </p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Step 4: Automated Exit Management</span>
            <p className="text-muted-foreground mt-0.5">
              Positions are monitored continuously across dynamic exit tiers, moving stops to breakeven after TP1 and trailing runners.
            </p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Step 5: AI Post-Mortem & Reflection</span>
            <p className="text-muted-foreground mt-0.5">
              Trade telemetry and outcomes are archived into the Strategy Lab, allowing algorithmic review and parameter refinement.
            </p>
          </div>
        </div>
      </div>

      <div id="tl-confluence-rule" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Mandatory Confluence Principle</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          High-probability trade execution requires confluence between lower execution timeframes (5m) and macro trend structure (1h). Positions initiated against macro regime trends or during low-efficiency choppy conditions carry higher risk and are systematically penalized by the scoring engine.
        </p>
      </div>

      <div id="tl-capital-protection" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Automated Capital Protection</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The terminal enforces strict capital risk ceilings per position, automated breakeven stop ratcheting, maximum concurrent position constraints, and an instantaneous global emergency kill-switch.
        </p>
      </div>
    </article>
  );
};

export const ChartCandlestickSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Technical Charts</span>
          <span>/</span>
          <span className="text-foreground">Candlestick & Price Data</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Candlestick Structure & Price Data
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Understanding Japanese candlesticks, color schemes, and real-time interactive price inspection tooltips.
        </p>
      </div>

      <div id="cc-candlestick" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Japanese Candlesticks & Price Colors</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Each candlestick visualizes price fluctuations across the selected timeframe (e.g. 5 minutes, 1 hour). Green candles represent bullish sessions where close &gt; open; red candles signify bearish sessions where close &lt; open. Thin upper and lower wicks mark the exact extreme peaks and troughs traded during that interval.
        </p>
      </div>

      <div id="cc-tooltip" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Hover Price Tooltip & OHLC</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Hovering over any candle renders an interactive floating HUD displaying four fundamental OHLC price metrics:
        </p>

        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/80 text-muted-foreground tabular-nums">
              <tr>
                <th className="py-2.5 px-3.5 font-semibold">Field</th>
                <th className="py-2.5 px-3.5 font-semibold">Definition</th>
                <th className="py-2.5 px-3.5 font-semibold">Analytical Utility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">open</td>
                <td className="py-2.5 px-3.5">Opening price of the session</td>
                <td className="py-2.5 px-3.5">Establishes period baseline value</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">close</td>
                <td className="py-2.5 px-3.5">Closing price of the session</td>
                <td className="py-2.5 px-3.5">Determines final settlement state</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">highest</td>
                <td className="py-2.5 px-3.5">Highest price traded in session</td>
                <td className="py-2.5 px-3.5">Identifies local resistance and supply</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">lowest</td>
                <td className="py-2.5 px-3.5">Lowest price traded in session</td>
                <td className="py-2.5 px-3.5">Identifies local support and demand</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div id="cc-volume" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Volume Histogram Analysis</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The lower sub-pane displays traded volume matching each candle. Green bars denote volume on bullish intervals; red bars represent bearish intervals. Volume spikes significantly above trailing moving averages signify institutional participation and genuine trend continuation.
        </p>
      </div>
    </article>
  );
};

export const ChartIndicatorsSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Technical Charts</span>
          <span>/</span>
          <span className="text-foreground">KAMA & Structural Stop Loss</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          KAMA & Structural Stop Loss
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Operating principles of the Kaufman Adaptive Moving Average and dynamic structural trailing stop bands.
        </p>
      </div>

      <div id="ci-kama" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Kaufman Adaptive Moving Average (KAMA)</h2>
        <div className="p-4 rounded-xl border border-sky-500/30 bg-sky-500/5 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-3 h-1 bg-sky-500 rounded-full" />
            <span className="text-xs font-semibold text-sky-500">KAMA Adaptive Curve (Blue Wave Line)</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Engineered by Perry Kaufman, KAMA dynamically modulates its internal smoothing coefficient based on market efficiency. During choppy consolidation, KAMA flattens out to filter market noise and prevent whipsaw signals. When strong directional momentum emerges, KAMA rapidly accelerates to trail price action.
          </p>
        </div>
      </div>

      <div id="ci-trailing" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Dynamic Structural Stop Loss</h2>
        <div className="p-4 rounded-xl border border-orange-500/30 bg-orange-500/5 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-3 h-0.5 border-t-2 border-dashed border-orange-500" />
            <span className="text-xs font-semibold text-orange-500">Structure Trailing Stop (Orange Stepped Dashed Line)</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Calculated dynamically based on recent swing highs, swing lows, and true range volatility. As price progresses favorably making higher highs and higher lows, the trailing stop ratchets upwards in discrete steps, locking in accumulated open profits.
          </p>
        </div>
      </div>

      <div id="ci-synergy" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. KAMA & Trailing Stop Synergy</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          When price trades above the blue KAMA line and the orange trailing stop rests beneath structural support, the market is in a healthy uptrend. If price closes below the orange trailing stop, the algorithm issues an immediate exit signal to protect gains.
        </p>
      </div>
    </article>
  );
};

export const ChartSignalsSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Technical Charts</span>
          <span>/</span>
          <span className="text-foreground">Buy, Sell & Take Profit Signals</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Buy, Sell & Take Profit Signals
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Comprehensive reference guide for geometric markers and score badges overlaid directly onto candlestick charts.
        </p>
      </div>

      <div id="cs-buy-triangle" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Green Upward Triangle & Confluence Score</h2>
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-emerald-500 font-bold text-base">▲ 80pts</span>
            <span className="text-xs font-semibold text-emerald-500">Long Entry Signal</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The upward green triangle indicates an algorithmically confirmed buy setup. The accompanying numerical tag (e.g. 80pts or 65pts) reflects the composite setup score from 0 to 100. Higher scores denote greater mathematical alignment and higher statistical win probability.
          </p>
        </div>
      </div>

      <div id="cs-sell-triangle" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Red Downward Triangle</h2>
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-rose-500 font-bold text-base">▼</span>
            <span className="text-xs font-semibold text-rose-500">Short Entry or Position Exit Signal</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The downward red triangle indicates structural trend breakdown or a short entry confirmation in a verified downtrend. Traders holding long positions should prioritize closing them when this icon appears.
          </p>
        </div>
      </div>

      <div id="cs-take-profit-diamond" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Golden Take-Profit Diamond</h2>
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-amber-500 font-bold text-base">◆</span>
            <span className="text-xs font-semibold text-amber-500">Partial Take-Profit Marker</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The golden-orange diamond appears when price reaches short-term target barriers or strikes dynamic resistance zones. This indicates optimal timing to execute a partial 50% profit-taking action.
          </p>
        </div>
      </div>
    </article>
  );
};

export const ChartExitTiersSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Technical Charts</span>
          <span>/</span>
          <span className="text-foreground">Exit Tiers & Breakeven</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Exit Tiers & Breakeven Management
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Horizontal risk boundaries, breakeven triggers, and the four-tier automated exit engine.
        </p>
      </div>

      <div id="ce-tp1" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Green Dashed Line: 1.5R Take Profit</h2>
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-4 h-0.5 border-t-2 border-dashed border-emerald-500" />
            <span className="text-xs font-semibold text-emerald-500">TP 50% (+1.5R)</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The dashed green line marks the price target where unrealized profit reaches 1.5 times the initial risk distance (1.5R). Reaching this level triggers an automatic 50% scale-out to secure base profit.
          </p>
        </div>
      </div>

      <div id="ce-be" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Orange Dashed Line: Breakeven Stop</h2>
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-4 h-0.5 border-t-2 border-dashed border-amber-500" />
            <span className="text-xs font-semibold text-amber-500">Breakeven (B.E)</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The dashed orange line denotes the breakeven price threshold (including estimated trading fees). Once TP1 is secured, the remaining stop-loss is automatically adjusted to this level, converting the trade into a risk-free position.
          </p>
        </div>
      </div>

      <div id="ce-engine" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Four-Tier Automated Exit Engine</h2>
        <div className="space-y-2">
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Tier 1: Close 50% at 1.5R</span>
            <p className="text-muted-foreground mt-0.5">Locks in realized cash profit upon achieving base risk-reward target.</p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Tier 2: Move Stop-Loss to Breakeven</span>
            <p className="text-muted-foreground mt-0.5">Completely eliminates downside risk for the remaining 50% position.</p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Tier 3: Close Additional 30% at 2.6R</span>
            <p className="text-muted-foreground mt-0.5">Captures substantial upside when trends extend favorably.</p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Tier 4: Trail 20% Runner on Structural Stop</span>
            <p className="text-muted-foreground mt-0.5">Lets remaining capital ride macro trends until structural trend invalidation.</p>
          </div>
        </div>
      </div>
    </article>
  );
};

export const ChartControlsSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Technical Charts</span>
          <span>/</span>
          <span className="text-foreground">Toolbar & System Controls</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Toolbar & System Controls
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Navigating the control bar, timeframe switcher, real-time HUD status metrics, and historical data pagination.
        </p>
      </div>

      <div id="ct-power-button" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. System Master Power Switch</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2">
          <div className="flex items-center gap-2">
            <Power className="w-4 h-4 text-emerald-500" />
            <span className="text-xs font-semibold text-foreground">Master System Toggle</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Toggles real-time streaming connections and background market polling on or off. Disabling this switch halts network requests to conserve bandwidth and guarantee system quiescence when active trading is suspended.
          </p>
        </div>
      </div>

      <div id="ct-timeframes" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Multi-Timeframe Selector</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The terminal provides 6 standard timeframes: 1m, 5m, 15m, 1h, 4h, and 1d. The default quantitative configuration utilizes 5m execution charts paired with 1h macro trend alignment.
        </p>
      </div>

      <div id="ct-hud-metrics" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Trend & Momentum HUD Metrics</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-3">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-foreground">1-Hour Trend Direction Badge</span>
            <p className="text-xs text-muted-foreground">Displays a green upward arrow badge during bullish regimes, red during bearish regimes, and gray during choppy consolidation.</p>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-foreground">Setup Quality Score Tag</span>
            <p className="text-xs text-muted-foreground">Displays current setup quality score (0 to 100) alongside qualitative classification (Strong, Moderate, or Filtered).</p>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-foreground">Real-Time Risk Parameters</span>
            <p className="text-xs text-muted-foreground">Automatically calculates stop-loss, 50% take-profit target, risk-reward ratio, and estimated margin required.</p>
          </div>
        </div>
      </div>

      <div id="ct-history-pan" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. Zoom Slider & Historical Data Pan</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The top-left controls feature a historical data fetch button. Panning or dragging the chart leftward seamlessly streams batches of 1,000 historical bars without interrupting active viewport tracking. The bottom zoom slider supports seamless inspection spanning hours to months of market data.
        </p>
      </div>
    </article>
  );
};

export const ScreenerFiltersSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Radar Screener</span>
          <span>/</span>
          <span className="text-foreground">Market Classification Filters</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Market Classification Filters
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Leveraging radar filters to identify high-probability trading opportunities in real time.
        </p>
      </div>

      <div id="sf-modes" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Market Screener Modes</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">High Score</span>
            <p className="text-xs text-muted-foreground">Prioritizes pairs with Setup scores of 65 points or higher.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Buy Signals</span>
            <p className="text-xs text-muted-foreground">Filters exclusively for tickers currently triggering buy signals.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Take Profit Signals</span>
            <p className="text-xs text-muted-foreground">Highlights pairs that have hit partial profit targets or dynamic barriers.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Top Gainers & Volume</span>
            <p className="text-xs text-muted-foreground">Sorts assets by 24h price percentage change or highest quote volume.</p>
          </div>
        </div>
      </div>

      <div id="sf-search-watchlist" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Search & Watchlist Management</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Quickly search for any asset symbol via the search input, or click the star icon to pin high-priority symbols to your custom watchlist, preserved automatically in browser local storage.
        </p>
      </div>

      <div id="sf-realtime-scan" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Real-Time Scan Frequency</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The radar continuously scans multi-timeframe candle data every 10 to 12 seconds for top market pairs, ensuring instantaneous discovery of emerging breakout setups without manual page refreshes.
        </p>
      </div>
    </article>
  );
};



export const ScreenerScoringSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Radar Screener</span>
          <span>/</span>
          <span className="text-foreground">Opportunity Quality Scoring</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Opportunity Quality Scoring
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Multivariate 0 to 100 quality scoring formula, setup tiering, and asset exit tier tracking.
        </p>
      </div>

      <div id="ss-weights" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. 0 to 100 Scoring Weights Model</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The quantitative setup score assesses the confluence of 4 core algorithmic dimensions:
        </p>

        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/80 text-muted-foreground tabular-nums">
              <tr>
                <th className="py-2.5 px-3.5 font-semibold">Evaluation Component</th>
                <th className="py-2.5 px-3.5 font-semibold">Max Points</th>
                <th className="py-2.5 px-3.5 font-semibold">Fulfillment Standard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">1-Hour Macro Confluence</td>
                <td className="py-2.5 px-3.5 text-emerald-500 font-bold">35 pts</td>
                <td className="py-2.5 px-3.5">Macro higher-timeframe moving averages confirm clear directional trend</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">Price Position vs KAMA</td>
                <td className="py-2.5 px-3.5 text-emerald-500 font-bold">25 pts</td>
                <td className="py-2.5 px-3.5">Price completes healthy pullback to test KAMA adaptive dynamic support</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">RSI Momentum & Divergence</td>
                <td className="py-2.5 px-3.5 text-emerald-500 font-bold">20 pts</td>
                <td className="py-2.5 px-3.5">Momentum emerges from oversold zone with bullish inflection</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">Kaufman ER & Order Flow</td>
                <td className="py-2.5 px-3.5 text-emerald-500 font-bold">20 pts</td>
                <td className="py-2.5 px-3.5">Kaufman ER exceeds 0.35 alongside rising aggressive taker buy volume</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div id="ss-tiers" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Three Opportunity Quality Tiers</h2>
        <div className="space-y-2">
          <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 text-xs">
            <span className="font-semibold text-emerald-500">Strong (80 to 100 points)</span>
            <p className="text-muted-foreground mt-0.5">Satisfies all confluence criteria; optimal for automated bot entry and manual execution.</p>
          </div>
          <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs">
            <span className="font-semibold text-amber-500">Watchlist (65 to 79 points)</span>
            <p className="text-muted-foreground mt-0.5">High potential setup forming; recommended to monitor for subsequent confirmation candle.</p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-muted-foreground">Ignore (Under 65 points)</span>
            <p className="text-muted-foreground mt-0.5">Noisy, choppy, or conflicting market state; algorithm advises standing aside.</p>
          </div>
        </div>
      </div>

      <div id="ss-exit-tier-column" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Asset Exit Tier Column</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The screener displays the current lifecycle exit tier (Tier 0 to Tier 4) for each asset. This provides instantaneous clarity on whether a symbol is freshly triggered (Tier 0), partially scaled out (Tier 1), protected at breakeven (Tier 2), or actively trailing on structural support (Tiers 3 and 4).
        </p>
      </div>
    </article>
  );
};

export const ScreenerConfluenceSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Radar Screener</span>
          <span>/</span>
          <span className="text-foreground">Multi-Timeframe Confluence & Kaufman ER</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Multi-Timeframe Confluence & Kaufman ER
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Mathematical noise reduction and measuring directional price purity across time horizons.
        </p>
      </div>

      <div id="sc-multi-tf" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. 5m & 1h Multi-Timeframe Confluence</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The engine anchors the 1-hour timeframe to identify macro market structure and utilizes the 5-minute timeframe to pinpoint execution timing. Aligning trades with macro momentum significantly boosts long-term expectancy.
        </p>
      </div>

      <div id="sc-kaufman-er" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Kaufman Efficiency Ratio & Market Regime</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Kaufman Efficiency Ratio (ER) calculates the ratio between net price displacement and total path distance traveled over the cycle. Values range between 0.0 and 1.0:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-emerald-500">ER &ge; 0.60</span>
            <p className="text-xs text-muted-foreground">Strong, directional momentum with exceptionally low market noise.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-amber-500">ER &lt; 0.35</span>
            <p className="text-xs text-muted-foreground">Choppy consolidation or erratic bidirectional whipsaws without clear direction.</p>
          </div>
        </div>
      </div>

      <div id="sc-filter-noise" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Choppy Market Noise Filter</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          By factoring Kaufman ER into the scoring algorithm, false breakouts during sideways consolidation are heavily penalized, preventing FOMO top-buying in rangy markets.
        </p>
      </div>
    </article>
  );
};

export const QuantMarketGaugeSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Positions & Control Terminal</span>
          <span>/</span>
          <span className="text-foreground">Market Momentum Gauge & Dynamic TP</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Quant Market Momentum Gauge & Dynamic Take Profit
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Detailed technical reference on the mathematical architecture of the Veltrix Quant Market Gauge, real-time Binance order flow ingestion, and how gauge telemetry modulates system Dynamic Take Profit multipliers.
        </p>
      </div>

      {/* 1. Overview */}
      <div id="qg-intro" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Introducing Veltrix Quant Momentum Gauge</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Unlike traditional retail <em>Fear & Greed</em> indices that suffer from severe lag (updating only once daily based on social media chatter and questionnaires), the <strong>Veltrix Quant Market Gauge</strong> is designed according to quantitative hedge fund standards. It calculates real-time market sentiment on a 15-second scan cycle directly from order fills and candlestick structure across the <strong>TOP 50 Binance Futures pairs</strong>.
        </p>

        {/* Visual Image Embed */}
        <div className="p-4 rounded-2xl border border-border/80 bg-card/60 space-y-2 text-center">
          <img
            src="/index-trading.jpg"
            alt="Veltrix Quant Fear & Greed Index Speedometer"
            className="w-full max-w-sm sm:max-w-md mx-auto rounded-xl border border-border/70 shadow-lg object-contain"
          />
          <p className="text-xs text-muted-foreground tabular-nums">
            Figure: Semi-circular Speedometer Gauge visualizing quantitative market momentum from 0 to 100 points.
          </p>
        </div>
      </div>

      {/* 2. Four Quant Pillars */}
      <div id="qg-pillars" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Four Quant Pillars (0 - 100 Score Calculation)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The composite Gauge score is derived from a multivariate weighted scoring formula:
        </p>

        <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/5 tabular-nums text-xs text-primary font-bold text-center">
          Quant Score (0 - 100) = (0.35 x Kaufman ER) + (0.25 x Top 50 Breadth) + (0.20 x Taker Buy Flow) + (0.20 x 5m/1h Confluence)
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">1. Kaufman Efficiency Ratio (ER)</span>
              <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary tabular-nums font-bold">35% Weight</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Measures <strong>directional smoothness</strong> of price displacement (0.0 to 1.0) per Perry Kaufman's formulation. High ER values confirm smooth trend progression free of anomalous whipsaw wicks.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">2. Market Breadth (Top 50 Breadth)</span>
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 tabular-nums font-bold">25% Weight</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Percentage of the TOP 50 highest-volume Binance Futures contracts currently advancing. When over 70% of the basket advances synchronously, capital expansion across broad markets (Risk-On) is confirmed.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">3. Taker Buy Flow (Order Flow)</span>
              <span className="text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 tabular-nums font-bold">20% Weight</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Ratio of aggressive <strong>Market Buy volume</strong> to Market Sell volume, directly mirroring institutional accumulation urgency vs. liquidation pressure.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">4. Multi-Timeframe Confluence (5m + 1h)</span>
              <span className="text-xs px-2 py-0.5 rounded bg-purple-500/10 text-purple-500 tabular-nums font-bold">20% Weight</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Harmonic alignment between the 5-minute tactical execution cycle and 1-hour structural trend across market anchors (BTC, ETH, SOL).
            </p>
          </div>
        </div>
      </div>

      {/* 3. Four Market Zones */}
      <div id="qg-zones" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Four Market Zones & Metric Definitions</h2>
        
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/80 text-muted-foreground tabular-nums">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Score Range</th>
                <th className="py-2.5 px-3 font-semibold">Market Regime</th>
                <th className="py-2.5 px-3 font-semibold">Identifying Characteristics</th>
                <th className="py-2.5 px-3 font-semibold">Optimal Strategy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
              <tr className="hover:bg-muted/30">
                <td className="py-2.5 px-3 font-bold text-rose-500">0 - 25</td>
                <td className="py-2.5 px-3 font-semibold text-foreground">Extreme Fear / Capitulation</td>
                <td className="py-2.5 px-3">Aggressive broad sell-off, Taker Buy &lt; 25%, heavy liquidation flow.</td>
                <td className="py-2.5 px-3 text-rose-400">Prioritize breakdown Shorts or sit in cash to preserve capital.</td>
              </tr>
              <tr className="hover:bg-muted/30">
                <td className="py-2.5 px-3 font-bold text-amber-500">26 - 49</td>
                <td className="py-2.5 px-3 font-semibold text-foreground">Choppy / Neutral Consolidation</td>
                <td className="py-2.5 px-3">Kaufman ER &lt; 0.25, bidirectional wick chop, divergent sector flow.</td>
                <td className="py-2.5 px-3 text-amber-400">Scalping mode, narrow TP bounds, early breakeven stop ratcheting.</td>
              </tr>
              <tr className="hover:bg-muted/30">
                <td className="py-2.5 px-3 font-bold text-lime-500">50 - 74</td>
                <td className="py-2.5 px-3 font-semibold text-foreground">Bullish Trend Momentum</td>
                <td className="py-2.5 px-3">&gt; 60% pairs advancing, ER &gt; 0.50, steady volume expansion.</td>
                <td className="py-2.5 px-3 text-lime-400">Trend following Long execution, standard 1:2 R:R profit targets.</td>
              </tr>
              <tr className="hover:bg-muted/30">
                <td className="py-2.5 px-3 font-bold text-emerald-400">75 - 100</td>
                <td className="py-2.5 px-3 font-semibold text-foreground">Super Bullish Mania</td>
                <td className="py-2.5 px-3">&gt; 80% pairs surging, Taker Buy &gt; 65%, aggressive retail and fund FOMO.</td>
                <td className="py-2.5 px-3 text-emerald-400">Expand TP targets to maximum (3.0x), engage Trailing Stop for full run!</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Dynamic Take Profit Multiplier */}
      <div id="qg-dynamic-tp" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. Impact on Dynamic Take Profit Multiplier</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The <strong>Dynamic Take Profit Multiplier</strong> (displayed beneath the speedometer needle: <code>1.0x</code>, <code>1.8x</code>, <code>3.0x</code>) algorithmically scales target profit distances:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1">
            <span className="text-xs font-bold text-amber-500">1.0x Multiplier (Safe Scalp TP)</span>
            <p className="text-xs text-muted-foreground">
              Applied during choppy or fearful regimes. TP distance compresses to <strong>1.0% - 1.4% price move (~+20% to +28% ROI)</strong> to capture profits quickly before reversal.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-lime-500/30 bg-lime-500/5 space-y-1">
            <span className="text-xs font-bold text-lime-500">1.8x Multiplier (Standard Trend TP)</span>
            <p className="text-xs text-muted-foreground">
              Applied during verified bullish momentum. TP target calibrated to <strong>1.5% - 2.2% price move (~+30% to +44% ROI)</strong> matching standard 1:2 R:R.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1">
            <span className="text-xs font-bold text-emerald-400">3.0x Multiplier (Extended Trend Runner)</span>
            <p className="text-xs text-muted-foreground">
              Applied during mania breakout surges. Expands TP to <strong>2.5% - 4.0% price move (~+50% to +80% ROI)</strong> combined with breakeven stops to maximize trend capture.
            </p>
          </div>
        </div>
      </div>

      {/* 5. Comprehensive Impact on Bot Logic */}
      <div id="qg-logic-impact" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">5. Comprehensive Impact on Bot Entry & Risk Logic</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2.5 text-xs text-muted-foreground leading-relaxed">
          <div className="flex items-start gap-2">
            <span className="font-bold text-primary tabular-nums">• 1. Automatic Regime Switching (Scalping vs. Swing):</span>
            <span>When the gauge enters Choppy territory (&lt; 50 pts), the bot automatically shifts to defensive scalping, tightening stops and closing trades promptly.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-primary tabular-nums">• 2. False Breakout Rejection (Bull Trap Filter):</span>
            <span>Even if an individual token exhibits high technical scores, if the broad market gauge registers Extreme Fear, the entry threshold is automatically elevated to reject bull traps.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-bold text-primary tabular-nums">• 3. Unified 1-Click Order Synchronization:</span>
            <span>On the manual order card, suggested Take Profit targets (TP1, TP2, TP3) dynamically update in real time based on gauge telemetry.</span>
          </div>
        </div>
      </div>
    </article>
  );
};

export const TrackerAccountSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Positions & Control Terminal</span>
          <span>/</span>
          <span className="text-foreground">Account Metrics & Kill Switch</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Account Metrics & Emergency Kill Switch
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Managing wallet balances, tracking unrealized PnL, and emergency capital defense during severe volatility shocks.
        </p>
      </div>

      <div id="ta-metrics" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Four Essential Account Metrics</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Wallet Balance</span>
            <p className="text-xs text-muted-foreground">Total equity present in your Binance Futures contract wallet.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Available Margin</span>
            <p className="text-xs text-muted-foreground">Uncommitted capital available for initiating new position brackets.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Unrealized PnL</span>
            <p className="text-xs text-muted-foreground">Aggregated mark-to-market floating profit or loss across all open positions.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Win Rate</span>
            <p className="text-xs text-muted-foreground">Historical percentage of profitable closed positions relative to total completed trades.</p>
          </div>
        </div>
      </div>

      <div id="ta-kill-switch" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Emergency Master Kill Switch</h2>
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 text-xs space-y-2">
          <div className="flex items-center gap-2 font-semibold text-rose-500">
            <AlertTriangle className="w-4 h-4" />
            <span>Emergency Kill Switch</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            During black swan events or unforeseen exogenous market shocks, activating the Emergency Kill Switch transmits market cancel-all orders across all open positions and cancels all pending brackets on the exchange in under 1 second.
          </p>
        </div>
      </div>

      <div id="ta-sync-status" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Exchange Data Synchronization</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The terminal synchronizes balances and position telemetry with the exchange every 5 seconds while active, guaranteeing accurate reconciliation with live broker balances.
        </p>
      </div>
    </article>
  );
};

export const TrackerOrderPlacementSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Positions & Control Terminal</span>
          <span>/</span>
          <span className="text-foreground">One-Click Bracket Orders</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          One-Click Bracket Orders & Capital Protection
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Intelligent order dispatch architecture featuring pre-calculated stop-loss and take-profit triggers.
        </p>
      </div>

      <div id="to-bracket" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. One-Click Bracket Order (TP & SL)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Rather than manually placing a market order and subsequently entering individual conditional stops, the terminal dispatches a coordinated bracket: a single click submits entry, structural capital defense stop, and staged take-profit targets simultaneously.
        </p>
      </div>

      <div id="to-inputs" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Leverage Selection & Margin Input</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs">
          <div className="flex items-center justify-between border-b border-border/40 pb-2">
            <span className="text-foreground font-semibold">Leverage Tier</span>
            <span className="tabular-nums text-muted-foreground">1x to 50x (Recommended: 5x to 15x)</span>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-foreground font-semibold">Allocated Margin</span>
            <span className="tabular-nums text-muted-foreground">Specific USDT capital allocated to this position</span>
          </div>
        </div>
      </div>

      <div id="to-auto-calc" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Automated Entry & Exit Calculation</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Based on current asset price and true range volatility, the engine calculates optimal structural stop placements at recent swing support and determines the corresponding 1.5R target, systematically removing human guesswork.
        </p>
      </div>
    </article>
  );
};

export const TrackerActivePositionsSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Positions & Control Terminal</span>
          <span>/</span>
          <span className="text-foreground">Active Positions Manager</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Active Positions Manager
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Inspecting active futures contracts, margin ratios, liquidation distances, and market-close execution.
        </p>
      </div>

      <div id="tp-table-cols" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Open Positions Table Metrics</h2>
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/80 text-muted-foreground tabular-nums">
              <tr>
                <th className="py-2.5 px-3.5 font-semibold">Column</th>
                <th className="py-2.5 px-3.5 font-semibold">Definition</th>
                <th className="py-2.5 px-3.5 font-semibold">Risk Consideration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">Symbol & Side</td>
                <td className="py-2.5 px-3.5">Contract pair and directional bias (Long or Short)</td>
                <td className="py-2.5 px-3.5">Green for Long, red for Short</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">Position Size</td>
                <td className="py-2.5 px-3.5">Total open contract quantity held</td>
                <td className="py-2.5 px-3.5">Multiplied by chosen leverage multiplier</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">Entry Price</td>
                <td className="py-2.5 px-3.5">Average filled execution price of position</td>
                <td className="py-2.5 px-3.5">Basis for profit and loss accounting</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">Mark Price</td>
                <td className="py-2.5 px-3.5">Exchange fair mark reference price</td>
                <td className="py-2.5 px-3.5">Used for triggering conditional stops</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">Liquidation Price</td>
                <td className="py-2.5 px-3.5">Price threshold triggering forced exchange liquidation</td>
                <td className="py-2.5 px-3.5 text-rose-500">Always maintain wide structural safety cushion</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-foreground">PnL & ROE</td>
                <td className="py-2.5 px-3.5">Net profit in USD and percentage return on margin</td>
                <td className="py-2.5 px-3.5">Updated in real time via live WebSocket streams</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div id="tp-close-position" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Instant Market Close Action</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Each position row includes a rapid close button. Clicking this button immediately dispatches an opposing market order to liquidate the full position quantity at prevailing exchange liquidity.
        </p>
      </div>

      <div id="tp-risk-ratio" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Margin Ratio & Liquidation Price Control</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Because algorithmic stop-loss thresholds are anchored to price structure, positions are proactively closed well before market prices can approach liquidation levels, guaranteeing absolute preservation of account capital.
        </p>
      </div>
    </article>
  );
};

export const TrackerBotAutomationSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Positions & Control Terminal</span>
          <span>/</span>
          <span className="text-foreground">Bot Automation & Equity Growth</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Bot Automation & Equity Growth
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Configuring autonomous 24/7 scanning and disciplined quantitative trade execution.
        </p>
      </div>

      <div id="tb-switch" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Bot Automation Activation Toggle</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-emerald-500" />
            <span className="text-xs font-semibold text-foreground">Autonomous Execution Mode</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Activating the bot switch in the terminal header runs continuous background scanning across prioritized pairs. The bot enters trades only when all quantitative criteria are strictly satisfied.
          </p>
        </div>
      </div>

      <div id="tb-rules" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Position Entry Rules & Safety Thresholds</h2>
        <div className="space-y-2">
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Rule 1: Qualified Setup Score</span>
            <p className="text-muted-foreground mt-0.5">Asset setup score must meet or exceed user-defined threshold (default: &ge; 80 points).</p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Rule 2: Max Position Capacity</span>
            <p className="text-muted-foreground mt-0.5">Total concurrent active positions cannot exceed maximum allowed limit (default: max 3 positions).</p>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
            <span className="font-semibold text-foreground">Rule 3: Deduplication Constraint</span>
            <p className="text-muted-foreground mt-0.5">Will never open duplicate positions for symbols with existing active trades or pending orders.</p>
          </div>
        </div>
      </div>

      <div id="tb-logs-equity" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Bot Activity Log & Equity Growth Curve</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Every scan iteration, filter evaluation, score calculation, and order submission is captured in the Bot Activity Log tab. The Equity Curve tab graphs real-time account net worth trajectory for continuous strategy evaluation.
        </p>
      </div>
    </article>
  );
};



export const StrategyCatalogSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Strategy Lab & AI Reflections</span>
          <span>/</span>
          <span className="text-foreground">Quantitative Strategy Catalog</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Quantitative Strategy Catalog
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Knowledge base of 6 core quantitative strategies complete with mathematical formulations, entry triggers, and risk management parameters.
        </p>
      </div>

      <div id="st-core-strats" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Six Core Quantitative Strategies</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Strategy Lab does not rely on naive, isolated technical indicators. It synthesizes multi-factor mathematics: Kaufman Efficiency Ratio (ER), Bollinger Z-Score statistical dispersion, Taker Order Flow, and multi-timeframe candle structure (5m tactical execution combined with 1h macro confirmation).
        </p>
      </div>

      <div id="st-kama-pullback" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. STRAT-001: KAMA Adaptive Trend Pullback</h2>
        <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-primary text-sm tabular-nums">Kaufman Efficiency Ratio (ER &ge; 0.60)</span>
            <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary tabular-nums font-semibold text-2xs">Strong Trend</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            Deploys when the market prints a decisive directional wave. Rather than chasing extended highs or lows, the engine waits for a shallow pullback to test the dynamic support or resistance of the KAMA band.
          </p>
          <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 tabular-nums text-xs space-y-1 text-muted-foreground">
            <div>• <b>ER Formula:</b> ER = |Price(t) - Price(t-N)| / Sum(|Price(i) - Price(i-1)|)</div>
            <div>• <b>Entry Trigger:</b> Price tests KAMA envelope and prints a structural rejection candle in trend direction</div>
            <div>• <b>Stop Loss (SL):</b> Anchored below the nearest structural swing point at 1.5x ATR distance</div>
            <div>• <b>Take Profit (TP):</b> Dynamically scaled via TP Multiplier (ranging from 1.8x to 2.5x)</div>
          </div>
        </div>
      </div>

      <div id="st-liquidity-sweep" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. STRAT-002: Institutional Liquidity Sweep & Reversal</h2>
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-500 text-sm tabular-nums">Liquidity Stop-Hunt & Absorption</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-500 tabular-nums font-semibold text-2xs">Order Flow Reversal</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            Exploits market-maker behavior when institutional liquidity sweeps beyond key 20-period swing highs or lows to trigger retail stops, promptly absorbs book liquidity, and forcefully reverses.
          </p>
          <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 tabular-nums text-xs space-y-1 text-muted-foreground">
            <div>• <b>Visual Signature:</b> Extended rejection wick (wick &gt; 50% candle range) piercing key structural pivots</div>
            <div>• <b>Volume Verification:</b> Taker Buy/Sell volume surge exceeding 1.5x rolling average</div>
            <div>• <b>Entry Execution:</b> Enter counter-trend immediately upon candle close back inside the pivot boundary</div>
          </div>
        </div>
      </div>

      <div id="st-mean-reversion" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. STRAT-004: Z-Score Statistical Mean Reversion</h2>
        <div className="p-4 rounded-xl border border-cyan-500/30 bg-cyan-500/5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-cyan-500 text-sm tabular-nums">Bollinger Z-Score & RSI Divergence Reversion</span>
            <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-500 tabular-nums font-semibold text-2xs">Range Consolidation (ER &lt; 0.35)</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            When markets settle into choppy consolidation devoid of directional trend (Kaufman ER &lt; 0.35), prices exhibit strong mean-reverting statistical tendencies around their fair-value equilibrium.
          </p>
          <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 tabular-nums text-xs space-y-1 text-muted-foreground">
            <div>• <b>Standard Deviation:</b> Z-Score = (Price(t) - SMA20) / Standard Deviation &sigma;</div>
            <div>• <b>Trigger Condition:</b> |Z-Score| &ge; 2.0 (price dislocated &ge; 2 standard deviations) with RSI momentum divergence</div>
            <div>• <b>Take Profit Target:</b> Median mean value of 20-period moving average SMA(20)</div>
          </div>
        </div>
      </div>

      <div id="st-triple-barrier" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">5. STRAT-006: Triple Barrier Dynamic Sizing & Circuit Breaker</h2>
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-rose-500 text-sm tabular-nums">López de Prado Triple Barrier & Automated Circuit Breaker</span>
            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-500 tabular-nums font-semibold text-2xs">Institutional Risk Control</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            Every trade is encapsulated within three inviolable risk boundaries:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 tabular-nums text-xs">
            <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 space-y-1">
              <b className="text-emerald-500">1. Upper TP Barrier</b>
              <p className="text-muted-foreground text-2xs">Multi-tier adaptive profit taking (TP1, TP2, TP3) scaled to market regime.</p>
            </div>
            <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 space-y-1">
              <b className="text-rose-500">2. Lower SL Barrier</b>
              <p className="text-muted-foreground text-2xs">Strict structural risk defense based on true range ATR, preventing unhedged drawdown.</p>
            </div>
            <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 space-y-1">
              <b className="text-amber-500">3. Vertical Time Barrier</b>
              <p className="text-muted-foreground text-2xs">Maximum duration horizon (45-60m). Auto-liquidates on timeout to recycle capital velocity.</p>
            </div>
          </div>
          <p className="text-muted-foreground leading-relaxed pt-1">
            <b>Circuit Breaker Mechanism:</b> Should the portfolio experience 3 consecutive stop-outs, the circuit breaker automatically halts bot entries for 30 minutes, insulating the portfolio against unexpected market shocks.
          </p>
        </div>
      </div>
    </article>
  );
};

export const StrategyLiveReasoningSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Strategy Lab & AI Reflections</span>
          <span>/</span>
          <span className="text-foreground">Real-Time AI Reasoning Stream</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Real-Time AI Reasoning Stream
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Monitor real-time quantitative reasoning feeds, multi-factor metrics, and second-by-second AI trade evaluations.
        </p>
      </div>

      <div id="sr-ai-engine" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. AI Scanner Real-Time Reasoning Engine</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Every 10 seconds, the Quant Engine automatically evaluates the TOP 100 highest-volume Binance Futures contracts (Quote Volume &gt; $500,000). The system ingests 5-minute tactical candles alongside 1-hour macro candles to construct an exhaustive opportunity evaluation.
        </p>
        <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5 text-xs tabular-nums">
          <div className="text-primary font-bold">Automated Scanner Pipeline (10s Cycle):</div>
          <div className="text-muted-foreground leading-relaxed">
            1. Fetch Real-time Klines (5m Primary + 1h Higher Timeframe) &rarr;<br />
            2. Evaluate Multi-Strategy Rules (KAMA, Liquidity Sweep, Mean Reversion) &rarr;<br />
            3. Compute Telemetry Vector (Regime, Kaufman ER, Breadth, Taker Buy, Setup Score) &rarr;<br />
            4. Dispatch Live Reasoning Event to Strategy Lab Store &rarr;<br />
            5. Filter Decision: Check Min Setup Score &amp; Portfolio Correlation Guard.
          </div>
        </div>
      </div>

      <div id="sr-market-regime" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Four Quant Metric Layers &amp; Regime Classification</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
            <span className="font-bold text-foreground tabular-nums">Layer 1: Market Regime</span>
            <p className="text-muted-foreground">Distinguishes 4 regimes: Bullish Trend, Bearish Trend, Liquidity Sweep, and Choppy Sideway Consolidation.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
            <span className="font-bold text-foreground tabular-nums">Layer 2: Kaufman ER Metric (0.0 - 1.0)</span>
            <p className="text-muted-foreground">Calculates trend displacement purity: values approaching 1.0 indicate clean trends; values near 0.0 denote noisy whipsaws unsuitable for trend trading.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
            <span className="font-bold text-foreground tabular-nums">Layer 3: Market Breadth &amp; Taker Buy Flow</span>
            <p className="text-muted-foreground">Market Breadth tracks the percentage of Top 50 pairs advancing, while Taker Buy Flow gauges aggressive market orders relative to sell-offs.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
            <span className="font-bold text-foreground tabular-nums">Layer 4: Composite Setup Score (0 - 100)</span>
            <p className="text-muted-foreground">Synthesized confidence score directly evaluated against your configured Minimum Setup Score threshold in Settings.</p>
          </div>
        </div>
      </div>

      <div id="sr-signals-stream" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Live Reasoning Stream Per Pair</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Inside the Live Reasoning view of Strategy Lab, evaluated tickers display real-time status badges, calculated scores, and explicit quantitative explanations:
        </p>
        <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 tabular-nums text-xs space-y-2">
          <div className="flex items-center justify-between pb-1 border-b border-border/40">
            <span className="font-bold text-foreground">[UNIUSDT] LONG • Score: 85/100 • Confidence: 0.85</span>
            <span className="text-emerald-500 font-semibold">BUY Signal (LONG)</span>
          </div>
          <p className="text-muted-foreground text-xs">
            Rationale: Confluent 1h Bullish trend | Kaufman ER 0.72 confirms directional smoothness | Price tests KAMA(10) support printing Bullish Pinbar | Taker Buy Flow dominant at 68%.
          </p>
        </div>
      </div>

      <div id="sr-decision-logic" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. Position Entry vs. Rejection Logic</h2>
        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
            <b className="text-emerald-500 tabular-nums">ENTRY EXECUTION RULE:</b>
            <p className="text-muted-foreground mt-0.5">Setup Score &ge; Min Score threshold (e.g. &ge; 50pts) AND BUY or SELL signal verified AND total active positions &lt; maxOpenPositions.</p>
          </div>
          <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
            <b className="text-amber-500 tabular-nums">Portfolio Correlation Guard:</b>
            <p className="text-muted-foreground mt-0.5">Enforces that no more than 60% of open positions share the same directional bias (LONG or SHORT), preventing correlated liquidation traps during Bitcoin volatility spikes.</p>
          </div>
        </div>
      </div>
    </article>
  );
};

export const StrategyReflectionsSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Strategy Lab & AI Reflections</span>
          <span>/</span>
          <span className="text-foreground">Post-Trade AI Reflections Log</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Post-Trade AI Reflections & Autopsy
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Single-line terminal logs, exit barrier classifications, and automated 5-step MCP AI post-mortem diagnostic workflow.
        </p>
      </div>

      <div id="sf-terminal-log" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Closed Trades Terminal Log (Single-Line Log)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          In Strategy Lab, every closed trade is compressed into an institutional single-line telemetry log for high-density auditing:
        </p>
        <div className="p-3 rounded-xl border border-border/80 bg-[#090d13] text-[#7ee787] tabular-nums text-xs overflow-x-auto">
          [2026-08-31 12:34:41] #1 BTRUSDT | SHORT 20x | In: $0.14987 -&gt; Out: $0.14845 | PnL: +$18.88 (+18.88% ROI) | Dur: 46m | Barrier: [UPPER_TP] SCALPING_TARGET_HIT | Regime: EXTREME_FEAR (16) | Breadth: 20% | TakerBuy: 15% | ER: 0.09 | RSI: 42 | ZScore: -2.1 | SL: $0.1510 | TP1: $0.1480
        </div>
      </div>

      <div id="sf-barrier-types" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Exit Barrier Classifications (Barrier Hit Types)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The engine categorizes every trade closure into standard barrier triggers:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1">
            <span className="font-bold text-emerald-500 tabular-nums">UPPER_BARRIER_TP</span>
            <p className="text-muted-foreground">Take-profit objective fulfilled via standard target or dynamic trailing barrier.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-1">
            <span className="font-bold text-rose-500 tabular-nums">LOWER_BARRIER_SL</span>
            <p className="text-muted-foreground">Structural stop-loss executed cleanly to prevent further drawdown.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1">
            <span className="font-bold text-amber-500 tabular-nums">VERTICAL_TIMEOUT</span>
            <p className="text-muted-foreground">Maximum trade duration elapsed without target reach; liquidated to release capital.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-purple-500/30 bg-purple-500/5 space-y-1">
            <span className="font-bold text-purple-500 tabular-nums">CIRCUIT_BREAKER_SL</span>
            <p className="text-muted-foreground">Automated portfolio circuit breaker triggered after consecutive stop-outs.</p>
          </div>
        </div>
      </div>

      <div id="sf-mcp-engine" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. AI Post-Mortem Engine &amp; MCP Protocol</h2>
        <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-primary text-sm">
            <Sparkles className="w-4 h-4 animate-pulse" />
            <span>Post-Mortem Trade Attribution via Model Context Protocol (MCP)</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            Unlike retail dashboards that merely count wins and losses, the Strategy Lab AI acts as an independent forensic auditor: diagnosing losing trades down to root causes, measuring parameter drift, and delivering actionable optimization recommendations.
          </p>
          <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1 tabular-nums text-xs">
            <div className="text-foreground font-bold">• ADVISORY-ONLY Safety Principle:</div>
            <div className="text-muted-foreground">AI reports are strictly advisory. The AI NEVER modifies source code independently, NEVER alters live bot configurations unprompted, and NEVER places orders directly.</div>
            <div className="text-foreground font-bold pt-1">• scrub_secrets Security Protocol:</div>
            <div className="text-muted-foreground">All sensitive credentials including Binance API keys, secret tokens, and private headers are automatically sanitized before analysis.</div>
          </div>
        </div>
      </div>

      <div id="sf-five-steps" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. Five-Step Automated Quant Autopsy Workflow</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Clicking <b>"AI Analysis (MCP)"</b> across any trade scope (All, Losses Only, or Selected) initiates a 5-step automated workflow:
        </p>
        <div className="space-y-2 text-xs tabular-nums">
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">1</span>
            <div>
              <b className="text-foreground">Freeze Immutable Data Snapshot:</b>
              <p className="text-muted-foreground text-xs font-sans mt-0.5">Archives raw trades into an immutable <code>snapshot_&lt;run_id&gt;.json</code> in <code>backend/data/issues/snapshots/</code> for auditability.</p>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">2</span>
            <div>
              <b className="text-foreground">Load Strategy Knowledge Base:</b>
              <p className="text-muted-foreground text-xs font-sans mt-0.5">Loads all SL/TP rules, Kaufman ER parameters, and exit logic from <code>backend/data/knowledge_base/</code>.</p>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">3</span>
            <div>
              <b className="text-foreground">AI Root Cause Attribution:</b>
              <p className="text-muted-foreground text-xs font-sans mt-0.5">Distinguishes between isolated market friction (<code>SINGLE_TRADE_NOISE</code>) and fundamental algorithmic flaws (<code>SYSTEMIC</code>).</p>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">4</span>
            <div>
              <b className="text-foreground">Strict Pydantic Schema Validation:</b>
              <p className="text-muted-foreground text-xs font-sans mt-0.5">Validates mathematical integrity of quantitative proofs and proposed parameter adjustments.</p>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">5</span>
            <div>
              <b className="text-foreground">Compile &amp; Export Standard 10-Part Markdown Report:</b>
              <p className="text-muted-foreground text-xs font-sans mt-0.5">Renders <code>issue_YYYYMMDD_HHMMSS_&lt;run_id&gt;.md</code> directly in the UI with instant download and clipboard export.</p>
            </div>
          </div>
        </div>
      </div>

      <div id="sf-safety-storage" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">5. Markdown File Storage &amp; Advisory Safety Principle</h2>
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs">
          <div className="font-bold text-foreground">Local Physical Storage Directory:</div>
          <div className="p-2.5 rounded-lg bg-muted/40 tabular-nums text-xs text-primary">
            backend/data/issues/
          </div>
          <p className="text-muted-foreground leading-relaxed">
            This folder contains generated <code>issue_*.md</code> reports, the <code>snapshots/</code> raw data archive, and the <code>runs_ledger.jsonl</code> ledger. Click <b>"Report History"</b> in the Strategy Lab toolbar to review past reports anytime.
          </p>
        </div>
      </div>
    </article>
  );
};

export const SettingsBinanceApiSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>System Settings</span>
          <span>/</span>
          <span className="text-foreground">Exchange API Connectivity (Testnet & Live)</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Exchange API Connectivity (Testnet & Live)
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Configure independent API key pairs for testnet simulation and live production trading.
        </p>
      </div>

      <div id="sb-dual-env" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Dual Independent Testnet & Live Environments</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Testnet Environment</span>
            <p className="text-xs text-muted-foreground">Dedicated sandbox for risk-free strategy verification, feature testing, and bot calibration.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Live Mainnet Environment</span>
            <p className="text-xs text-muted-foreground">Connects directly to your live Binance Futures contract wallet for real capital execution.</p>
          </div>
        </div>
      </div>

      <div id="sb-keys-input" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. API Key Entry & Connectivity Testing</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Inside the Settings panel, enter your API Key and Secret Key into the respective fields, then click Test Connection. The system dispatches an authentication ping to the broker and returns connectivity and account permission status.
        </p>
      </div>

      <div id="sb-no-withdraw" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Security Policy: No Withdrawal Permissions</h2>
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-xs space-y-2">
          <div className="flex items-center gap-2 font-semibold text-emerald-500">
            <ShieldCheck className="w-4 h-4" />
            <span>Absolute Asset Protection</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            When creating Binance API keys, enable only Read Info and Enable Futures trading permissions. Never enable Enable Withdrawals or Universal Transfer permissions.
          </p>
        </div>
      </div>
    </article>
  );
};

export const SettingsLlmAiSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>System Settings</span>
          <span>/</span>
          <span className="text-foreground">AI & LLM Model Settings</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          AI & LLM Model Settings
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Select AI inference providers, choose model presets, and calibrate temperature and reasoning parameters.
        </p>
      </div>

      <div id="sl-providers" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Four Artificial Intelligence Providers</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Google Gemini</span>
            <p className="text-xs text-muted-foreground">Ultra-fast inference, optimized for high-frequency streaming data ingestion.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">OpenAI</span>
            <p className="text-xs text-muted-foreground">Industry-standard foundational models with rigorous multi-step reasoning capabilities.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">DeepSeek AI</span>
            <p className="text-xs text-muted-foreground">Deep mathematical reasoning model delivering cost-effective quantitative analysis.</p>
          </div>
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
            <span className="text-xs font-semibold text-foreground">Anthropic Claude</span>
            <p className="text-xs text-muted-foreground">Nuanced analytical writing, articulate logic, and extensive context comprehension.</p>
          </div>
        </div>
      </div>

      <div id="sl-model-presets" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Recommended Models by Use Case</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The settings panel provides pre-configured model presets, enabling one-click selection of optimal models tailored to your analysis requirements.
        </p>
      </div>

      <div id="sl-params" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Temperature, Timeout & Reasoning Depth Tuning</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Users can calibrate Temperature (recommended: 0.2 for deterministic, consistent quantitative deductions), maximum Timeout thresholds, and reasoning depth levels (Low, Medium, High).
        </p>
      </div>
    </article>
  );
};

export const SettingsRiskBotSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>System Settings</span>
          <span>/</span>
          <span className="text-foreground">Risk Management & Bot Automation</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Risk Management & Bot Automation
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Set margin allocations, position capacity limits, and quality score thresholds to control risk exposure.
        </p>
      </div>

      <div id="srb-capital-trade" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Capital Margin Allocation Per Trade</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Configures the maximum USDT margin the bot is authorized to allocate per individual trade (e.g. 50 USDT). Fixed margin allocation ensures isolated risk accounting per position.
        </p>
      </div>

      <div id="srb-max-positions" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Maximum Concurrent Open Positions</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Defines the maximum concurrent open contract positions permitted (e.g. max 3 positions). Once this ceiling is reached, the bot automatically suppresses further entries until an active trade is closed.
        </p>
      </div>

      <div id="srb-min-score" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Minimum Quality Score Threshold for Bot</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Calibrates the required Setup Quality filter threshold (default: 80 points). Only trading setups matching or exceeding this threshold trigger automated bot order placement.
        </p>
      </div>
    </article>
  );
};

export const SettingsProfileThemeSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>System Settings</span>
          <span>/</span>
          <span className="text-foreground">Profile & Visual Theme Customization</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Profile & Visual Theme Customization
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Customize your display name, audio signal alerts, and light or dark visual presentation modes.
        </p>
      </div>

      <div id="sp-name-sound" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Display Identifier & Audio Alert Signals</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Set a unique display name for your terminal session and enable audible alert chimes to receive instantaneous notifications whenever new high-probability trade signals materialize.
        </p>
      </div>

      <div id="sp-dark-light" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Dark & Light Theme Modes</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          The terminal provides two polished visual themes: dark mode to minimize eye fatigue during night monitoring, and light mode for high-contrast clarity in daylight environments.
        </p>
      </div>

      <div id="sp-storage-sync" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Secure Browser Local Storage Architecture</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          All personal configuration preferences are preserved directly in your browser local storage, ensuring your customized workspace persists across terminal reloads.
        </p>
      </div>
    </article>
  );
};

export const SquareOverviewSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Binance Square Studio & Auto-Pilot</span>
          <span>/</span>
          <span className="text-foreground">Studio Overview</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Binance Square Studio Overview (Dual-Mode Publishing Engine)
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          An institutional-grade crypto publishing terminal with rigorous data grounding, supporting direct API publishing to Binance Square OpenAPI and Rich-Text HTML formatting.
        </p>
      </div>

      <div id="so-dual-mode" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Dual Studio Architecture: Trading Signals vs In-Depth News</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          To satisfy the distinct content requirements of crypto traders and professional KOLs, the Studio is divided into <strong>two segregated, specialized workspaces</strong>:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-2">
            <span className="text-xs font-bold text-blue-500 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              MODE 1: TRADING SIGNALS STUDIO
            </span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tailored for concise, high-conviction Futures derivative setups. Live market prices, Entry zones, 3-tier Take Profit targets (TP1/TP2/TP3), Stop Loss (SL), and technical indicators (RSI, MACD, Bollinger Bands) are fetched 100% in real-time from Binance Live Klines. Supports both <strong>Manual Review</strong> and automated <strong>Auto-Pilot</strong> publishing.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
            <span className="text-xs font-bold text-emerald-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              MODE 2: IN-DEPTH NEWS STUDIO
            </span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Designed for institutional macro analysis reports (~<strong>2,500 words</strong>). Automatically ingests articles from 6 global tier-1 financial outlets (CoinDesk, Cointelegraph, The Block, Decrypt, DefiLlama, Binance Official), scraping raw source markdown to eliminate hallucinations and attributing citations with full transparency. This mode is strictly <strong>100% Manual Review</strong>.
            </p>
          </div>
        </div>
      </div>

      <div id="so-signals-mode" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Trading Signals Studio Mode</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Trading Signals Studio features automated radar scanning across the TOP 100 Binance Futures pairs. Each signal setup provides:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li><strong>Quantitative Setup Scoring (0 – 100 pts)</strong>: Evaluated across multi-timeframe trend alignment, Kaufman Efficiency Ratio (KER), and RSI/MACD momentum.</li>
          <li><strong>Actionable Entry Range</strong>: Practical limit/market entry brackets, automatically formatted and rounded for major assets ($BTC, $ETH, $BNB).</li>
          <li><strong>3-Tier Exit Trajectory</strong>: TP1 (close 50%, move SL to breakeven) ➔ TP2 (close 30%) ➔ TP3 (trailing remaining 20% for trend runners).</li>
          <li><strong>Flexible Stop Loss Rules</strong>: Configurable between Fixed SL % (e.g. 5%) or randomized fuzzing (3% – 7%) to safeguard against predatory liquidity sweeps at psychological levels.</li>
        </ul>
      </div>

      <div id="so-news-mode" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Institutional In-Depth News Studio Mode</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Engineered to match research publication standards of tier-1 institutional crypto funds:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li><strong>Multi-Source Event Clustering</strong>: Merges multiple independent news reports covering the same event into a cohesive, cross-referenced dossier.</li>
          <li><strong>Verification Badges</strong>: Displays clear validation status including <em>Cross-Verified (&gt;= 2 independent outlets)</em>, <em>Official Source (Binance Announcement)</em>, or <em>Conflicting Reports</em> if data discrepancies arise.</li>
          <li><strong>Round-Robin Topic Interleaving</strong>: Rotates through 8 market sectors (Bitcoin Macro, AI Agents, Derivatives, DeFi RWA, Layer 2, Security & Exploits...) to ensure feed diversity without monotonous repetition.</li>
        </ul>
      </div>
    </article>
  );
};

export const SquareAutopilotVsManualSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Binance Square Studio & Auto-Pilot</span>
          <span>/</span>
          <span className="text-foreground">Manual Review vs Auto-Pilot</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Operational Modes: Manual Review vs Auto-Pilot Daemon
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          A definitive comparison of operating models, execution workflows, and editorial authority between manual and automated publishing.
        </p>
      </div>

      <div id="sam-manual-review" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Manual Review: Human-in-the-Loop Sovereign Control</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          In Manual Review mode (the default), the trader acts as the <strong>Chief Editor (Human-in-the-Loop)</strong>:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li><strong>Editable Workspace</strong>: When generating a post with AI, the output loads directly into the editable text area. You can freely refine, inject proprietary trade analysis, or adjust phrasing.</li>
          <li><strong>One-Click Smart Copy</strong>: The <em>Copy Text</em> action formats the content for seamless pasting into Binance Square Web/App with bold styling, structured bullet points, and headers intact.</li>
          <li><strong>Manual Dispatch</strong>: Content is only transmitted to Binance Square OpenAPI when you explicitly click <em>Publish Now</em>. The system will never broadcast without your command.</li>
        </ul>
      </div>

      <div id="sam-autopilot-worker" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Auto-Pilot Mode: 3 Global Liquidity Trading Sessions</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Auto-Pilot is designed for creators seeking persistent 24/7 thought leadership on Binance Square without manual intervention:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li><strong>Autonomous Server Daemon</strong>: Operates continuously every 60 seconds on the backend server, completely independent of your web browser (runs even if your browser is closed).</li>
          <li><strong>Scheduled across 3 Global Liquidity Windows (Vietnam Time UTC+7)</strong>:
            <ul className="list-circle pl-5 pt-1 space-y-1 text-xs">
              <li><strong>Asia Session</strong>: 07:30 – 11:30 VN (Morning market open and regional positioning).</li>
              <li><strong>Europe Session</strong>: 14:30 – 16:30 VN (London / Frankfurt volatility waves).</li>
              <li><strong>US Session</strong>: 19:30 – 22:30 VN (Peak global liquidity and volume).</li>
            </ul>
          </li>
          <li><strong>Automated Selection & Dispatch</strong>: Scans for top-ranked setups (Score &gt;= 80), calculates dynamic SL/TP levels, synthesizes prompt context, and dispatches directly via your Binance Square API credentials.</li>
        </ul>
      </div>

      <div id="sam-comparison" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Feature Comparison Matrix: Manual vs Auto-Pilot</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse border border-border/60 rounded-lg overflow-hidden">
            <thead className="bg-card/80 text-foreground font-semibold border-b border-border/60">
              <tr>
                <th className="p-2.5 border-r border-border/60">Criterion</th>
                <th className="p-2.5 border-r border-border/60">Manual Review</th>
                <th className="p-2.5">Auto-Pilot Daemon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 text-muted-foreground">
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Supported Scope</td>
                <td className="p-2.5 border-r border-border/60">Both Trading Signals and In-Depth News</td>
                <td className="p-2.5 text-primary font-medium">STRICTLY Trading Signals only</td>
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Content Editing</td>
                <td className="p-2.5 border-r border-border/60">Full freedom to modify and customize before dispatch</td>
                <td className="p-2.5">Automated synthesis from live quantitative data</td>
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Dispatch Timing</td>
                <td className="p-2.5 border-r border-border/60">On user explicit "Publish Now" button click</td>
                <td className="p-2.5">Scheduled within active market liquidity sessions</td>
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Draft Access</td>
                <td className="p-2.5 border-r border-border/60">Stored client-side in browser memory</td>
                <td className="p-2.5">ZERO access to user client drafts</td>
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Risk Controls</td>
                <td className="p-2.5 border-r border-border/60">Direct human pre-dispatch oversight</td>
                <td className="p-2.5">Automated Daily Quotas, Cooldown timers, Token locks</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </article>
  );
};

export const SquareSafetyGuardrailsSectionEn: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Binance Square Studio & Auto-Pilot</span>
          <span>/</span>
          <span className="text-foreground">Safety Guardrails & Anti-Duplicate</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Safety Guardrails & Core Anti-Duplication Rules
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Comprehensive answers to key architectural questions regarding manual articles, drafts, and automated publishing safeguards.
        </p>
      </div>

      <div id="ssg-no-draft-publish" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Draft Isolation: Does Auto-Pilot Publish My Drafts or Manual Posts?</h2>
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
          <p className="text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            Definitive Answer: ABSOLUTELY NOT. Auto-Pilot never publishes your in-progress drafts, nor will it republish articles you previously posted manually.
          </p>
          <div className="space-y-1.5 text-xs text-muted-foreground leading-relaxed pt-1">
            <p>
              • <strong>In-Progress Drafts</strong>: The Auto-Pilot daemon executes exclusively on the backend server and has <em>zero access to your browser's local memory or draft state</em>. Any article you are drafting stays strictly local to your machine.
            </p>
            <p>
              • <strong>Manually Published Posts</strong>: Once you publish an article manually, Auto-Pilot will <em>never replay or re-broadcast that post</em>. Every Auto-Pilot execution cycle pulls fresh, live price feeds and indicators at that exact second to construct brand-new quantitative setups.
            </p>
          </div>
        </div>
      </div>

      <div id="ssg-no-duplicate" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. 4-Hour Token Anti-Duplication Lock (No-Duplicate Hours)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          To maintain high content diversity and avoid spamming followers with consecutive posts on the same coin:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li>The system enforces a <strong>4-hour token lock mechanism</strong> (configurable via <code>no_duplicate_hours = 4</code>).</li>
          <li>Whenever a post regarding any token (e.g. <code>$BTC</code>) is published — <em>whether dispatched manually by you or automated via Auto-Pilot</em> — that symbol is instantly locked.</li>
          <li>For the next 4 hours, Auto-Pilot <strong>is strictly prohibited from selecting that token</strong>. Instead, it scans alternative high-scoring setups like <code>$ETH</code>, <code>$SOL</code>, <code>$AVAX</code>, or <code>$NEAR</code>.</li>
        </ul>
      </div>

      <div id="ssg-cooldown-quota" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Throttle Cooldown & Global Daily Quota Protection</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Both manual and automated publishing are bounded by unified backend rate-limiting quotas:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-bold text-amber-500 tabular-nums">POSTING COOLDOWN INTERVAL</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Following any published article (manual or automated), a cooldown timer (default 30 – 60 mins) begins counting down. During this interval, Auto-Pilot automatically skips cycles to preserve safe spacing and protect your account from Binance rate-limit penalties.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-bold text-primary tabular-nums">SHARED DAILY QUOTA POOL</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              You can set a hard daily limit (e.g. 5 posts/day). If you manually publish 2 posts, the backend decrements the available quota, leaving Auto-Pilot with at most 3 slots. Once 5/5 is reached, Auto-Pilot locks out until midnight UTC.
            </p>
          </div>
        </div>
      </div>

      <div id="ssg-news-safety" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. News Editorial Isolation: Why In-Depth News Is Strictly Manual</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Comprehensive institutional research reports (2,500 words) carry significant market influence and author reputation. Thus, the system enforces a strict architectural isolation:
        </p>
        <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong>Institutional Human-in-the-Loop Principle</strong>: The In-Depth News Studio is designed exclusively for assisted research, cross-verification against raw press releases, and editorial review. Auto-Pilot is <strong>completely isolated from In-Depth News</strong> and has zero ability to trigger automated publishing of research articles.
          </p>
        </div>
      </div>
    </article>
  );
};

export const docsBundleEn: DocsBundle = {
  categories: DOC_CATEGORIES_EN,
  tableOfContents: TABLE_OF_CONTENTS_EN,
  uiStrings: UI_STRINGS_EN,
  sections: {
    "quant-master-overview": QuantMasterOverviewSectionEn,
    "quant-meta-labeling": QuantMetaLabelingSectionEn,
    "quant-triple-barrier": QuantTripleBarrierSectionEn,
    "quant-adaptive-kama-zscore": QuantAdaptiveKamaZscoreSectionEn,
    "quant-telemetry-ai-lab": QuantTelemetryAiLabSectionEn,
    "quickstart": QuickstartSectionEn,
    "system-architecture": SystemArchitectureSectionEn,
    "trading-lifecycle": TradingLifecycleSectionEn,
    "chart-candlestick": ChartCandlestickSectionEn,
    "chart-indicators": ChartIndicatorsSectionEn,
    "chart-signals": ChartSignalsSectionEn,
    "chart-exit-tiers": ChartExitTiersSectionEn,
    "chart-controls": ChartControlsSectionEn,
    "screener-filters": ScreenerFiltersSectionEn,
    "screener-scoring": ScreenerScoringSectionEn,
    "screener-confluence": ScreenerConfluenceSectionEn,
    "quant-market-gauge": QuantMarketGaugeSectionEn,
    "tracker-account": TrackerAccountSectionEn,
    "tracker-order-placement": TrackerOrderPlacementSectionEn,
    "tracker-active-positions": TrackerActivePositionsSectionEn,
    "tracker-bot-automation": TrackerBotAutomationSectionEn,
    "strategy-catalog": StrategyCatalogSectionEn,
    "strategy-live-reasoning": StrategyLiveReasoningSectionEn,
    "strategy-reflections": StrategyReflectionsSectionEn,
    "square-overview": SquareOverviewSectionEn,
    "square-autopilot-vs-manual": SquareAutopilotVsManualSectionEn,
    "square-safety-guardrails": SquareSafetyGuardrailsSectionEn,
    "settings-binance-api": SettingsBinanceApiSectionEn,
    "settings-llm-ai": SettingsLlmAiSectionEn,
    "settings-risk-bot": SettingsRiskBotSectionEn,
    "settings-profile-theme": SettingsProfileThemeSectionEn,
  },
};
