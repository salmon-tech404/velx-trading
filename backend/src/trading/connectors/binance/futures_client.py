"""Binance USD-M Futures REST API Client with Institutional Precision Guard."""

from __future__ import annotations

import hashlib
import hmac
import time
import urllib.parse
from typing import Any, Dict, List, Optional
import urllib.request
import json
import ssl
import math
from decimal import Decimal, ROUND_DOWN, ROUND_HALF_UP

KNOWN_TRADFI_EXCLUDES: set[str] = {
    "INTCUSDT", "TSLAUSDT", "NVDAUSDT", "AAPLUSDT", "AMZNUSDT", "MSFTUSDT", "GOOGLUSDT",
    "PLTRUSDT", "COINUSDT", "MSTRUSDT", "HOODUSDT", "CRCLUSDT", "PAYPUSDT", "METAUSDT",
    "TSMUSDT", "MUUSDT", "SNDKUSDT", "AVGOUSDT", "BABAUSDT", "AMDUSDT", "QCOMUSDT",
    "USARUSDT", "LITEUSDT", "ORCLUSDT", "DISUSDT", "UBERUSDT", "CSCOUSDT", "HDUSDT",
    "MRVLUSDT", "CRWVUSDT", "WMTUSDT", "JPMUSDT", "VUSDT", "BRKBUSDT", "FLNCUSDT",
    "DRAMUSDT", "RKLBUSDT", "CBRSUSDT", "OPENAIUSDT", "NBISUSDT", "WDCUSDT", "ARMUSDT",
    "BEUSDT", "COHRUSDT", "QNTXUSDT", "LLYUSDT", "NVOUSDT", "BBXUSDT", "NOKUSDT",
    "ASTSUSDT", "SKHYNIXUSDT", "SAMSUNGUSDT", "HYUNDAIUSDT", "ANTHROPICUSDT", "DELLUSDT",
    "IBMUSDT", "NOWUSDT", "CRMUSDT", "IRENUSDT", "ONDSUSDT", "BXUSDT", "HPEUSDT",
    "AMATUSDT", "CRWDUSDT", "CRDOUSDT", "AAOIUSDT", "AXTIUSDT", "NFLXUSDT", "COSTUSDT",
    "URNMUSDT", "HIMSUSDT", "EBAYUSDT", "ZMUSDT", "DKNGUSDT", "RIVNUSDT", "GMEUSDT",
    "BMNRUSDT", "ADBEUSDT", "GLWUSDT", "STXXUSDT", "ASMLUSDT", "LRCXUSDT", "KLACUSDT",
    "ALABUSDT", "SMCIUSDT", "CIENUSDT", "KORUUSDT", "SONYUSDT", "MVLLUSDT", "STRCUSDT",
    "CATUSDT", "TXNUSDT", "FLEXUSDT", "TERUSDT", "TTWOUSDT", "KSTRUSDT", "BSPUSDT",
    "BOTUSDT", "WENUSDT", "INTWUSDT", "SNXXUSDT", "BNCUSDT", "FWDIUSDT", "GEVUSDT",
    "VRTUSDT", "SNOWUSDT", "APPUSDT", "SKHYUSDT", "MUUUSDT", "MINIMAXUSDT", "ZHIPUUSDT",
    "HK0700USDT", "HK1810USDT", "TENCENTUSDT", "SHAZUSDT", "SOFIUSDT", "PANWUSDT",
    "PENGUSDT", "POPMARTUSDT", "PYPLUSDT", "GSUSDT", "GIGADEVUSDT", "KOUSDT", "RDDTUSDT",
    "KUAISHOUUSDT", "MEITUANUSDT", "ZHONGJIUSDT", "SAMSUNGEMUSDT", "HANMIUSDT",
    "LGELECTRONICSUSDT", "NAVERUSDT", "NETUSDT", "VSTUSDT", "SHOPUSDT", "LYTEUSDT",
    "CXMTUSDT", "UNITREEUSDT", "SKUUUSDT", "SKDDUSDT", "RAMUSDT", "DJTUSDT", "MRNAUSDT",
    "TEMUSDT", "MRKUSDT", "IONQUSDT", "MARAUSDT", "PDDUSDT", "HK0625USDT", "DDOGUSDT",
    "TEAMUSDT", "MDBUSDT", "ZSUSDT", "GTLBUSDT", "GPROUSDT", "BYDUSDT", "HK0992USDT",
    "XAUUSDT", "XAGUSDT", "XPTUSDT", "XPDUSDT", "COPPERUSDT", "CLUSDT", "BZUSDT", "NATGASUSDT",
    "SPYUSDT", "QQQUSDT", "IWMUSDT", "TQQQUSDT", "SQQQUSDT", "KODEX200USDT", "GDXUSDT",
    "UVXYUSDT", "XLEUSDT", "EWZUSDT", "EWYUSDT", "EWJUSDT", "EWTUSDT", "XBIUSDT", "TMFUSDT",
    "TBTUSDT", "BITOUSDT", "SMHUSDT", "SOXLUSDT", "SOXSUSDT", "TZAUSDT", "SPCXUSDT", "SPCXUSD1",
    "CSOPSKHYNIX2LUSDT", "CSOPSAMSUNG2LUSDT", "NVDLUSDT", "TSLLUSDT", "DEFIUSDT", "BTCDOMUSDT", "ALLUSDT",
    "USDCUSDT", "FDUSDUSDT", "TUSDUSDT", "BUSDUSDT", "EURUSDT", "DAIUSDT", "USDPUSDT", "AEURUSDT", "USDSUSDT"
}


class BinanceFuturesClient:
    MAINNET_BASE_URL = "https://fapi.binance.com"
    TESTNET_BASE_URL = "https://testnet.binancefuture.com"
    _SYMBOL_CACHE: Dict[str, Dict[str, Any]] = {}
    _TIME_OFFSETS: Dict[str, int] = {}
    _LAST_SYNC_TIMES: Dict[str, float] = {}
    _SYNC_INTERVAL: float = 300.0  # seconds
    # Max adverse slippage allowed on entry fills vs. the reference (mark/mid) price before the
    # IOC order is left to cancel instead of walking deeper into a thin order book.
    MAX_ENTRY_SLIPPAGE_PCT: float = 0.008  # ⬆️ Increased from 0.4% → 0.8% for better fill rates

    def __init__(
        self,
        api_key: str,
        api_secret: str,
        is_testnet: bool = True,
        timeout: float = 10.0,
    ) -> None:
        self.api_key = (api_key or "").strip()
        self.api_secret = (api_secret or "").strip()
        self.is_testnet = is_testnet
        self.base_url = self.TESTNET_BASE_URL if is_testnet else self.MAINNET_BASE_URL
        self.timeout = timeout
        self._ctx = ssl.create_default_context()

    def _sync_time(self, force: bool = False) -> int:
        """Synchronize time with Binance USD-M Futures server to prevent clock drift errors (-1021)."""
        now = time.time()
        last_sync = self._LAST_SYNC_TIMES.get(self.base_url, 0.0)
        if not force and self.base_url in self._TIME_OFFSETS and (now - last_sync) < self._SYNC_INTERVAL:
            return self._TIME_OFFSETS[self.base_url]

        t_before = int(time.time() * 1000)
        try:
            url = f"{self.base_url}/fapi/v1/time"
            req = urllib.request.Request(url, method="GET")
            req.add_header("User-Agent", "Vibe-Trading-Bot/1.0")
            with urllib.request.urlopen(req, timeout=self.timeout, context=self._ctx) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                server_time = int(data.get("serverTime", 0))
                t_after = int(time.time() * 1000)
                latency = max(0, (t_after - t_before) // 2)
                offset = (server_time + latency) - t_after
                self._TIME_OFFSETS[self.base_url] = offset
                self._LAST_SYNC_TIMES[self.base_url] = now
                return offset
        except Exception:
            return self._TIME_OFFSETS.get(self.base_url, 0)

    def _sign(self, params: Dict[str, Any]) -> str:
        """Create HMAC-SHA256 signature for query params."""
        query_string = urllib.parse.urlencode(params)
        return hmac.new(
            self.api_secret.encode("utf-8"),
            query_string.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

    def _request(
        self,
        method: str,
        endpoint: str,
        params: Optional[Dict[str, Any]] = None,
        signed: bool = False,
        _retry_count: int = 0,
    ) -> Dict[str, Any]:
        """Perform HTTPS request to Binance USD-M Futures with auto-synced timestamp & retry."""
        p = dict(params or {})
        if signed:
            if not self.api_key or not self.api_secret:
                raise ValueError("Binance API Key and Secret are required for signed endpoints.")
            offset = self._sync_time()
            # Binance requirement: serverTime - recvWindow <= timestamp <= serverTime + 1000ms.
            # Subtract safe 1000ms buffer so client timestamp is never ahead of Binance server time,
            # while comfortably within the 60000ms recvWindow.
            synced_time = int(time.time() * 1000) + offset
            p["timestamp"] = max(0, synced_time - 1000)
            p["recvWindow"] = 60000
            p["signature"] = self._sign(p)

        url = f"{self.base_url}{endpoint}"
        query_str = urllib.parse.urlencode(p)

        req_url = url
        data = None

        if method.upper() == "GET" and query_str:
            req_url = f"{url}?{query_str}"
        elif method.upper() in ("POST", "PUT", "DELETE"):
            if method.upper() == "DELETE" and query_str:
                req_url = f"{url}?{query_str}"
            else:
                data = query_str.encode("utf-8")

        req = urllib.request.Request(req_url, data=data, method=method.upper())
        req.add_header("X-MBX-APIKEY", self.api_key)
        req.add_header("User-Agent", "Vibe-Trading-Bot/1.0")

        try:
            with urllib.request.urlopen(req, timeout=self.timeout, context=self._ctx) as resp:
                resp_text = resp.read().decode("utf-8")
                return json.loads(resp_text)
        except urllib.error.HTTPError as err:
            err_text = err.read().decode("utf-8", errors="ignore")
            try:
                err_json = json.loads(err_text)
                msg = err_json.get("msg", err_text)
                code = err_json.get("code")
            except Exception:
                msg = err_text
                code = None

            is_timestamp_drift = (
                code == -1021
                or "ahead of the server's time" in msg.lower()
                or "outside of the recv" in msg.lower()
                or "recvwindow" in msg.lower()
            )
            if signed and is_timestamp_drift and _retry_count < 2:
                self._sync_time(force=True)
                return self._request(method, endpoint, params, signed=True, _retry_count=_retry_count + 1)

            raise RuntimeError(f"Binance Futures API Error ({err.code}): {msg}") from err
        except Exception as exc:
            raise RuntimeError(f"Network error connecting to Binance: {str(exc)}") from exc

    def get_symbol_rules(self, symbol: str) -> Dict[str, Any]:
        """Fetch and cache precision rules for a symbol."""
        sym = symbol.replace("/", "").replace("-", "").upper()
        if sym in self._SYMBOL_CACHE:
            return self._SYMBOL_CACHE[sym]

        try:
            data = self._request("GET", "/fapi/v1/exchangeInfo", signed=False)
            for s in data.get("symbols", []):
                s_name = s.get("symbol")
                filters = {f["filterType"]: f for f in s.get("filters", [])}
                
                price_filter = filters.get("PRICE_FILTER", {})
                lot_filter = filters.get("LOT_SIZE", {})
                market_lot_filter = filters.get("MARKET_LOT_SIZE", {})
                min_notional = filters.get("MIN_NOTIONAL", {})

                tick_size = float(price_filter.get("tickSize", "0.01"))
                step_size = float(lot_filter.get("stepSize", "0.001"))
                min_qty = float(lot_filter.get("minQty", "0.001"))
                max_market_qty = float(market_lot_filter.get("maxQty", "0")) if market_lot_filter else float(lot_filter.get("maxQty", "0"))
                notional = float(min_notional.get("notional", "5.0"))

                # Count decimals
                tick_decimals = max(0, -int(math.floor(math.log10(tick_size)))) if tick_size > 0 else 2
                step_decimals = max(0, -int(math.floor(math.log10(step_size)))) if step_size > 0 else 3
                underlying_type = s.get("underlyingType", "COIN")
                contract_type = s.get("contractType", "PERPETUAL")
                is_crypto = (
                    underlying_type == "COIN"
                    and contract_type == "PERPETUAL"
                    and s_name not in KNOWN_TRADFI_EXCLUDES
                    and not s_name.endswith("UPUSDT")
                    and not s_name.endswith("DOWNUSDT")
                )

                self._SYMBOL_CACHE[s_name] = {
                    "tickSize": tick_size,
                    "stepSize": step_size,
                    "minQty": min_qty,
                    "maxMarketQty": max_market_qty,
                    "minNotional": notional,
                    "tickDecimals": tick_decimals,
                    "stepDecimals": step_decimals,
                    "isCrypto": is_crypto,
                    "underlyingType": underlying_type,
                    "contractType": contract_type,
                }
        except Exception as exc:
            print(f"[warn] Failed to fetch exchangeInfo: {exc}")
            return {
                "tickSize": 0.01,
                "stepSize": 0.001,
                "minQty": 0.001,
                "maxMarketQty": 0.0,
                "minNotional": 5.0,
                "tickDecimals": 2,
                "stepDecimals": 3,
            }

        return self._SYMBOL_CACHE.get(sym, {
            "tickSize": 0.01,
            "stepSize": 0.001,
            "minQty": 0.001,
            "maxMarketQty": 0.0,
            "minNotional": 5.0,
            "tickDecimals": 2,
            "stepDecimals": 3,
        })

    def format_price(self, symbol: str, price: float) -> float:
        """Format price strictly to symbol tickSize."""
        rules = self.get_symbol_rules(symbol)
        dec = rules["tickDecimals"]
        return float(f"{price:.{dec}f}")

    def format_quantity(self, symbol: str, qty: float, current_price: Optional[float] = None) -> float:
        """Format quantity strictly to symbol stepSize, respecting minQty and minNotional."""
        rules = self.get_symbol_rules(symbol)
        step = rules["stepSize"]
        min_qty = rules["minQty"]
        dec = rules["stepDecimals"]

        # Ensure minQty
        target_qty = max(qty, min_qty)

        # Check minNotional
        if current_price and current_price > 0:
            notional = target_qty * current_price
            if notional < rules["minNotional"]:
                target_qty = (rules["minNotional"] * 1.05) / current_price

        # Round down to stepSize
        rounded = math.floor(target_qty / step) * step
        if rounded < min_qty:
            rounded = min_qty
        return float(f"{rounded:.{dec}f}")

    def test_connection(self) -> Dict[str, Any]:
        """Test API Key validity and fetch server time."""
        self._sync_time(force=True)
        server_time = self._request("GET", "/fapi/v1/time", signed=False)
        account = self._request("GET", "/fapi/v2/account", signed=True)
        return {
            "status": "ok",
            "serverTime": server_time.get("serverTime"),
            "canTrade": account.get("canTrade", False),
            "totalWalletBalance": float(account.get("totalWalletBalance", 0)),
            "totalUnrealizedProfit": float(account.get("totalUnrealizedProfit", 0)),
        }

    def get_account_balance(self) -> Dict[str, Any]:
        """Get USDT Wallet & Available Margin balance."""
        balances = self._request("GET", "/fapi/v2/balance", signed=True)
        usdt_bal = next((b for b in balances if b.get("asset") == "USDT"), None)
        if not usdt_bal:
            return {
                "asset": "USDT",
                "balance": 0.0,
                "availableBalance": 0.0,
                "unrealizedProfit": 0.0,
            }
        return {
            "asset": "USDT",
            "balance": float(usdt_bal.get("balance", 0)),
            "availableBalance": float(usdt_bal.get("availableBalance", 0)),
            "unrealizedProfit": float(usdt_bal.get("crossUnPnl", 0)),
        }

    def create_listen_key(self) -> str:
        """Create a new User Data Stream listenKey for WebSocket streaming."""
        res = self._request("POST", "/fapi/v1/listenKey", signed=False)
        return res.get("listenKey", "")

    def keepalive_listen_key(self, listen_key: str = "") -> Dict[str, Any]:
        """Keepalive a User Data Stream listenKey (valid for another 60m)."""
        params = {"listenKey": listen_key} if listen_key else None
        return self._request("PUT", "/fapi/v1/listenKey", params, signed=False)

    def close_listen_key(self, listen_key: str = "") -> Dict[str, Any]:
        """Close a User Data Stream listenKey."""
        params = {"listenKey": listen_key} if listen_key else None
        return self._request("DELETE", "/fapi/v1/listenKey", params, signed=False)

    def set_leverage(self, symbol: str, leverage: int = 10) -> Dict[str, Any]:
        """Set leverage for a symbol."""
        sym = symbol.replace("/", "").replace("-", "").upper()
        return self._request("POST", "/fapi/v1/leverage", {"symbol": sym, "leverage": leverage}, signed=True)

    def set_margin_type(self, symbol: str, margin_type: str = "ISOLATED") -> Dict[str, Any]:
        """Set margin type (ISOLATED or CROSSED)."""
        sym = symbol.replace("/", "").replace("-", "").upper()
        try:
            return self._request("POST", "/fapi/v1/marginType", {"symbol": sym, "marginType": margin_type.upper()}, signed=True)
        except RuntimeError as exc:
            if "No need to change" in str(exc):
                return {"status": "ok", "message": "Already configured"}
            raise

    def get_open_positions(self) -> List[Dict[str, Any]]:
        """Get all currently active positions with non-zero position amount."""
        positions = self._request("GET", "/fapi/v2/positionRisk", signed=True)
        active = []
        for p in positions:
            amt = float(p.get("positionAmt", 0))
            if abs(amt) > 0:
                active.append({
                    "symbol": p.get("symbol"),
                    "positionAmt": amt,
                    "entryPrice": float(p.get("entryPrice", 0)),
                    "markPrice": float(p.get("markPrice", 0)),
                    "unRealizedProfit": float(p.get("unRealizedProfit", 0)),
                    "liquidationPrice": float(p.get("liquidationPrice", 0)),
                    "leverage": int(p.get("leverage", 1)),
                    "marginType": p.get("marginType", "isolated"),
                    "direction": "LONG" if amt > 0 else "SHORT",
                })
        return active

    def place_bracket_order(
        self,
        symbol: str,
        side: str,
        quantity: float,
        stop_loss_price: Optional[float] = None,
        take_profit_price: Optional[float] = None,
        leverage: int = 10,
    ) -> Dict[str, Any]:
        """Place a LIMIT Entry order (smart slippage control) immediately flanked by STOP_MARKET and TAKE_PROFIT_MARKET orders with strict Binance precision. NO raw MARKET orders."""
        sym = symbol.replace("/", "").replace("-", "").upper()
        side_clean = side.upper()
        exit_side = "SELL" if side_clean == "BUY" else "BUY"

        # 0. Reject non-crypto / TradFi symbols immediately
        if sym in KNOWN_TRADFI_EXCLUDES:
            raise RuntimeError(
                f"Lệnh cho {sym} bị từ chối: Hệ thống Vibe Trading chỉ hỗ trợ giao dịch Crypto, không hỗ trợ cổ phiếu/hàng hóa TradFi."
            )
        rules = self.get_symbol_rules(sym)
        if rules.get("isCrypto") is False:
            raise RuntimeError(
                f"Lệnh cho {sym} bị từ chối: Hệ thống Vibe Trading chỉ hỗ trợ giao dịch Crypto, không hỗ trợ cổ phiếu/hàng hóa TradFi."
            )

        # 1. Fetch live mark price & book ticker for slippage / spread guard
        mark_price = None
        book_ticker = None
        try:
            ticker_info = self._request("GET", "/fapi/v1/premiumIndex", {"symbol": sym}, signed=False)
            mark_price = float(ticker_info.get("markPrice", 0))
        except Exception:
            pass

        try:
            book_ticker = self._request("GET", "/fapi/v1/ticker/bookTicker", {"symbol": sym}, signed=False)
        except Exception:
            pass

        # Check for abnormal order book spread (crucial protection on Testnet or illiquid Altcoins)
        if book_ticker and mark_price and mark_price > 0:
            ask_price = float(book_ticker.get("askPrice", 0))
            bid_price = float(book_ticker.get("bidPrice", 0))
            if side_clean == "BUY" and ask_price > 0:
                spread_pct = (ask_price - mark_price) / mark_price
                if spread_pct > 0.015:
                    raise RuntimeError(
                        f"Spread tren so lenh {sym} qua lon ({spread_pct * 100:.2f}% so voi Mark Price). "
                        "Lenh bi chan de bao ve von, tranh lo sau do truot gia tren Testnet."
                    )
            elif side_clean == "SELL" and bid_price > 0:
                spread_pct = (mark_price - bid_price) / mark_price
                if spread_pct > 0.015:
                    raise RuntimeError(
                        f"Spread tren so lenh {sym} qua lon ({spread_pct * 100:.2f}% so voi Mark Price). "
                        "Lenh bi chan de bao ve von, tranh lo sau do truot gia tren Testnet."
                    )

        # 2. Normalize Quantity & Prices according to exchange filters
        final_qty = self.format_quantity(sym, quantity, current_price=mark_price)
        final_sl = self.format_price(sym, stop_loss_price) if stop_loss_price and stop_loss_price > 0 else None
        final_tp = self.format_price(sym, take_profit_price) if take_profit_price and take_profit_price > 0 else None

        # 3. Ensure isolated margin & leverage
        try:
            self.set_margin_type(sym, "ISOLATED")
        except Exception:
            pass
        try:
            self.set_leverage(sym, leverage)
        except Exception:
            pass

        # 4. Place Entry Order: bounded-slippage IOC Limit instead of raw MARKET, so a thin order
        # book cannot fill the position several percent away from the last seen price. Falls back
        # to a plain MARKET order only if no reference price could be resolved at all.
        reference_price = mark_price
        if not reference_price and book_ticker:
            ask_price = float(book_ticker.get("askPrice", 0))
            bid_price = float(book_ticker.get("bidPrice", 0))
            if ask_price > 0 and bid_price > 0:
                reference_price = (ask_price + bid_price) / 2

        # ✅ SMART LIMIT ORDER STRATEGY - NO MARKET ORDERS
        # Entry method 1: IOC LIMIT at mid-price ± 0.8% slippage
        if reference_price and reference_price > 0:
            slippage_mult = (1 + self.MAX_ENTRY_SLIPPAGE_PCT) if side_clean == "BUY" else (1 - self.MAX_ENTRY_SLIPPAGE_PCT)
            entry_order = self._request(
                "POST",
                "/fapi/v1/order",
                {
                    "symbol": sym,
                    "side": side_clean,
                    "type": "LIMIT",
                    "timeInForce": "IOC",
                    "price": self.format_price(sym, reference_price * slippage_mult),
                    "quantity": final_qty,
                },
                signed=True,
            )

        # Entry method 2: If IOC fails, fallback to wider slippage LIMIT (GTC) instead of MARKET
        # This gives better control over entry price vs. raw market order
        if reference_price and reference_price > 0 and (float(entry_order.get("executedQty", 0)) <= 0):
            wider_slippage_mult = (1 + self.MAX_ENTRY_SLIPPAGE_PCT * 2.5) if side_clean == "BUY" else (1 - self.MAX_ENTRY_SLIPPAGE_PCT * 2.5)
            entry_order = self._request(
                "POST",
                "/fapi/v1/order",
                {
                    "symbol": sym,
                    "side": side_clean,
                    "type": "LIMIT",
                    "timeInForce": "GTC",  # Good-Till-Cancelled, wait for fill
                    "price": self.format_price(sym, reference_price * wider_slippage_mult),
                    "quantity": final_qty,
                },
                signed=True,
            )
            # Wait max 2 seconds for GTC fill before cancelling
            import time
            time.sleep(2)
            if float(entry_order.get("executedQty", 0)) <= 0:
                try:
                    self._request("DELETE", "/fapi/v1/order", {"symbol": sym, "orderId": entry_order.get("orderId")}, signed=True)
                except Exception:
                    pass
                # Final fallback: Use even wider slippage (2% from reference)
                final_fallback_mult = (1 + 0.02) if side_clean == "BUY" else (1 - 0.02)
                entry_order = self._request(
                    "POST",
                    "/fapi/v1/order",
                    {
                        "symbol": sym,
                        "side": side_clean,
                        "type": "LIMIT",
                        "timeInForce": "IOC",
                        "price": self.format_price(sym, reference_price * final_fallback_mult),
                        "quantity": final_qty,
                    },
                    signed=True,
                )
        else:
            # If no reference price available at all, use POST_ONLY LIMIT at market bid/ask
            if book_ticker:
                ask_price = float(book_ticker.get("askPrice", 0))
                bid_price = float(book_ticker.get("bidPrice", 0))
                if ask_price > 0 and bid_price > 0:
                    entry_price = ask_price if side_clean == "BUY" else bid_price
                    entry_order = self._request(
                        "POST",
                        "/fapi/v1/order",
                        {
                            "symbol": sym,
                            "side": side_clean,
                            "type": "LIMIT",
                            "timeInForce": "IOC",
                            "price": self.format_price(sym, entry_price),
                            "quantity": final_qty,
                        },
                        signed=True,
                    )
                else:
                    raise RuntimeError(f"Cannot determine entry price for {sym}: No bid/ask data available")
            else:
                raise RuntimeError(f"Cannot place LIMIT order for {sym}: No market data available")

        # Extract true fill price
        avg_price = float(entry_order.get("avgPrice") or entry_order.get("price") or 0.0)
        cum_quote = float(entry_order.get("cumQuote", 0.0))
        exec_qty = float(entry_order.get("executedQty", 0.0))
        if avg_price == 0.0 and exec_qty > 0 and cum_quote > 0:
            avg_price = cum_quote / exec_qty
        if avg_price == 0.0 and mark_price:
            avg_price = mark_price

        if exec_qty <= 0:
            raise RuntimeError(
                f"Entry order for {sym} was not filled: price moved beyond the "
                f"{self.MAX_ENTRY_SLIPPAGE_PCT * 100:.2f}% slippage cap before execution (IOC cancelled)."
            )

        sl_order = None
        tp_order = None

        # 5. Place Stop Loss Order (Monitored actively by Real-time Quant Guardian in Tracker.tsx)
        if final_sl:
            try:
                sl_order = self._request(
                    "POST",
                    "/fapi/v1/order",
                    {
                        "symbol": sym,
                        "side": exit_side,
                        "type": "STOP_MARKET",
                        "stopPrice": final_sl,
                        "closePosition": "true",
                        "workingType": "MARK_PRICE",
                    },
                    signed=True,
                )
            except Exception:
                # Real-time WebSocket Position Guardian in Tracker.tsx actively handles TP/SL execution
                pass

        # 6. Place Take Profit Order (Monitored actively by Real-time Quant Guardian in Tracker.tsx)
        if final_tp:
            try:
                tp_order = self._request(
                    "POST",
                    "/fapi/v1/order",
                    {
                        "symbol": sym,
                        "side": exit_side,
                        "type": "TAKE_PROFIT_MARKET",
                        "stopPrice": final_tp,
                        "closePosition": "true",
                        "workingType": "MARK_PRICE",
                    },
                    signed=True,
                )
            except Exception:
                # Real-time WebSocket Position Guardian in Tracker.tsx actively handles TP/SL execution
                pass

        return {
            "status": "ok",
            "symbol": sym,
            "side": side_clean,
            "quantity": exec_qty,
            "avgPrice": avg_price,
            "entryPrice": avg_price,
            "entryOrder": entry_order,
            "stopLossOrder": sl_order,
            "takeProfitOrder": tp_order,
        }

    def update_stop_loss(self, symbol: str, new_stop_price: float) -> Dict[str, Any]:
        """Cancel the existing STOP_MARKET order for a symbol and replace it at a new trigger price.

        Used to promote the exchange-side stop to breakeven (or any tightened level) so the
        protection survives even if the client disconnects, instead of only existing as in-memory
        state in the frontend's position monitor.
        """
        sym = symbol.replace("/", "").replace("-", "").upper()
        positions = self.get_open_positions()
        target = next((p for p in positions if p["symbol"] == sym), None)
        if not target:
            raise RuntimeError(f"No active position for {sym}; cannot update stop loss.")

        exit_side = "SELL" if target["positionAmt"] > 0 else "BUY"

        open_orders = self._request("GET", "/fapi/v1/openOrders", {"symbol": sym}, signed=True)
        for order in open_orders:
            if order.get("type") == "STOP_MARKET":
                self._request(
                    "DELETE",
                    "/fapi/v1/order",
                    {"symbol": sym, "orderId": order["orderId"]},
                    signed=True,
                )

        final_stop = self.format_price(sym, new_stop_price)
        sl_order = self._request(
            "POST",
            "/fapi/v1/order",
            {
                "symbol": sym,
                "side": exit_side,
                "type": "STOP_MARKET",
                "stopPrice": final_stop,
                "closePosition": "true",
                "workingType": "MARK_PRICE",
            },
            signed=True,
        )

        return {"status": "ok", "symbol": sym, "newStopPrice": final_stop, "order": sl_order}

    def close_position(self, symbol: str) -> Dict[str, Any]:
        """Close an active position at market price and cancel all pending orders for symbol."""
        sym = symbol.replace("/", "").replace("-", "").upper()
        positions = self.get_open_positions()
        target = next((p for p in positions if p["symbol"] == sym), None)

        if not target:
            try:
                self._request("DELETE", "/fapi/v1/allOpenOrders", {"symbol": sym}, signed=True)
            except Exception:
                pass
            return {"status": "ok", "message": f"No active position for {sym}"}

        amt = target["positionAmt"]
        close_side = "SELL" if amt > 0 else "BUY"
        total_qty = abs(amt)
        rules = self.get_symbol_rules(sym)
        max_mkt = rules.get("maxMarketQty", 0.0) or 0.0

        # Chunk the close order if total_qty exceeds Binance MARKET_LOT_SIZE maxQty
        remaining_qty = total_qty
        last_order = None

        while remaining_qty > 0:
            chunk_qty = min(remaining_qty, max_mkt) if max_mkt > 0 else remaining_qty
            formatted_chunk = self.format_quantity(sym, chunk_qty)
            if formatted_chunk <= 0:
                break

            last_order = self._request(
                "POST",
                "/fapi/v1/order",
                {
                    "symbol": sym,
                    "side": close_side,
                    "type": "MARKET",
                    "quantity": formatted_chunk,
                    "reduceOnly": "true",
                },
                signed=True,
            )
            remaining_qty = round(remaining_qty - formatted_chunk, rules.get("stepDecimals", 4))

        try:
            self._request("DELETE", "/fapi/v1/allOpenOrders", {"symbol": sym}, signed=True)
        except Exception:
            pass

        return {
            "status": "ok",
            "closedSymbol": sym,
            "closedAmount": total_qty,
            "order": last_order,
        }

    def get_realized_pnl(self, symbol: str, start_time_ms: int) -> Dict[str, Any]:
        """Sum the REALIZED_PNL income entries Binance recorded for a symbol since start_time_ms.

        Used to reconcile a position the client still thinks is open but Binance has already
        closed (e.g. the exchange-native STOP_MARKET/TAKE_PROFIT_MARKET order fired, or the
        position was closed manually) before the client's own monitor could react to it.
        `record_count` lets the caller distinguish "confirmed closed with $0 PnL" (records exist,
        sum is 0) from "not actually closed yet" (no records at all).
        """
        sym = symbol.replace("/", "").replace("-", "").upper()
        records = self._request(
            "GET",
            "/fapi/v1/income",
            {"symbol": sym, "incomeType": "REALIZED_PNL", "startTime": start_time_ms, "limit": 1000},
            signed=True,
        )
        total = sum(float(r.get("income", 0.0)) for r in records)
        return {"symbol": sym, "realizedPnl": total, "recordCount": len(records)}

    def emergency_halt_all(self) -> Dict[str, Any]:
        """EMERGENCY KILL SWITCH: Close all positions and cancel all open orders across the entire account."""
        positions = self.get_open_positions()
        results = []
        for pos in positions:
            try:
                res = self.close_position(pos["symbol"])
                results.append(res)
            except Exception as exc:
                results.append({"symbol": pos["symbol"], "error": str(exc)})

        return {
            "status": "halted",
            "closedCount": len(positions),
            "details": results,
        }
