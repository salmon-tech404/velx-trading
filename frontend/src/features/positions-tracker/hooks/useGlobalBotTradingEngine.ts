import { useEffect, useRef } from "react";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { useTrackerStore } from "@/lib/trackerStore";
import { useStrategyLabStore } from "@/lib/strategyLabStore";
import { useMarketRegimeStore } from "@/lib/marketRegimeStore";
import { botLogger } from "@/lib/botLogger";
import { safeGet } from "@/lib/storage";
import { api, type InFlightPositionItem } from "@/lib/api";
import { fetchAllUsdtTickers, fetchKlinesMultiTimeframe } from "@/lib/binance";
import { isCryptoPerpetual } from "@/lib/cryptoSymbols";
import { evaluateMarketMultiStrategy } from "@/lib/quantEngine";
import { getQuantParam, useStrategyConfigStore } from "@/lib/strategyConfigStore";
import { fetchUserExchangeKeys } from "@/features/settings/services/userExchangeKeysApi";

/**
 * Global Background Trading Engine
 * Mounted at the root Layout level to guarantee continuous 24/7 background execution:
 * 0. Market Regime Refresh (independent of which dashboard widget happens to be on screen).
 * 1. Binance Account Data Sync & Real-Time User Data Stream (WebSocket).
 * 2. Market Scanner & Order Dispatcher (quants top 100 USDT pairs every 10s).
 * 3. 3-Layer Position Defense (Triple Barrier Method: SL, TP, Breakeven, Vertical Timeout every 3s).
 */
export function useGlobalBotTradingEngine() {
  const {
    isConfigured,
    apiKey,
    apiSecret,
    testnet,
    mainnet,
    autoTradingEnabled,
    isSystemActive,
    livePositions,
    syncAccountData,
    startUserDataStream,
    stopUserDataStream,
    placeLiveOrder,
    closeLivePosition,
    updateStopLoss,
    fetchRealizedPnl,
    recordTradeResult,
  } = useBinanceFuturesStore();

  const { activeTrades, addTrade, closeTrade, recordManualClosedTrade } = useTrackerStore();

  const isScanningRef = useRef(false);
  const pendingOrdersRef = useRef<Set<string>>(new Set());
  const hasLoggedMaxSlotsRef = useRef(false);
  const isEvaluatingRef = useRef(false);
  const lastLlmEvalTimeRef = useRef(0);
  const missingSinceCountRef = useRef<Map<string, number>>(new Map());
  const inFlightClosingSymbolsRef = useRef<Set<string>>(new Set());

  const isBinanceConfigured = Boolean(
    isConfigured ||
    (apiKey && apiSecret) ||
    (testnet?.apiKey && testnet?.apiSecret) ||
    (mainnet?.apiKey && mainnet?.apiSecret)
  );

  // Lazy sync quant strategy configuration & user exchange keys on initial boot
  useEffect(() => {
    const configState = useStrategyConfigStore.getState();
    if (!configState.updatedAt || configState.hash === "init-defaults") {
      configState.fetchConfig().catch(() => {});
    }

    if (isBinanceConfigured) {
      fetchUserExchangeKeys()
        .then((serverKeys) => {
          if (serverKeys) {
            useBinanceFuturesStore.getState().syncServerKeyStatus(serverKeys);
          }
        })
        .catch(() => {});
    }
  }, [isBinanceConfigured]);

  // --------------------------------------------------------------------------
  // 0. Market Regime Refresh (Runs 24/7 regardless of which dashboard widget is mounted)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!autoTradingEnabled || !isBinanceConfigured || !isSystemActive) return;

    const { evaluateRegime } = useMarketRegimeStore.getState();
    evaluateRegime();
    const interval = setInterval(evaluateRegime, 15000);
    return () => clearInterval(interval);
  }, [autoTradingEnabled, isBinanceConfigured, isSystemActive]);

  // --------------------------------------------------------------------------
  // 1. One-Shot Sync & 24/7 Real-Time User Data Stream (WebSocket Push)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!isBinanceConfigured || !isSystemActive) {
      stopUserDataStream();
      return;
    }

    startUserDataStream().catch(() => {});

    let pollerTimer: ReturnType<typeof setTimeout>;
    let isMounted = true;

    const scheduleSync = async () => {
      if (!isMounted) return;
      const isConnected = await syncAccountData();
      if (!isMounted) return;
      const wsActive = useBinanceFuturesStore.getState().isWsConnected;
      // When WebSocket is active, real-time balance & positions are pushed with 0 HTTP weight.
      // Use gentle 60s background heartbeat sync to prevent 429/418 IP rate-limit bans across multiple users.
      // When WebSocket is disconnected, fallback to gentle 20s-30s polling.
      const delay = wsActive ? 60000 : (isConnected ? 20000 : 30000);
      pollerTimer = setTimeout(scheduleSync, delay);
    };

    scheduleSync();

    return () => {
      isMounted = false;
      clearTimeout(pollerTimer);
      stopUserDataStream();
    };
  }, [isBinanceConfigured, isSystemActive, syncAccountData, startUserDataStream, stopUserDataStream]);

  // --------------------------------------------------------------------------
  // 2. Real-Time Market Scanner & Order Dispatcher (Runs 24/7 across all pages)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!autoTradingEnabled || !isBinanceConfigured || !isSystemActive) {
      hasLoggedMaxSlotsRef.current = false;
      return;
    }

    const runScan = async () => {
      if (isScanningRef.current) return;
      isScanningRef.current = true;

      try {
        const tickers = await fetchAllUsdtTickers();

        const topSymbols = tickers
          .filter((t) =>
            t.symbol &&
            isCryptoPerpetual(t.symbol) &&
            t.quoteVolume > 500000 &&
            t.lastPrice > 0
          )
          .sort((a, b) => b.quoteVolume - a.quoteVolume)
          .slice(0, 100);

        if (!topSymbols || topSymbols.length === 0) return;

        const storeState = useBinanceFuturesStore.getState();
        const savedMaxPos = safeGet<number>("qa-max-positions");
        const quantMaxSlots = getQuantParam("maxSlots");
        const maxSlots = (typeof savedMaxPos === "number" && savedMaxPos > 0)
          ? savedMaxPos
          : (typeof storeState.maxOpenPositions === "number" && storeState.maxOpenPositions > 0
              ? storeState.maxOpenPositions
              : (quantMaxSlots > 0 ? quantMaxSlots : 5));

        const currentLivePositions = storeState.livePositions || [];
        const activeSymbols = new Set(currentLivePositions.map((p) => p.symbol));

        // When positions reach max slots limit, gracefully suppress scanning
        if (activeSymbols.size >= maxSlots) {
          if (!hasLoggedMaxSlotsRef.current) {
            hasLoggedMaxSlotsRef.current = true;
            botLogger.info(
              "CAPITAL_GUARD",
              `[CAPITAL GUARD] Reached maximum positions limit ${activeSymbols.size}/${maxSlots}. Suppressing new scans to protect margin.`
            );
          }
          return;
        }

        hasLoggedMaxSlotsRef.current = false;

        const strategyMode = (safeGet("qa-bot-strategy-mode") as "scalping" | "trend_swing") || "scalping";
        const isScalping = strategyMode === "scalping";

        // Dynamically resolve real-time Risk Settings prioritizing User's explicit configuration
        const savedScore = safeGet<number>("qa-min-score");
        const quantMinScore = getQuantParam("minSetupScore");
        const minScore = (typeof savedScore === "number" && savedScore > 0)
          ? savedScore
          : (typeof storeState.minSetupScore === "number" && storeState.minSetupScore > 0
              ? storeState.minSetupScore
              : (quantMinScore > 0 ? quantMinScore : 75));

        const savedMargin = safeGet<number>("qa-margin-trade");
        const quantMargin = getQuantParam("marginPerTrade");
        const marginUsd = (typeof savedMargin === "number" && savedMargin > 0)
          ? savedMargin
          : (typeof storeState.marginPerTradeUsd === "number" && storeState.marginPerTradeUsd > 0
              ? storeState.marginPerTradeUsd
              : (quantMargin > 0 ? quantMargin : 50));

        const savedLev = safeGet<number>("qa-default-leverage");
        const quantLev = getQuantParam("defaultLeverage");
        const lev = (typeof savedLev === "number" && savedLev > 0)
          ? savedLev
          : (typeof storeState.defaultLeverage === "number" && storeState.defaultLeverage > 0
              ? storeState.defaultLeverage
              : (quantLev > 0 ? quantLev : 10));

        const scanTf = isScalping ? "5m" : "15m";

        botLogger.scan(
          "SCANNER",
          `[${isScalping ? "SCALPING (5m)" : "MULTI-TP TREND (15m)"}] Scanning TOP ${topSymbols.length} highest volume pairs on Binance (Score threshold >= ${minScore})...`
        );

        for (let i = 0; i < topSymbols.length; i++) {
          const token = topSymbols[i];
          if (activeSymbols.size >= maxSlots) break;
          if (activeSymbols.has(token.symbol) || pendingOrdersRef.current.has(token.symbol)) continue;

          // Gentle 120ms rate-limiting delay between tokens to keep network smooth & prevent freezing
          if (i > 0) {
            await new Promise((r) => setTimeout(r, 120));
          }

          try {
            const { primaryBars, htfBars } = await fetchKlinesMultiTimeframe(token.symbol, scanTf, "1h", 100);
            if (primaryBars.length < 20) continue;

            // Modular Evaluation using Clean Quant Strategy Engine
            const evalResult = evaluateMarketMultiStrategy(primaryBars, htfBars, strategyMode, minScore);
            const { strategyId, strategyName, signal, score, reason, entryPrice: curP, stopLoss: sl, tp1, tp2, tp3, regime, efficiencyRatio: er, quantSnapshot } = evalResult;
            const isBuy = signal === "BUY";
            const isSell = signal === "SELL";

            // Push Live Reasoning to Strategy Lab Store in real-time
            useStrategyLabStore.getState().addLiveReasoning({
              id: `LR-${Date.now()}-${token.symbol}`,
              timestamp: new Date().toLocaleTimeString(),
              symbol: token.symbol,
              phase: isBuy || isSell ? "Decision" : "Scanning",
              marketRegime: regime,
              efficiencyRatio: er,
              score,
              decision: isBuy ? "LONG" : isSell ? "SHORT" : "NO TRADE",
              reasoning: reason,
              confidence: Number((score / 100).toFixed(2)),
            });

            // Log detailed analysis for significant setups
            if (i < 3 || score >= minScore) {
              botLogger.scan(
                "RADAR",
                `[${token.symbol}] Price: $${curP} | Trend: ${regime} | ${reason} | Score: ${score}/100 -> ${
                  isBuy ? "LONG Signal" : isSell ? "SHORT Signal" : `Waiting (>= ${minScore} pts)`
                }`,
                { symbol: token.symbol, direction: isBuy ? "LONG" : isSell ? "SHORT" : undefined, curPrice: curP, score, trend: regime }
              );
            }

            // Execute order if score meets threshold
            if (score >= minScore && (isBuy || isSell)) {
              const dir: "LONG" | "SHORT" = isBuy ? "LONG" : "SHORT";

              // Portfolio Correlation Guard: Chặn mở quá nhiều vị thế cùng 1 hướng (Chống dính bẫy Squeeze)
              const currentPositions = useBinanceFuturesStore.getState().livePositions || [];
              const sameDirCount = currentPositions.filter(
                (p) => (dir === "LONG" ? (p.direction === "LONG" || Number(p.positionAmt) > 0) : (p.direction === "SHORT" || Number(p.positionAmt) < 0))
              ).length;
              const quantMaxSameDir = getQuantParam("maxSameDir");
              const maxSameDir = quantMaxSameDir > 0 ? quantMaxSameDir : Math.max(2, Math.floor((maxSlots || 5) * 0.6));

              if (sameDirCount >= maxSameDir) {
                botLogger.info(
                  "PORTFOLIO_GUARD",
                  `[PORTFOLIO GUARD] Reached ${sameDirCount}/${maxSameDir} concurrent ${dir} positions. Pausing additional ${dir} entries (${token.symbol}) to guard against squeeze.`
                );
                continue;
              }

              const notional = marginUsd * lev;
              let qty = notional / curP;
              if (curP > 1000) qty = Number(qty.toFixed(3));
              else if (curP > 10) qty = Number(qty.toFixed(2));
              else qty = Number(qty.toFixed(1));

              if (qty > 0) {
                activeSymbols.add(token.symbol);
                pendingOrdersRef.current.add(token.symbol);

                const orderPlaced = await placeLiveOrder({
                  symbol: token.symbol,
                  side: dir === "LONG" ? "BUY" : "SELL",
                  quantity: qty,
                  stopLoss: Number(sl.toFixed(4)),
                  takeProfit: Number(tp1.toFixed(4)),
                  leverage: lev,
                });

                if (orderPlaced) {
                  const actualEntryP = (typeof orderPlaced === "object" && orderPlaced.avgPrice && orderPlaced.avgPrice > 0)
                    ? orderPlaced.avgPrice
                    : curP;
                  addTrade({
                    symbol: token.symbol,
                    direction: dir,
                    entryPrice: actualEntryP,
                    stopLoss: Number(sl.toFixed(4)),
                    tp1: Number(tp1.toFixed(4)),
                    tp2: Number(tp2.toFixed(4)),
                    tp3: Number(tp3.toFixed(4)),
                    marginUsd: marginUsd,
                    leverage: lev,
                    positionSizeCoins: qty,
                    notes: `[${strategyMode.toUpperCase()}] ${strategyName} | Score: ${score}`,
                    marketScore: quantSnapshot?.marketScore ?? 50,
                    marketRegime: quantSnapshot?.marketRegime ?? "CHOPPY",
                    kaufmanEr: quantSnapshot?.kaufmanEr ?? (typeof er === "number" ? er : 0.35),
                    marketBreadthPct: quantSnapshot?.marketBreadthPct ?? 50,
                    takerBuyPct: quantSnapshot?.takerBuyPct ?? 50,
                    rsi: quantSnapshot?.rsi ?? 50,
                    zScore: quantSnapshot?.zScore ?? 0,
                    atrPct: quantSnapshot?.atrPct ?? 1.2,
                  });

                  botLogger.order(
                    "BOT_ORDER",
                    `[OPEN ORDER ${dir}] ${token.symbol} @ $${curP} | SL: $${sl.toFixed(4)} | TP1: $${tp1.toFixed(4)} | Leverage: ${lev}x | Margin: $${marginUsd} USDT | Score: ${score}/100 | Regime: ${quantSnapshot?.marketRegime} (${quantSnapshot?.marketScore} pts)`,
                    { symbol: token.symbol, direction: dir, entryPrice: curP, sl, tp: tp1, leverage: lev, marginUsd, qty, score, strategyId }
                  );
                }
              }
            }
          } catch (itemErr: any) {
            botLogger.error("BOT_ERROR", `Failed to evaluate ${token.symbol}: ${itemErr?.message || itemErr}`);
          }
        }
      } catch (err: any) {
        botLogger.error("SCAN_ERROR", `Market scan error: ${err?.message || err}`);
      } finally {
        isScanningRef.current = false;
      }
    };

    runScan();
    const interval = setInterval(runScan, 10000);
    return () => clearInterval(interval);
  }, [autoTradingEnabled, isBinanceConfigured, isSystemActive, placeLiveOrder, addTrade]);

  // --------------------------------------------------------------------------
  // 3. Triple Barrier Position Defense (Runs 24/7 across all pages)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!isBinanceConfigured || !isSystemActive) return;

    const monitorPositions = async () => {
      const hasLivePositions = Boolean(livePositions && livePositions.length > 0);
      const hasActiveTrades = Boolean(activeTrades && activeTrades.length > 0);
      if ((!hasLivePositions && !hasActiveTrades) || isEvaluatingRef.current) return;
      isEvaluatingRef.current = true;

      try {
        const strategyMode = (safeGet("qa-bot-strategy-mode") as "scalping" | "trend_swing") || "scalping";
        const isScalping = strategyMode === "scalping";

        const scalpTp = getQuantParam("scalpTp");
        const breakevenRoi = getQuantParam("breakevenRoi");
        const timeDecayMin = getQuantParam("timeDecayMin");
        const timeDecayPnl = getQuantParam("timeDecayPnl");
        const verticalTimeout = getQuantParam("verticalTimeout");
        const hardCircuit = getQuantParam("hardCircuit");
        const storeState = useBinanceFuturesStore.getState();
        const savedMargin = safeGet<number>("qa-margin-trade");
        const quantMargin = getQuantParam("marginPerTrade");
        const fallbackMarginUsd = (typeof savedMargin === "number" && savedMargin > 0)
          ? savedMargin
          : (typeof storeState.marginPerTradeUsd === "number" && storeState.marginPerTradeUsd > 0
              ? storeState.marginPerTradeUsd
              : (quantMargin > 0 ? quantMargin : 50));

        // 1. Triple Barrier Position Defense (Only runs when active live positions exist)
        if (hasLivePositions) {
          const closeActions: Array<() => Promise<void>> = [];

          for (const lp of livePositions) {
            if (inFlightClosingSymbolsRef.current.has(lp.symbol)) {
              continue;
            }
            const isLong = lp.direction === "LONG" || Number(lp.positionAmt) > 0;
            const curP = Number(lp.markPrice);
            const entryP = Number(lp.entryPrice);
            const lev = Number(lp.leverage) || 10;
            if (!entryP || entryP <= 0) continue;

            const pnlPct = isLong
              ? ((curP - entryP) / entryP) * lev * 100
              : ((entryP - curP) / entryP) * lev * 100;

            const matchingTrade = activeTrades.find((t) => t.symbol === lp.symbol);
            const slPrice = matchingTrade?.stopLoss;
            const tpPrice = matchingTrade?.tp1;
            const openedAt = matchingTrade?.openedAt || Date.now();
            const holdMinutes = Math.max(1, Math.round((Date.now() - openedAt) / 60000));
            const marginUsd = matchingTrade?.marginUsd || fallbackMarginUsd;

            let shouldClose = false;
            let closeReason = "";
            let outcome: "Target Hit" | "Stop Loss Hit" | "Timeout Exit" = "Stop Loss Hit";
            let barrierHit: "UPPER_TP" | "LOWER_SL" | "VERTICAL_TIME" | "MANUAL" = "LOWER_SL";

            // Barrier 1: Upper Take Profit Barrier (+scalpTp% ROI or Target Price Hit)
            const isHitTP = tpPrice && ((isLong && curP >= tpPrice) || (!isLong && curP <= tpPrice));
            const isScalpingTargetHit = isScalping && pnlPct >= scalpTp;

            if (isHitTP || isScalpingTargetHit) {
              shouldClose = true;
              closeReason = isHitTP ? "TAKE_PROFIT_HIT" : "SCALPING_TARGET_HIT";
              outcome = "Target Hit";
              barrierHit = "UPPER_TP";
            }
            // Barrier 2: Lower Stop Loss Barrier
            else if (slPrice && ((isLong && curP <= slPrice) || (!isLong && curP >= slPrice))) {
              shouldClose = true;
              closeReason = "STOP_LOSS_HIT";
              outcome = "Stop Loss Hit";
              barrierHit = "LOWER_SL";
            }
            // Barrier Trailing: Dynamic Breakeven Trailing Protection
            else if (matchingTrade && pnlPct >= breakevenRoi && matchingTrade.stopLoss !== entryP) {
              const bePrice = isLong ? entryP * 1.001 : entryP * 0.999;
              matchingTrade.stopLoss = bePrice;
              botLogger.trailing(
                "TRAILING_GUARD",
                `[BREAKEVEN SL] ${lp.symbol} (${isLong ? "LONG" : "SHORT"}) reached +${pnlPct.toFixed(1)}% ROI @ $${curP}. Moved SL to breakeven $${bePrice.toFixed(4)} to protect capital!`,
                { symbol: lp.symbol, direction: isLong ? "LONG" : "SHORT", curPrice: curP, entryPrice: entryP, roiPct: Number(pnlPct.toFixed(1)) }
              );
              void updateStopLoss(lp.symbol, bePrice);
            }
            // Barrier 3: Dynamic Time-Decay Stop
            else if (holdMinutes >= timeDecayMin && pnlPct <= timeDecayPnl) {
              shouldClose = true;
              closeReason = "DYNAMIC_TIME_DECAY_STOP";
              outcome = "Stop Loss Hit";
              barrierHit = "VERTICAL_TIME";
            }
            // Barrier 4: Standard Vertical Time Barrier
            else if ((isScalping ? holdMinutes >= verticalTimeout : holdMinutes >= verticalTimeout * 2) && Math.abs(pnlPct) < 8.0) {
              shouldClose = true;
              closeReason = "TIMEOUT_VERTICAL_BARRIER";
              outcome = pnlPct >= 0 ? "Target Hit" : "Timeout Exit";
              barrierHit = "VERTICAL_TIME";
            }
            // Barrier 5: Hard Circuit Breaker (emergency cutoff at the configured hardCircuit ROI)
            else if (pnlPct <= hardCircuit) {
              shouldClose = true;
              closeReason = "CIRCUIT_BREAKER_SL";
              outcome = "Stop Loss Hit";
              barrierHit = "LOWER_SL";
            }

            if (shouldClose) {
              const isWin = outcome === "Target Hit" || pnlPct >= 0;
              const pnlUsd = Number(((marginUsd * pnlPct) / 100).toFixed(2));

              botLogger.close(
                "POSITION_CLOSE",
                `[CLOSE POSITION] ${lp.symbol} (${isLong ? "LONG" : "SHORT"}) @ $${curP} | PnL: ${isWin ? "+" : ""}$${pnlUsd} USDT (${pnlPct.toFixed(1)}% ROI) | Barrier: [${barrierHit}] ${closeReason} | Hold: ${holdMinutes}m`,
                { symbol: lp.symbol, direction: isLong ? "LONG" : "SHORT", entryPrice: entryP, exitPrice: curP, pnlUsd, roiPct: Number(pnlPct.toFixed(1)), exitReason: closeReason, holdMinutes }
              );

              const realReflection = {
                id: `REF-${Date.now()}-${lp.symbol}`,
                symbol: lp.symbol,
                direction: isLong ? "LONG" as const : "SHORT" as const,
                entryPrice: entryP,
                exitPrice: curP,
                pnlUsd: pnlUsd,
                roiPct: Number(pnlPct.toFixed(2)),
                outcome: outcome,
                strategyName: isScalping ? "Bollinger Mean Reversion & Scalping" : "KAMA Adaptive Trend Swing",
                strategyId: isScalping ? "STRAT-004" : "STRAT-001",
                timestamp: new Date().toISOString().replace("T", " ").substring(0, 19),
                marketScore: matchingTrade?.marketScore || 50,
                marketRegime: matchingTrade?.marketRegime || "CHOPPY",
                kaufmanEr: matchingTrade?.kaufmanEr || 0.35,
                marketBreadthPct: matchingTrade?.marketBreadthPct || 50,
                takerBuyPct: matchingTrade?.takerBuyPct || 50,
                rsi: matchingTrade?.rsi || 50,
                zScore: matchingTrade?.zScore || 0,
                holdMinutes: holdMinutes,
                barrierHit: barrierHit,
                setupScore: matchingTrade?.notes?.includes("Score:") ? parseInt(matchingTrade.notes.split("Score:")[1]) : 75,
                entryReason: `Opened ${isLong ? "LONG" : "SHORT"} ${lp.symbol} @ $${entryP} (${lev}x Leverage) | Regime: ${matchingTrade?.marketRegime} (${matchingTrade?.marketScore} pts) | ER: ${matchingTrade?.kaufmanEr} | RSI: ${matchingTrade?.rsi}.`,
                postMortemDiagnosis: isWin
                  ? `Barrier [${barrierHit}] successfully triggered at $${curP} (+${pnlPct.toFixed(1)}% ROI after ${holdMinutes}m). Continuation momentum remained strong.`
                  : `Position closed at $${curP} (${pnlPct.toFixed(1)}% ROI after ${holdMinutes}m) via barrier [${barrierHit}]. Context: ${matchingTrade?.marketRegime} (${matchingTrade?.marketScore} pts).`,
                actionTaken: isWin
                  ? "Maintain disciplined take profit targets to protect capital."
                  : `Optimization: In ${matchingTrade?.marketRegime} regime, tighten Kaufman ER and Z-Score filter.`,
                strategyMode: strategyMode,
              };

              closeActions.push(async () => {
                inFlightClosingSymbolsRef.current.add(lp.symbol);
                try {
                  const isClosed = await closeLivePosition(lp.symbol);
                  if (!isClosed) {
                    botLogger.error(
                      "EXECUTION",
                      `[CLOSE FAILED] Could not close ${lp.symbol} on Binance. Trade will NOT be recorded to history until confirmed closed.`
                    );
                    return;
                  }

                  recordTradeResult(isWin);
                  if (matchingTrade) {
                    matchingTrade.barrierHit = barrierHit;
                    matchingTrade.holdMinutes = holdMinutes;
                    closeTrade(matchingTrade.id, curP, closeReason);
                  } else {
                    recordManualClosedTrade({
                      symbol: lp.symbol,
                      direction: isLong ? "LONG" : "SHORT",
                      entryPrice: entryP,
                      exitPrice: curP,
                      closePrice: curP,
                      realizedPnlUsd: pnlUsd,
                      realizedPnlPct: Number(pnlPct.toFixed(2)),
                      leverage: lev,
                      marginUsd: marginUsd,
                      status: closeReason,
                      closeReason: closeReason,
                    });
                  }
                  useStrategyLabStore.getState().addReflection(realReflection);
                  api.appendReflection(strategyMode, realReflection).catch(() => {});
                } finally {
                  inFlightClosingSymbolsRef.current.delete(lp.symbol);
                }
              });
              continue;
            }
          }

          if (closeActions.length > 0) {
            await Promise.all(closeActions.map((closeAction) => closeAction()));
          }
        }

        // 2. Reconciliation: runs whenever activeTrades exist, even if livePositions is empty!
        // A trade can still be sitting in activeTrades ("OPEN") after Binance has already closed it
        // directly (exchange-native STOP_MARKET/TAKE_PROFIT_MARKET order fired, or manual close).
        // Require the symbol to be missing from livePositions for 2 consecutive ticks before reconciling.
        const openSymbols = new Set((livePositions || []).map((p) => p.symbol));
        const stillTrackedIds = new Set<string>();
        for (const trade of activeTrades) {
          if (openSymbols.has(trade.symbol)) continue;
          stillTrackedIds.add(trade.id);

          const missCount = (missingSinceCountRef.current.get(trade.id) || 0) + 1;
          missingSinceCountRef.current.set(trade.id, missCount);
          if (missCount < 2) continue;

          let pnlUsd = 0;
          let exitPrice = trade.entryPrice;
          let isWin = false;
          let pnlPct = 0;

          const pnlResult = await fetchRealizedPnl(trade.symbol, trade.openedAt);
          if (pnlResult && pnlResult.recordCount > 0) {
            pnlUsd = pnlResult.realizedPnl;
            const marginUsd2 = trade.marginUsd || 50;
            pnlPct = Number(((pnlUsd / marginUsd2) * 100).toFixed(2));
            const isLong = trade.direction === "LONG";
            const lev = trade.leverage || 20;
            const priceMovePct = pnlPct / lev / 100;
            exitPrice = isLong ? trade.entryPrice * (1 + priceMovePct) : trade.entryPrice * (1 - priceMovePct);
            isWin = pnlUsd >= 0;
          } else if (missCount >= 3) {
            // Testnet / Income API Fallback:
            // If missing for 3+ cycles (~9s) and Binance income returned 0 records (frequent on Testnet),
            // do not leave the trade permanently orphaned in activeTrades!
            const isLong = trade.direction === "LONG";
            exitPrice = trade.stopLoss || trade.entryPrice;
            const lev = trade.leverage || 20;
            pnlPct = Number((((exitPrice - trade.entryPrice) / trade.entryPrice) * (isLong ? 1 : -1) * lev * 100).toFixed(2));
            const marginUsd2 = trade.marginUsd || 50;
            pnlUsd = Number(((marginUsd2 * pnlPct) / 100).toFixed(2));
            isWin = pnlUsd >= 0;
          } else {
            // Wait one more cycle for potential income API latency
            continue;
          }

          botLogger.close(
            "POSITION_CLOSE",
            `[RECONCILED CLOSE] ${trade.symbol} was closed on Binance (native SL/TP or manual) | PnL: ${isWin ? "+" : ""}$${pnlUsd.toFixed(2)} USDT (${pnlPct}% ROI)`,
            { symbol: trade.symbol, direction: trade.direction, entryPrice: trade.entryPrice, exitPrice, pnlUsd: Number(pnlUsd.toFixed(2)), roiPct: pnlPct, exitReason: "EXCHANGE_RECONCILED" }
          );

          recordTradeResult(isWin);
          closeTrade(trade.id, exitPrice, "EXCHANGE_RECONCILED");
          missingSinceCountRef.current.delete(trade.id);
        }
        // Drop miss-counters for trades that are no longer tracked at all (closed via the normal
        // barrier path above, or reconciled just now) so the map doesn't grow unbounded.
        for (const id of missingSinceCountRef.current.keys()) {
          if (!stillTrackedIds.has(id)) missingSinceCountRef.current.delete(id);
        }

        // 3. LLM Adaptive In-Flight Position Evaluation (Every 15s, runs only when live positions exist)
        const now = Date.now();
        if (hasLivePositions && now - lastLlmEvalTimeRef.current >= 15000) {
          lastLlmEvalTimeRef.current = now;

          const evalPayload: InFlightPositionItem[] = livePositions.map((lp) => {
            const isLong = lp.direction === "LONG" || Number(lp.positionAmt) > 0;
            const curP = Number(lp.markPrice);
            const entryP = Number(lp.entryPrice);
            const lev = Number(lp.leverage) || 20;
            const pnlPct = isLong
              ? ((curP - entryP) / entryP) * lev * 100
              : ((entryP - curP) / entryP) * lev * 100;
            const matchingTrade = activeTrades.find((t) => t.symbol === lp.symbol);
            const holdMinutes = matchingTrade?.openedAt
              ? (Date.now() - matchingTrade.openedAt) / 60000
              : 0;

            return {
              symbol: lp.symbol,
              direction: isLong ? "LONG" : "SHORT",
              entryPrice: entryP,
              currentPrice: curP,
              pnlPct: Number(pnlPct.toFixed(2)),
              holdingMinutes: Number(holdMinutes.toFixed(1)),
              stopLoss: matchingTrade?.stopLoss,
              tp1: matchingTrade?.tp1,
            };
          });

          const res = await api.evaluateInFlightPositions({
            strategyMode,
            positions: evalPayload,
          });

          for (const ev of res.evaluations) {
            if (ev.action === "EMERGENCY_CLOSE" || ev.action === "TIMEOUT_CLOSE") {
              botLogger.warn(
                "LLM_ACTION",
                `[LLM EMERGENCY EXIT] ${ev.symbol} (${ev.healthStatus}): ${ev.diagnosis}`
              );
              inFlightClosingSymbolsRef.current.add(ev.symbol);
              try {
                const isClosed = await closeLivePosition(ev.symbol);
                if (isClosed) {
                  const matchingTrade = activeTrades.find((t) => t.symbol === ev.symbol);
                  if (matchingTrade) {
                    closeTrade(matchingTrade.id, matchingTrade.entryPrice, ev.action);
                  }
                } else {
                  botLogger.error(
                    "EXECUTION",
                    `[LLM EMERGENCY EXIT FAILED] Could not close ${ev.symbol} on Binance.`
                  );
                }
              } finally {
                inFlightClosingSymbolsRef.current.delete(ev.symbol);
              }
            } else if (ev.urgency === "HIGH" || ev.healthStatus === "WARNING") {
              botLogger.info(
                "LLM_ASSESS",
                `[LLM POSITION ASSESSMENT] ${ev.symbol} (${ev.action}): ${ev.diagnosis}`
              );
            }
          }
        }
      } catch (evalErr) {
        // Graceful error logging
      } finally {
        isEvaluatingRef.current = false;
      }
    };

    const interval = setInterval(monitorPositions, 3000);
    return () => clearInterval(interval);
  }, [isBinanceConfigured, isSystemActive, livePositions, activeTrades, closeLivePosition, updateStopLoss, fetchRealizedPnl, closeTrade, recordTradeResult]);
}
