/**
 * Unified Crypto-Only Symbol Filter for Binance Futures
 * Excludes TradFi Perpetuals (Equities/Stocks, Commodities, Indices, Stablecoins, Synthetics).
 * Ensures the bot only scans and trades genuine cryptocurrency perpetual contracts.
 */

export const KNOWN_NON_CRYPTO_SYMBOLS: ReadonlySet<string> = new Set([
  // Stablecoins & Fiat currencies
  "USDCUSDT",
  "FDUSDUSDT",
  "TUSDUSDT",
  "BUSDUSDT",
  "EURUSDT",
  "DAIUSDT",
  "USDPUSDT",
  "AEURUSDT",
  "USDSUSDT",

  // Indices & Synthetic baskets
  "DEFIUSDT",
  "BTCDOMUSDT",
  "ALLUSDT",
  "SPYUSDT",
  "QQQUSDT",
  "IWMUSDT",
  "TQQQUSDT",
  "SQQQUSDT",
  "KODEX200USDT",
  "GDXUSDT",
  "UVXYUSDT",
  "XLEUSDT",
  "EWZUSDT",
  "EWYUSDT",
  "EWJUSDT",
  "EWTUSDT",
  "XBIUSDT",
  "TMFUSDT",
  "TBTUSDT",
  "BITOUSDT",
  "SMHUSDT",
  "SOXLUSDT",
  "SOXSUSDT",
  "TZAUSDT",
  "SPCXUSDT",
  "SPCXUSD1",
  "CSOPSKHYNIX2LUSDT",
  "CSOPSAMSUNG2LUSDT",
  "NVDLUSDT",
  "TSLLUSDT",

  // Precious metals & Commodities
  "XAUUSDT",
  "XAGUSDT",
  "XPTUSDT",
  "XPDUSDT",
  "COPPERUSDT",
  "CLUSDT",
  "BZUSDT",
  "NATGASUSDT",

  // US, HK, KR, CN Equities (TradFi Stocks)
  "INTCUSDT",
  "TSLAUSDT",
  "NVDAUSDT",
  "AAPLUSDT",
  "AMZNUSDT",
  "MSFTUSDT",
  "GOOGLUSDT",
  "PLTRUSDT",
  "COINUSDT",
  "MSTRUSDT",
  "HOODUSDT",
  "CRCLUSDT",
  "PAYPUSDT",
  "METAUSDT",
  "TSMUSDT",
  "MUUSDT",
  "SNDKUSDT",
  "AVGOUSDT",
  "BABAUSDT",
  "AMDUSDT",
  "QCOMUSDT",
  "USARUSDT",
  "LITEUSDT",
  "ORCLUSDT",
  "DISUSDT",
  "UBERUSDT",
  "CSCOUSDT",
  "HDUSDT",
  "MRVLUSDT",
  "CRWVUSDT",
  "WMTUSDT",
  "JPMUSDT",
  "VUSDT",
  "BRKBUSDT",
  "FLNCUSDT",
  "DRAMUSDT",
  "RKLBUSDT",
  "CBRSUSDT",
  "OPENAIUSDT",
  "NBISUSDT",
  "WDCUSDT",
  "ARMUSDT",
  "BEUSDT",
  "COHRUSDT",
  "QNTXUSDT",
  "LLYUSDT",
  "NVOUSDT",
  "BBXUSDT",
  "NOKUSDT",
  "ASTSUSDT",
  "SKHYNIXUSDT",
  "SAMSUNGUSDT",
  "HYUNDAIUSDT",
  "ANTHROPICUSDT",
  "DELLUSDT",
  "IBMUSDT",
  "NOWUSDT",
  "CRMUSDT",
  "IRENUSDT",
  "ONDSUSDT",
  "BXUSDT",
  "HPEUSDT",
  "AMATUSDT",
  "CRWDUSDT",
  "CRDOUSDT",
  "AAOIUSDT",
  "AXTIUSDT",
  "NFLXUSDT",
  "COSTUSDT",
  "URNMUSDT",
  "HIMSUSDT",
  "EBAYUSDT",
  "ZMUSDT",
  "DKNGUSDT",
  "RIVNUSDT",
  "GMEUSDT",
  "BMNRUSDT",
  "ADBEUSDT",
  "GLWUSDT",
  "STXXUSDT",
  "ASMLUSDT",
  "LRCXUSDT",
  "KLACUSDT",
  "ALABUSDT",
  "SMCIUSDT",
  "CIENUSDT",
  "KORUUSDT",
  "SONYUSDT",
  "MVLLUSDT",
  "STRCUSDT",
  "CATUSDT",
  "TXNUSDT",
  "FLEXUSDT",
  "TERUSDT",
  "TTWOUSDT",
  "KSTRUSDT",
  "BSPUSDT",
  "BOTUSDT",
  "WENUSDT",
  "INTWUSDT",
  "SNXXUSDT",
  "BNCUSDT",
  "FWDIUSDT",
  "GEVUSDT",
  "VRTUSDT",
  "SNOWUSDT",
  "APPUSDT",
  "SKHYUSDT",
  "MUUUSDT",
  "MINIMAXUSDT",
  "ZHIPUUSDT",
  "HK0700USDT",
  "HK1810USDT",
  "TENCENTUSDT",
  "SHAZUSDT",
  "SOFIUSDT",
  "PANWUSDT",
  "PENGUSDT",
  "POPMARTUSDT",
  "PYPLUSDT",
  "GSUSDT",
  "GIGADEVUSDT",
  "KOUSDT",
  "RDDTUSDT",
  "KUAISHOUUSDT",
  "MEITUANUSDT",
  "ZHONGJIUSDT",
  "SAMSUNGEMUSDT",
  "HANMIUSDT",
  "LGELECTRONICSUSDT",
  "NAVERUSDT",
  "NETUSDT",
  "VSTUSDT",
  "SHOPUSDT",
  "LYTEUSDT",
  "CXMTUSDT",
  "UNITREEUSDT",
  "SKUUUSDT",
  "SKDDUSDT",
  "RAMUSDT",
  "DJTUSDT",
  "MRNAUSDT",
  "TEMUSDT",
  "MRKUSDT",
  "IONQUSDT",
  "MARAUSDT",
  "PDDUSDT",
  "HK0625USDT",
  "DDOGUSDT",
  "TEAMUSDT",
  "MDBUSDT",
  "ZSUSDT",
  "GTLBUSDT",
  "GPROUSDT",
  "BYDUSDT",
  "HK0992USDT",
]);

// Dynamic cache of non-crypto symbols fetched from Binance exchangeInfo
const dynamicNonCryptoSet = new Set<string>(KNOWN_NON_CRYPTO_SYMBOLS);
let lastExchangeInfoSyncTime = 0;
const SYNC_TTL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Periodically sync with /fapi/v1/exchangeInfo to dynamically discover
 * any newly listed TradFi equities, commodities, or non-coin perpetuals.
 */
export async function syncTradFiExclusionList(): Promise<void> {
  const now = Date.now();
  if (now - lastExchangeInfoSyncTime < SYNC_TTL_MS) return;

  try {
    const res = await fetch("https://fapi.binance.com/fapi/v1/exchangeInfo");
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data?.symbols)) {
      for (const s of data.symbols) {
        const isNonCoin =
          s.underlyingType !== "COIN" ||
          s.contractType !== "PERPETUAL" ||
          (Array.isArray(s.underlyingSubType) && s.underlyingSubType.includes("TradFi"));

        if (isNonCoin && typeof s.symbol === "string") {
          dynamicNonCryptoSet.add(s.symbol.toUpperCase());
        }
      }
      lastExchangeInfoSyncTime = now;
    }
  } catch {
    // Non-fatal, KNOWN_NON_CRYPTO_SYMBOLS static set serves as resilient baseline
  }
}

// Trigger background sync without blocking
if (typeof window !== "undefined") {
  syncTradFiExclusionList().catch(() => {});
}

/**
 * Determine if a symbol is a genuine Crypto perpetual contract.
 * Returns false for all TradFi stocks, ETFs, commodities, stablecoins, quarterly deliveries, and leveraged tokens.
 */
export function isCryptoPerpetual(symbol: string): boolean {
  if (!symbol) return false;
  const sym = symbol.replace("/", "").replace("-", "").toUpperCase();
  // Exclude non-ASCII symbols (e.g. Chinese characters like 龙虾USDT)
  if (!/^[\x00-\x7F]+$/.test(sym)) return false;
  if (!sym.endsWith("USDT")) return false;
  // Exclude delivery futures with date suffixes like _260925
  if (sym.includes("_")) return false;
  // Exclude leveraged tokens like BTCUPUSDT, BTCDOWNUSDT
  if (sym.includes("UPUSDT") || sym.includes("DOWNUSDT")) return false;
  // Exclude known TradFi stocks, commodities, indices, and stablecoins
  if (dynamicNonCryptoSet.has(sym) || KNOWN_NON_CRYPTO_SYMBOLS.has(sym)) return false;
  return true;
}

/**
 * Filter an array of items with a .symbol property to include only valid crypto perpetuals.
 */
export function filterCryptoTickers<T extends { symbol: string }>(tickers: T[]): T[] {
  return tickers.filter((t) => t.symbol && isCryptoPerpetual(t.symbol));
}
