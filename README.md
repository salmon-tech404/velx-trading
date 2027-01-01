# Veltrix Trading: Autonomous Quantitative AI Trading Agent for Binance Futures

An autonomous quantitative trading terminal and AI agent engineered for Binance Futures. Combines high-speed deterministic market scanning, in-flight LLM risk reasoning, and post-trade attribution powered by the Model Context Protocol (MCP).

[![Binance Futures](https://img.shields.io/badge/Exchange-Binance%20Futures-F0B90B?style=flat&logo=binance)](https://www.binance.com)
[![Model Context Protocol](https://img.shields.io/badge/Architecture-MCP%20Native-6B46C1?style=flat)](https://modelcontextprotocol.io)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React%2019-61DAFB?style=flat&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 1. Overview

Veltrix Trading bridges quantitative algorithmic execution with autonomous AI agent intelligence. While conventional bots rely on rigid static indicators and generic AI agents lack real-time financial deterministic control, Veltrix Trading deploys a **dual-loop agentic architecture**:

- **Fast Execution Loop (Deterministic)**: High-speed continuous scanning of the top 100 Binance Futures pairs, applying mathematical filters to identify statistical edges and dispatch orders via low-latency REST/WebSocket connections.
- **Deep Reasoning Loop (Probabilistic)**: Asynchronous LLM evaluation (via structured Prompt XML) assessing in-flight position health, accompanied by an MCP-powered Strategy Lab for post-trade attribution and parameter optimization.

---

## 2. Quantitative Knowledge Bases & Algorithmic Foundations

The trading engine is built upon established financial machine learning and statistical literature:

### A. Marcos López de Prado — *Advances in Financial Machine Learning* (2018)
- **Triple Barrier Method (AFML Ch. 3)**: Every trade is bound by three simultaneous dynamic exit barriers:
  1. *Upper Horizontal Barrier*: Dynamic Take Profit based on volatility-adjusted targets.
  2. *Lower Horizontal Barrier*: Stop Loss protected by a dynamic ATR volatility floor preventing single-minute wick liquidations.
  3. *Vertical Time Barrier*: Time-decay exit terminating stagnant trades that fail to materialize within their statistical holding horizon.
- **Dynamic Breakeven Ratchet**: Automatically ratchets Stop Loss to entry upon achieving targeted ROI, eliminating downside variance.
- **Meta-Labeling & Regime Locks**: Macro trend filters block counter-regime positions (e.g., forbidding short executions during confirmed macro bullish regimes).

### B. Perry J. Kaufman — *Smarter Trading* (1995)
- **Kaufman's Adaptive Moving Average (KAMA)**: Dynamic trend-tracking moving average that automatically adjusts speed based on market noise.
- **Efficiency Ratio (ER)**:
  $$\text{ER} = \frac{|\text{Change}|}{\text{Volatility}} = \frac{|P_t - P_{t-n}|}{\sum_{i=1}^{n} |P_{t-i+1} - P_{t-i}|}$$
  Distinguishes authentic directional momentum ($\text{ER} \ge 0.30$) from chop and sideways noise, protecting capital during consolidation phases.

### C. Statistical Mean Reversion & Volatility Mechanics
- **Rolling Z-Score Dispersion**:
  $$Z = \frac{P_t - \mu_{20}}{\sigma_{20}}$$
  Normalizes candle extremes to prevent buying into overbought spikes ($Z > +1.50$) or shorting into oversold dump exhaustion ($Z < -1.50$).
- **Channel Floor & Ceiling Mean Reversion**: Activates range-bound scalping signals when price tests channel boundaries during sideways accumulation.

---

## 3. System Architecture

```
                                  [ BINANCE FUTURES API & WEBSOCKETS ]
                                                   ▲
                                                   │ (Orders / Streams)
                                                   ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        GLOBAL BACKGROUND TRADING ENGINE (24/7)                         │
│                                                                                        │
│  ┌─────────────────────────┐  ┌──────────────────────────┐  ┌────────────────────────┐ │
│  │    Real-time Scanner    │  │  Triple Barrier Defense  │  │  UserDataStream WSS    │ │
│  │ Top 100 USDT Pairs (10s)│  │ SL / TP / Breakeven (3s) │  │ Live Balances/Positions│ │
│  └────────────┬────────────┘  └────────────┬─────────────┘  └────────────────────────┘ │
└───────────────┼────────────────────────────┼───────────────────────────────────────────┘
                │                            │
                ▼                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                          INTELLIGENCE & REASONING LAYER                                │
│                                                                                        │
│  ┌────────────────────────────────────────┐  ┌───────────────────────────────────────┐ │
│  │  In-Flight Position Health Assessor    │  │  Strategy Lab & Post-Mortem Diagnoser │ │
│  │  Structured XML Prompts -> LLM (15s)   │  │  Trade Attribution via MCP Tools     │ │
│  └────────────────────────────────────────┘  └───────────────────▲───────────────────┘ │
└──────────────────────────────────────────────────────────────────┼─────────────────────┘
                                                                   │
                                                      [ Model Context Protocol ]
                                                      (strategy-lab-analyzer)
```

### Technical Highlights
- **Global Concurrency-Safe Engine**: Mounted at the root application layout. Operates continuously across all views with mutex locks (`useRef`) to prevent redundant scans or race conditions.
- **Sub-Second Streaming**: Live balance, unrealized PnL, and mark price streams synchronized via dedicated WebSocket connections.
- **Model Context Protocol (MCP) Server**: Provides specialized analytical tools (`get_closed_trades`, `get_trade_detail`, `analyze_closed_trades`, `get_strategy_knowledge`) enabling AI agents to inspect trade history, diagnose barrier triggers, and recommend parameter adjustments.

---

## 4. Key Modules

- **Live Terminal & Chart**: Bloomberg-grade interface powered by Lightweight Charts, visualizing KAMA curves, ATR chandelier trailing bands, and order book pressure.
- **Market Radar Screener**: Real-time cross-asset scanning computing setup scores, directional bias, and Kaufman ER across perpetual contracts.
- **Position & Defense Tracker**: Active trade cockpit tracking barrier proximity, time decay counters, and execution history.
- **Quant Strategy Lab**: Attribution dashboard categorizing trade outcomes, analyzing win/loss factors, and providing post-mortem diagnostics.
- **Strategy & Parameter Engine**: Interactive configuration interface allowing real-time calibration of risk thresholds, leverage, barrier parameters, and volatility filters.

---

## 5. Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Zustand, Lucide Icons, i18next (7 languages).
- **Backend**: Python 3.11+, FastAPI, Uvicorn, Pydantic v2.
- **Connectivity**: Binance Futures REST API (v1/fapi), Binance Futures User Data Stream WebSocket.
- **AI / MCP Integration**: Model Context Protocol (MCP) SDK, OpenAI / DeepSeek API integration via structured XML formatting.

---

## 6. Quickstart

### Prerequisites
- Node.js 20+ and npm
- Python 3.11+
- Binance account (Testnet or Mainnet API credentials with Futures enabled)

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/salmon-tech404/velx-trading.git
   cd velx-trading
   ```

2. **Backend Setup**:
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   uvicorn src.main:app --host 0.0.0.0 --port 8000 --reload
   ```

3. **Frontend Setup**:
   ```bash
   cd ../frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

4. **Configuration**:
   - Copy `backend/.env.example` to `backend/.env` and fill in only what you use. Never commit this file.
   - On first run an administrator is created from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. If no password is set, a random one is printed once in the backend console.
   - Navigate to **Settings** > **API Keys**.
   - Input your Binance API Key and Secret Key (toggle between Testnet and Mainnet as required).
   - Activate **Bot Trading** on the top header to engage the automated background engine.

---

## 7. Binance Agent OS & MCP Integration

Veltrix Trading is built to natively operate within the **Binance Agent OS** ecosystem:
- **Binance MCP Server**: Compatible with the official endpoint (`https://agent.binance.com/mcp/agentic`), facilitating agentic sub-account isolation and keyless security.
- **Strategy Lab MCP**: Exposes quant attribution tools over the MCP standard, enabling any MCP-compliant client to audit trading logic and inspect portfolio performance.

---

## 8. Disclaimer

This software is developed strictly for educational, research, and algorithmic development purposes. Cryptocurrency futures trading involves substantial financial risk. Users maintain sole responsibility over API permissions, risk parameter configuration, and deployed capital.
