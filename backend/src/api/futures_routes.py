import logging
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from src.auth.dependencies import get_current_user
from src.services.user_config_service import user_config_service
from src.trading.connectors.binance.futures_client import BinanceFuturesClient

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/futures",
    tags=["Binance Futures Live Execution"],
    dependencies=[Depends(get_current_user)],
)


def _resolve_keys(req: Any, current_user: Dict[str, Any]) -> tuple[str, str]:
    """Resolve the Binance credentials this request may trade with.

    Order: credentials supplied by the caller, then that account's own keys
    stored encrypted at rest. The shared ``.env`` keys belong to the operator, so
    only an admin may fall back to them — a regular user must never be able to
    place orders on the operator's exchange account.
    """
    k = (getattr(req, "apiKey", None) or "").strip()
    s = (getattr(req, "apiSecret", None) or "").strip()
    if k and s:
        return k, s

    is_testnet = bool(getattr(req, "isTestnet", True))
    mode = "testnet" if is_testnet else "mainnet"

    try:
        user_key, user_secret = user_config_service.get_decrypted_exchange_keys(
            current_user["id"], mode=mode
        )
        if user_key and user_secret:
            return user_key, user_secret
    except Exception as exc:
        logger.warning("Could not load stored exchange keys for user %s: %s", current_user.get("id"), exc)

    if current_user.get("role") == "admin":
        from src.services.key_manager import key_manager
        if is_testnet:
            k = key_manager.get_key("BINANCE_TESTNET_API_KEY") or key_manager.get_key("BINANCE_API_KEY") or ""
            s = key_manager.get_key("BINANCE_TESTNET_API_SECRET") or key_manager.get_key("BINANCE_API_SECRET") or ""
        else:
            k = key_manager.get_key("BINANCE_API_KEY") or ""
            s = key_manager.get_key("BINANCE_API_SECRET") or ""
        return k, s

    raise HTTPException(
        status_code=400,
        detail=(
            f"Bạn chưa cấu hình API key Binance ({mode}). "
            "Vui lòng thêm API key của chính bạn trong phần Cài đặt trước khi giao dịch."
        ),
    )


class TestKeysRequest(BaseModel):
    apiKey: Optional[str] = None
    apiSecret: Optional[str] = None
    isTestnet: bool = True


class PlaceOrderRequest(BaseModel):
    apiKey: Optional[str] = None
    apiSecret: Optional[str] = None
    isTestnet: bool = True
    symbol: str
    side: str  # "BUY" or "SELL"
    quantity: float
    stopLoss: Optional[float] = None
    takeProfit: Optional[float] = None
    leverage: int = 10


class ClosePositionRequest(BaseModel):
    apiKey: Optional[str] = None
    apiSecret: Optional[str] = None
    isTestnet: bool = True
    symbol: str


class UpdateStopLossRequest(BaseModel):
    apiKey: Optional[str] = None
    apiSecret: Optional[str] = None
    isTestnet: bool = True
    symbol: str
    stopPrice: float


class RealizedPnlRequest(BaseModel):
    apiKey: Optional[str] = None
    apiSecret: Optional[str] = None
    isTestnet: bool = True
    symbol: str
    startTime: int


class EmergencyHaltRequest(BaseModel):
    apiKey: Optional[str] = None
    apiSecret: Optional[str] = None
    isTestnet: bool = True


class ListenKeyRequest(BaseModel):
    apiKey: Optional[str] = None
    apiSecret: Optional[str] = None
    isTestnet: bool = True
    listenKey: Optional[str] = None


@router.post("/test-keys")
async def test_keys(
    req: TestKeysRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Validate Binance Futures API Credentials and return real account summary."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(
            status_code=400,
            detail="Binance API Key and Secret are not configured. Please provide them or set in .env"
        )
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        res = client.test_connection()
        bal = client.get_account_balance()
        return {
            "status": "ok",
            "serverTime": res.get("serverTime"),
            "canTrade": res.get("canTrade", True),
            "totalBalance": bal.get("balance", 0.0),
            "availableBalance": bal.get("availableBalance", 0.0),
            "unrealizedPnl": bal.get("unrealizedProfit", 0.0),
            "isTestnet": req.isTestnet,
        }
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/balance")
async def get_balance(
    req: TestKeysRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Fetch current real USDT Wallet & Available Margin from Binance Futures."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        return {"asset": "USDT", "balance": 0.0, "availableBalance": 0.0, "unrealizedProfit": 0.0}
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.get_account_balance()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/positions")
async def get_positions(
    req: TestKeysRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> List[Dict[str, Any]]:
    """Fetch currently active REAL positions from Binance Futures."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        return []
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.get_open_positions()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/order")
async def place_order(
    req: PlaceOrderRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Place a REAL live Market Bracket Order (Entry + SL + TP) on Binance Futures."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(
            status_code=400,
            detail="Cannot place real order: Binance API Credentials missing."
        )
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.place_bracket_order(
            symbol=req.symbol,
            side=req.side,
            quantity=req.quantity,
            stop_loss_price=req.stopLoss,
            take_profit_price=req.takeProfit,
            leverage=req.leverage,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/close-position")
async def close_position(
    req: ClosePositionRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Close a REAL active position at market and cancel pending orders on Binance."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(status_code=400, detail="Binance API Credentials missing.")
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.close_position(req.symbol)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/update-stop-loss")
async def update_stop_loss(
    req: UpdateStopLossRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Promote the exchange-side STOP_MARKET order to a new trigger price (e.g. breakeven) so
    protection survives even if the client disconnects."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(status_code=400, detail="Binance API Credentials missing.")
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.update_stop_loss(req.symbol, req.stopPrice)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/realized-pnl")
async def get_realized_pnl(
    req: RealizedPnlRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Fetch the actual realized PnL Binance recorded for a symbol since startTime — used to
    reconcile a position that closed via the exchange's own SL/TP order before the client
    noticed it was gone."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(status_code=400, detail="Binance API Credentials missing.")
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.get_realized_pnl(req.symbol, req.startTime)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/emergency-halt")
async def emergency_halt(
    req: EmergencyHaltRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """EMERGENCY KILL SWITCH: Liquidate all real open positions and cancel all open orders."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(status_code=400, detail="Binance API Credentials missing.")
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.emergency_halt_all()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/listen-key")
async def create_listen_key(
    req: ListenKeyRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Create a new Binance Futures User Data Stream listenKey for WebSocket connections."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(status_code=400, detail="Binance API Credentials missing.")
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        listen_key = client.create_listen_key()
        ws_base = "wss://stream.binancefuture.com/ws" if req.isTestnet else "wss://fstream.binance.com/ws"
        return {
            "listenKey": listen_key,
            "wsUrl": f"{ws_base}/{listen_key}",
            "isTestnet": req.isTestnet,
        }
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.put("/listen-key")
async def keepalive_listen_key(
    req: ListenKeyRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Keepalive an existing listenKey (extends validity for 60m)."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(status_code=400, detail="Binance API Credentials missing.")
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.keepalive_listen_key(req.listenKey or "")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.delete("/listen-key")
async def close_listen_key(
    req: ListenKeyRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Close an existing listenKey."""
    k, s = _resolve_keys(req, current_user)
    if not k or not s:
        raise HTTPException(status_code=400, detail="Binance API Credentials missing.")
    try:
        client = BinanceFuturesClient(k, s, req.isTestnet)
        return client.close_listen_key(req.listenKey or "")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def register_futures_routes(app: Any) -> None:
    """Register routes onto FastAPI app."""
    app.include_router(router)
