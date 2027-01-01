import { describe, it, expect } from "vitest";
import { isCryptoPerpetual, filterCryptoTickers, KNOWN_NON_CRYPTO_SYMBOLS } from "../cryptoSymbols";

describe("cryptoSymbols filter module", () => {
  it("strictly approves standard crypto perpetual symbols", () => {
    expect(isCryptoPerpetual("BTCUSDT")).toBe(true);
    expect(isCryptoPerpetual("ETHUSDT")).toBe(true);
    expect(isCryptoPerpetual("SOLUSDT")).toBe(true);
    expect(isCryptoPerpetual("DOGEUSDT")).toBe(true);
    expect(isCryptoPerpetual("ADAUSDT")).toBe(true);
    expect(isCryptoPerpetual("AVAXUSDT")).toBe(true);
    expect(isCryptoPerpetual("LINKUSDT")).toBe(true);
  });

  it("strictly rejects TradFi stock/equity perpetuals", () => {
    expect(isCryptoPerpetual("INTCUSDT")).toBe(false);
    expect(isCryptoPerpetual("TSLAUSDT")).toBe(false);
    expect(isCryptoPerpetual("NVDAUSDT")).toBe(false);
    expect(isCryptoPerpetual("AAPLUSDT")).toBe(false);
    expect(isCryptoPerpetual("MSFTUSDT")).toBe(false);
    expect(isCryptoPerpetual("MSTRUSDT")).toBe(false);
    expect(isCryptoPerpetual("COINUSDT")).toBe(false);
    expect(isCryptoPerpetual("PLTRUSDT")).toBe(false);
    expect(isCryptoPerpetual("GOOGLUSDT")).toBe(false);
    expect(isCryptoPerpetual("AMZNUSDT")).toBe(false);
  });

  it("strictly rejects commodities and indices", () => {
    expect(isCryptoPerpetual("XAUUSDT")).toBe(false);
    expect(isCryptoPerpetual("XAGUSDT")).toBe(false);
    expect(isCryptoPerpetual("COPPERUSDT")).toBe(false);
    expect(isCryptoPerpetual("SPYUSDT")).toBe(false);
    expect(isCryptoPerpetual("QQQUSDT")).toBe(false);
    expect(isCryptoPerpetual("DEFIUSDT")).toBe(false);
    expect(isCryptoPerpetual("BTCDOMUSDT")).toBe(false);
  });

  it("strictly rejects stablecoins and fiat pairs", () => {
    expect(isCryptoPerpetual("USDCUSDT")).toBe(false);
    expect(isCryptoPerpetual("FDUSDUSDT")).toBe(false);
    expect(isCryptoPerpetual("TUSDUSDT")).toBe(false);
    expect(isCryptoPerpetual("EURUSDT")).toBe(false);
    expect(isCryptoPerpetual("BUSDUSDT")).toBe(false);
  });

  it("strictly rejects quarterly delivery contracts and leveraged tokens", () => {
    expect(isCryptoPerpetual("BTCUSDT_260925")).toBe(false);
    expect(isCryptoPerpetual("ETHUSDT_260925")).toBe(false);
    expect(isCryptoPerpetual("BTCUPUSDT")).toBe(false);
    expect(isCryptoPerpetual("BTCDOWNUSDT")).toBe(false);
  });

  it("filterCryptoTickers filters out non-crypto tokens properly", () => {
    const mixed = [
      { symbol: "BTCUSDT", price: 65000 },
      { symbol: "INTCUSDT", price: 97 },
      { symbol: "ETHUSDT", price: 3500 },
      { symbol: "TSLAUSDT", price: 250 },
      { symbol: "SOLUSDT", price: 150 },
      { symbol: "XAUUSDT", price: 2500 },
    ];
    const filtered = filterCryptoTickers(mixed);
    expect(filtered.map((x) => x.symbol)).toEqual(["BTCUSDT", "ETHUSDT", "SOLUSDT"]);
  });

  it("KNOWN_NON_CRYPTO_SYMBOLS contains over 180 TradFi & non-crypto symbols", () => {
    expect(KNOWN_NON_CRYPTO_SYMBOLS.size).toBeGreaterThan(180);
  });
});
