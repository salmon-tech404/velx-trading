import type { Direction, TokenSignal, TradingStrategyType } from "../types/squareStudio.types";

/**
 * Entry / TP / SL for a trading-signal post.
 * Source of truth is the backend (`GET /api/square/trade-setup/{symbol}`, square_trade_setup.py),
 * which snaps TPs to real 1h/4h support/resistance and attaches live Binance market facts.
 */
export interface TradeSetup {
  symbol: string;
  direction: Direction;
  strategy: TradingStrategyType;
  price: number;
  entryLow: number;
  entryHigh: number;
  tp1: number;
  tp2: number | null;
  tp3: number | null;
  sl: number;
  slPercent: number;
  entryText: string;
  tp1Text: string;
  tp2Text: string | null;
  tp3Text: string | null;
  slText: string;
  marketFacts: string[];
  marketSummary: string;
}

// Baseline distances from square_trade_setup.py, used only when the backend is unreachable.
const ENTRY_ZONE_WIDTH_PCT = 0.3;
const TP_BASELINE_PCT = { tp1: 0.9, tp2: 2.4, tp3: 4.8 };

export function isLargePriceToken(val: number, symbol?: string): boolean {
  if (val >= 100) return true;
  if (symbol && val >= 50) {
    const cleanSym = symbol
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .replace(/(USDT|USDC|BUSD|FDUSD|PERP)$/, "");
    if (["BTC", "ETH", "BNB"].includes(cleanSym)) {
      return true;
    }
  }
  return false;
}

/** Integers for large-priced tokens, otherwise 4 significant digits (min 2 decimals). */
export function formatLevel(value: number, large: boolean): string {
  if (large) return Math.round(value).toLocaleString("en-US");
  if (value <= 0) return "0";
  const decimals = Math.max(2, 3 - Math.floor(Math.log10(value)));
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function parseChangePct(change?: string): number | null {
  const n = parseFloat((change || "").replace(/[^0-9.+-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function computeLocalTradeSetup(
  token: TokenSignal,
  strategy: TradingStrategyType,
  slPercent: number
): TradeSetup {
  const price = token.rawPrice;
  const isLong = token.direction === "LONG";
  const sign = isLong ? 1 : -1;
  const width = ENTRY_ZONE_WIDTH_PCT / 100;
  const entryLow = isLong ? price * (1 - width) : price;
  const entryHigh = isLong ? price : price * (1 + width);
  const target = (pct: number) => price * (1 + (sign * pct) / 100);
  const tp1 = target(TP_BASELINE_PCT.tp1);
  const tp2 = strategy === "scalping" ? null : target(TP_BASELINE_PCT.tp2);
  const tp3 = strategy === "scalping" ? null : target(TP_BASELINE_PCT.tp3);
  const sl = isLong ? entryLow * (1 - slPercent / 100) : entryHigh * (1 + slPercent / 100);

  const large = isLargePriceToken(price, token.symbol);
  const fmt = (v: number) => formatLevel(v, large);
  let highText = fmt(entryHigh);
  if (fmt(entryLow) === highText) highText = fmt(entryHigh + (large ? 1 : entryHigh * 0.001));

  const change = parseChangePct(token.change);
  const marketFacts = change === null ? [] : [`24h price change: ${change >= 0 ? "+" : ""}${change.toFixed(2)}%`];
  const marketSummary =
    change === null ? "" : `${token.symbol} is ${change >= 0 ? "up" : "down"} ${Math.abs(change).toFixed(2)}% over 24h.`;

  return {
    symbol: token.symbol,
    direction: token.direction,
    strategy,
    price,
    entryLow,
    entryHigh,
    tp1,
    tp2,
    tp3,
    sl,
    slPercent,
    entryText: `${fmt(entryLow)} - ${highText}`,
    tp1Text: fmt(tp1),
    tp2Text: tp2 === null ? null : fmt(tp2),
    tp3Text: tp3 === null ? null : fmt(tp3),
    slText: fmt(sl),
    marketFacts,
    marketSummary,
  };
}

function fromApi(data: any): TradeSetup {
  return {
    symbol: data.symbol,
    direction: data.direction,
    strategy: data.strategy,
    price: data.price,
    entryLow: data.entry_low,
    entryHigh: data.entry_high,
    tp1: data.tp1,
    tp2: data.tp2 ?? null,
    tp3: data.tp3 ?? null,
    sl: data.sl,
    slPercent: data.sl_percent,
    entryText: data.entry_text,
    tp1Text: data.tp1_text,
    tp2Text: data.tp2_text ?? null,
    tp3Text: data.tp3_text ?? null,
    slText: data.sl_text,
    marketFacts: data.market_facts ?? [],
    marketSummary: data.market_summary ?? "",
  };
}

export async function fetchTradeSetup(
  token: TokenSignal,
  strategy: TradingStrategyType,
  slPercent: number
): Promise<TradeSetup> {
  try {
    const params = new URLSearchParams({
      direction: token.direction,
      strategy,
      sl_percent: String(slPercent),
      price: String(token.rawPrice),
    });
    const resp = await fetch(`/api/square/trade-setup/${token.key}?${params}`);
    if (resp.ok) {
      const data = await resp.json();
      if (data?.entry_text && data?.tp1_text) return fromApi(data);
    }
  } catch (err) {
    console.warn("trade-setup fetch failed, using local baseline levels:", err);
  }
  return computeLocalTradeSetup(token, strategy, slPercent);
}
