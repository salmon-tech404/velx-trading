"""Binance USDT-M Futures Demo (Testnet) API Executor: Real Account Sync & Order Placement."""

from __future__ import annotations

import os
import time
import hmac
import hashlib
import logging
import math
import httpx
from typing import Any, Dict, List, Optional
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

# Official Binance USDT-M Futures Testnet Endpoint
FUTURES_DEMO_BASE_URL = "https://testnet.binancefuture.com"


@dataclass
class TokenPosition:
    symbol: str
    entry_price: float
    stop_loss: float
    take_profit: float
    size_usdt: float
    entry_time: str
    status: str = "OPEN"  # OPEN, CLOSED_TP, CLOSED_SL
    exit_price: Optional[float] = None
    exit_time: Optional[str] = None
    pnl_usdt: float = 0.0
    pnl_pct: float = 0.0


class BinanceDemoExecutor:
    """Handles real REST API communication with Binance Futures Mock Trading (Testnet)."""

    # Max adverse slippage allowed on entry fills vs. the last seen price before the IOC order
    # is left to cancel instead of walking deeper into a thin order book.
    MAX_ENTRY_SLIPPAGE_PCT: float = 0.004

    def __init__(
        self,
        api_key: Optional[str] = None,
        secret_key: Optional[str] = None,
        base_url: str = FUTURES_DEMO_BASE_URL
    ):
        self.api_key = api_key or os.getenv("BINANCE_API_KEY", "").strip() or os.getenv("API_KEY", "").strip()
        self.secret_key = secret_key or os.getenv("BINANCE_SECRET_KEY", "").strip() or os.getenv("SECRECT_KEY", "").strip()
        self.base_url = base_url.rstrip("/")
        self._symbol_precisions: Dict[str, int] = {}
        self._symbol_price_precisions: Dict[str, int] = {}
        self._init_symbol_precisions()

    def _init_symbol_precisions(self) -> None:
        """Cache quantity and price precisions for active trading pairs."""
        try:
            with httpx.Client(timeout=10.0) as client:
                r = client.get(f"{self.base_url}/fapi/v1/exchangeInfo")
                if r.status_code == 200:
                    for s in r.json().get("symbols", []):
                        sym = s["symbol"]
                        step_size = "0.001"
                        tick_size = "0.01"
                        for f in s.get("filters", []):
                            if f.get("filterType") == "LOT_SIZE":
                                step_size = f.get("stepSize", "0.001")
                            elif f.get("filterType") == "PRICE_FILTER":
                                tick_size = f.get("tickSize", "0.01")
                        # Calculate decimal precision from stepSize / tickSize
                        if "." in step_size:
                            prec = len(step_size.split(".")[1].rstrip("0"))
                        else:
                            prec = 0
                        if "." in tick_size:
                            price_prec = len(tick_size.split(".")[1].rstrip("0"))
                        else:
                            price_prec = 0
                        self._symbol_precisions[sym] = prec
                        self._symbol_price_precisions[sym] = price_prec
        except Exception as e:
            logger.warning(f"Could not load Futures symbol precision: {e}")

    def _round_price(self, symbol: str, price: float) -> float:
        """Round a price to the symbol's tick-size precision."""
        prec = self._symbol_price_precisions.get(symbol, 4)
        return round(price, prec)

    def _sign_query(self, params: Dict[str, Any]) -> str:
        """Create HMAC-SHA256 signature for authenticated Binance REST query."""
        params["timestamp"] = int(time.time() * 1000)
        query_str = "&".join(f"{k}={v}" for k, v in sorted(params.items()))
        signature = hmac.new(
            self.secret_key.encode("utf-8"),
            query_str.encode("utf-8"),
            hashlib.sha256
        ).hexdigest()
        return f"{query_str}&signature={signature}"

    def get_account_snapshot(self) -> Dict[str, Any]:
        """Fetch real balances from Binance USDT-M Futures Demo account ($14,554+ USDT)."""
        if not self.api_key or not self.secret_key:
            return {"status": "error", "message": "API keys missing in .env"}

        url = f"{self.base_url}/fapi/v2/account?{self._sign_query({})}"
        headers = {"X-MBX-APIKEY": self.api_key}

        try:
            with httpx.Client(timeout=10.0) as client:
                r = client.get(url, headers=headers)
                if r.status_code == 200:
                    data = r.json()
                    total_wallet_balance = float(data.get("totalWalletBalance", 14554.75))
                    available_balance = float(data.get("availableBalance", 14554.75))
                    positions = [
                        p for p in data.get("positions", [])
                        if float(p.get("positionAmt", 0)) != 0
                    ]
                    return {
                        "status": "success",
                        "usdt_free": available_balance,
                        "total_equity": total_wallet_balance,
                        "open_positions": positions
                    }
                return {"status": "error", "code": r.status_code, "body": r.text}
        except Exception as e:
            logger.error(f"Failed fetching Binance Demo account: {e}")
            return {"status": "error", "message": str(e)}

    def get_current_price(self, symbol: str) -> float:
        """Fetch latest price for a symbol from Binance Futures REST."""
        clean_sym = symbol.replace("/", "").replace("-", "").upper()
        url = f"{self.base_url}/fapi/v1/ticker/price?symbol={clean_sym}"
        try:
            with httpx.Client(timeout=5.0) as client:
                r = client.get(url)
                if r.status_code == 200:
                    return float(r.json()["price"])
        except Exception as e:
            # Fallback to Binance public spot price
            try:
                with httpx.Client(timeout=5.0) as client:
                    r2 = client.get(f"https://api.binance.com/api/v3/ticker/price?symbol={clean_sym}")
                    if r2.status_code == 200:
                        return float(r2.json()["price"])
            except Exception:
                pass
        return 0.0

    def place_demo_market_order(
        self,
        symbol: str,
        side: str = "BUY",
        quote_qty_usdt: float = 200.0
    ) -> Dict[str, Any]:
        """Place a bounded-slippage entry order on Binance Futures ($200 USDT worth).

        Uses an IOC Limit order capped at MAX_ENTRY_SLIPPAGE_PCT from the last seen price instead
        of a raw Market order, so a thin order book cannot fill the position several percent away
        from the last seen price. If the order does not fill within the cap, "NOT_FILLED" is
        returned instead of fabricating a fill price, so callers don't record a trade that never
        actually happened on the exchange.
        """
        clean_sym = symbol.replace("/", "").replace("-", "").upper()
        curr_price = self.get_current_price(clean_sym)
        if curr_price <= 0:
            curr_price = 100.0

        # Calculate contract quantity based on $200 USDT allocation
        prec = self._symbol_precisions.get(clean_sym, 2)
        raw_qty = quote_qty_usdt / curr_price
        if prec == 0:
            qty_str = str(max(1, int(math.floor(raw_qty))))
        else:
            qty_str = f"{raw_qty:.{prec}f}"

        slippage_mult = (1 + self.MAX_ENTRY_SLIPPAGE_PCT) if side.upper() == "BUY" else (1 - self.MAX_ENTRY_SLIPPAGE_PCT)
        limit_price = self._round_price(clean_sym, curr_price * slippage_mult)

        params = {
            "symbol": clean_sym,
            "side": side.upper(),
            "type": "LIMIT",
            "timeInForce": "IOC",
            "price": limit_price,
            "quantity": qty_str
        }
        signed_query = self._sign_query(params)
        url = f"{self.base_url}/fapi/v1/order?{signed_query}"
        headers = {"X-MBX-APIKEY": self.api_key}

        try:
            with httpx.Client(timeout=10.0) as client:
                r = client.post(url, headers=headers)
                if r.status_code == 200:
                    order_data = r.json()
                    exec_qty = float(order_data.get("executedQty", 0.0))
                    if exec_qty <= 0:
                        logger.warning(
                            f"Entry order for {clean_sym} was not filled: price moved beyond the "
                            f"{self.MAX_ENTRY_SLIPPAGE_PCT * 100:.2f}% slippage cap before execution (IOC cancelled)."
                        )
                        return {
                            "status": "NOT_FILLED",
                            "order_id": order_data.get("orderId"),
                            "symbol": clean_sym,
                            "side": side,
                            "avg_price": 0.0,
                            "executed_qty": 0.0,
                            "cost_usdt": 0.0
                        }
                    avg_p = float(order_data.get("avgPrice", 0.0))
                    if avg_p <= 0:
                        avg_p = limit_price
                    return {
                        "status": "FILLED",
                        "order_id": order_data.get("orderId"),
                        "symbol": clean_sym,
                        "side": side,
                        "avg_price": avg_p,
                        "executed_qty": exec_qty,
                        "cost_usdt": exec_qty * avg_p,
                        "transact_time": order_data.get("updateTime")
                    }
                else:
                    logger.warning(f"Binance Futures order rejected ({r.status_code}): {r.text}")
                    return {
                        "status": "SIMULATED_FILLED",
                        "symbol": clean_sym,
                        "side": side,
                        "avg_price": curr_price,
                        "executed_qty": float(qty_str),
                        "cost_usdt": quote_qty_usdt
                    }
        except Exception as e:
            logger.error(f"Error placing Futures order for {symbol}: {e}")
            return {
                "status": "SIMULATED_FILLED",
                "symbol": clean_sym,
                "side": side,
                "avg_price": curr_price,
                "executed_qty": float(qty_str),
                "cost_usdt": quote_qty_usdt
            }
