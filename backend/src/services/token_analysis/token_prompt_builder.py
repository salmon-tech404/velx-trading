"""Token Prompt Builder for Grok-Assisted Binance Square Analysis.

Binds live Binance market snapshot (price, 24h change, volume, funding rate, OI, RSI)
with institutional editorial prompt templates for Grok X-Search intelligence.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any, Dict, Optional

from src.services.binance_intel_service import BinanceIntelService

logger = logging.getLogger(__name__)

PROMPTS_DIR = Path(__file__).resolve().parent / "prompts"

# Comprehensive symbol to canonical project name mapping
TOKEN_NAMES_MAP: Dict[str, str] = {
    "BTC": "Bitcoin",
    "ETH": "Ethereum",
    "SOL": "Solana",
    "BNB": "BNB",
    "XRP": "Ripple",
    "DOGE": "Dogecoin",
    "ADA": "Cardano",
    "AVAX": "Avalanche",
    "SUI": "Sui Network",
    "APT": "Aptos",
    "LINK": "Chainlink",
    "DOT": "Polkadot",
    "NEAR": "NEAR Protocol",
    "TON": "Toncoin",
    "SHIB": "Shiba Inu",
    "PEPE": "Pepe",
    "ARB": "Arbitrum",
    "OP": "Optimism",
    "POL": "Polygon",
    "MATIC": "Polygon",
    "UNI": "Uniswap",
    "AAVE": "Aave",
    "HYPE": "Hyperliquid",
    "TAO": "Bittensor",
    "RENDER": "Render",
    "FET": "Fetch.ai",
    "ENA": "Ethena",
    "TIA": "Celestia",
    "INJ": "Injective",
    "WLD": "Worldcoin",
    "ONDO": "Ondo Finance",
    "SEI": "Sei Network",
    "KAS": "Kaspa",
    "STX": "Stacks",
    "MKR": "Maker",
    "LDO": "Lido DAO",
    "PENDLE": "Pendle",
    "FTM": "Fantom",
    "TRX": "TRON",
    "FIL": "Filecoin",
    "ATOM": "Cosmos",
    "LTC": "Litecoin",
    "BCH": "Bitcoin Cash",
    "XLM": "Stellar",
    "VIRTUAL": "Virtuals Protocol",
    "BERA": "Berachain",
    "JUP": "Jupiter",
    "RAY": "Raydium",
    "ORDI": "Ordinals",
    "1INCH": "1inch Network",
    "CRV": "Curve DAO",
    "GALA": "Gala Games",
    "SAND": "The Sandbox",
    "MANA": "Decentraland",
    "AXS": "Axie Infinity",
    "FLOW": "Flow",
    "CHZ": "Chiliz",
    "DYDX": "dYdX",
}

TOKEN_CHAIN_MAP: Dict[str, Dict[str, str]] = {
    "BTC": {"chain": "Bitcoin", "explorer": "Mempool.space (mempool.space)"},
    "ETH": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "SOL": {"chain": "Solana", "explorer": "Solscan (solscan.io)"},
    "BNB": {"chain": "BNB Chain", "explorer": "BscScan (bscscan.com)"},
    "PENDLE": {"chain": "Ethereum & Arbitrum", "explorer": "Etherscan & Arbiscan"},
    "ARB": {"chain": "Arbitrum", "explorer": "Arbiscan (arbiscan.io)"},
    "OP": {"chain": "Optimism", "explorer": "Optimistic Etherscan (optimistic.etherscan.io)"},
    "SUI": {"chain": "Sui Network", "explorer": "SuiScan (suiscan.xyz)"},
    "APT": {"chain": "Aptos", "explorer": "Aptoscan (aptoscan.com)"},
    "NEAR": {"chain": "NEAR Protocol", "explorer": "Nearblocks (nearblocks.io)"},
    "TON": {"chain": "TON", "explorer": "TonScan (tonscan.org)"},
    "AVAX": {"chain": "Avalanche", "explorer": "Snowtrace (snowtrace.io)"},
    "LINK": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "DOT": {"chain": "Polkadot", "explorer": "Subscan (subscan.io)"},
    "UNI": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "AAVE": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "ENA": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "TIA": {"chain": "Celestia", "explorer": "Celenium (celenium.io)"},
    "INJ": {"chain": "Injective", "explorer": "Injective Explorer (explorer.injective.network)"},
    "WLD": {"chain": "Optimism & Ethereum", "explorer": "Optimistic Etherscan"},
    "ONDO": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "SEI": {"chain": "Sei Network", "explorer": "Seitrace (seitrace.com)"},
    "KAS": {"chain": "Kaspa", "explorer": "Kaspa Explorer (explorer.kaspa.org)"},
    "STX": {"chain": "Stacks", "explorer": "Stacks Explorer (explorer.hiro.so)"},
    "MKR": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "LDO": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "FTM": {"chain": "Fantom / Sonic", "explorer": "FTMScan (ftmscan.com)"},
    "TRX": {"chain": "TRON", "explorer": "Tronscan (tronscan.org)"},
    "FIL": {"chain": "Filecoin", "explorer": "Filfox (filfox.info)"},
    "ATOM": {"chain": "Cosmos", "explorer": "Mintscan (mintscan.io)"},
    "LTC": {"chain": "Litecoin", "explorer": "Blockchair (blockchair.com/litecoin)"},
    "BCH": {"chain": "Bitcoin Cash", "explorer": "Blockchair (blockchair.com/bitcoin-cash)"},
    "XLM": {"chain": "Stellar", "explorer": "StellarExpert (stellar.expert)"},
    "VIRTUAL": {"chain": "Base", "explorer": "Basescan (basescan.org)"},
    "BERA": {"chain": "Berachain", "explorer": "Berascan (berascan.com)"},
    "JUP": {"chain": "Solana", "explorer": "Solscan (solscan.io)"},
    "RAY": {"chain": "Solana", "explorer": "Solscan (solscan.io)"},
    "ORDI": {"chain": "Bitcoin Ordinals", "explorer": "Ordiscan (ordiscan.com)"},
    "1INCH": {"chain": "Ethereum & BNB Chain", "explorer": "Etherscan & BscScan"},
    "CRV": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "HYPE": {"chain": "Hyperliquid L1", "explorer": "Hyperliquid Explorer"},
    "TAO": {"chain": "Bittensor", "explorer": "Taostats (taostats.io)"},
    "RENDER": {"chain": "Solana", "explorer": "Solscan (solscan.io)"},
    "FET": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "DOGE": {"chain": "Dogecoin", "explorer": "Dogechain (dogechain.info)"},
    "XRP": {"chain": "XRP Ledger", "explorer": "XRPScan (xrpscan.com)"},
    "ADA": {"chain": "Cardano", "explorer": "Cardanoscan (cardanoscan.io)"},
    "SHIB": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "PEPE": {"chain": "Ethereum", "explorer": "Etherscan (etherscan.io)"},
    "POL": {"chain": "Polygon", "explorer": "Polygonscan (polygonscan.com)"},
    "MATIC": {"chain": "Polygon", "explorer": "Polygonscan (polygonscan.com)"},
    "DYDX": {"chain": "dYdX Chain", "explorer": "Mintscan (mintscan.io)"},
}


class TokenPromptBuilder:
    """Service to generate Grok prompts for single token deep dive research."""

    @classmethod
    def get_token_name(cls, symbol: str) -> str:
        clean = symbol.strip().upper().replace("$", "").replace("USDT", "").replace("BUSD", "")
        return TOKEN_NAMES_MAP.get(clean, clean)

    @classmethod
    def get_token_chain_info(cls, symbol: str) -> Dict[str, str]:
        clean = symbol.strip().upper().replace("$", "").replace("USDT", "").replace("BUSD", "")
        return TOKEN_CHAIN_MAP.get(clean, {"chain": "EVM / Multi-chain", "explorer": "Etherscan / Solscan"})

    @classmethod
    def load_template(cls, lang: str = "vi") -> str:
        code = "vi" if lang.lower().startswith("vi") else "en"
        tmpl_file = PROMPTS_DIR / f"grok_prompt_{code}.md"
        if tmpl_file.exists():
            try:
                return tmpl_file.read_text(encoding="utf-8")
            except Exception as exc:
                logger.error(f"Failed to read prompt template {tmpl_file}: {exc}")
        # Fallback to English if Vietnamese not found
        fallback_file = PROMPTS_DIR / "grok_prompt_en.md"
        if fallback_file.exists():
            return fallback_file.read_text(encoding="utf-8")
        raise FileNotFoundError(f"Prompt template not found in {PROMPTS_DIR}")

    @classmethod
    async def build_prompt(
        cls,
        symbol: str,
        lang: str = "vi",
        custom_instructions: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Build a complete, ready-to-copy Grok prompt for the specified token."""
        clean_raw = symbol.strip().upper().replace("$", "")
        base_sym = clean_raw.replace("USDT", "").replace("BUSD", "")
        token_name = cls.get_token_name(base_sym)
        token_name_tag = token_name.replace(" ", "").replace(".", "").replace("-", "")
        chain_info = cls.get_token_chain_info(base_sym)
        chain_name = chain_info["chain"]
        explorer_name = chain_info["explorer"]

        # 1. Fetch live market data snapshot from BinanceIntelService
        market_snapshot = await BinanceIntelService.build_token_market_snapshot(clean_raw)
        price = market_snapshot.get("snapshot", {}).get("price")
        if price is None:
            raise ValueError(f"Không tìm thấy mã token '{base_sym}' trên sàn Binance. Vui lòng kiểm tra lại chính tả.")

        # 2. Load template
        template = cls.load_template(lang=lang)

        # 3. Fill placeholders
        language_name = "tiếng Việt" if lang.lower().startswith("vi") else "English"
        filled_prompt = (
            template.replace("{TOKEN_NAME}", token_name)
            .replace("{SYMBOL}", base_sym)
            .replace("{LANGUAGE}", language_name)
            .replace("{TIMESTAMP}", market_snapshot["timestamp_utc"])
            .replace("{MARKET_DATA}", market_snapshot["market_data_text"])
            .replace("{TOKEN_NAME_TAG}", token_name_tag)
            .replace("{CHAIN_NAME}", chain_name)
            .replace("{EXPLORER_NAME}", explorer_name)
        )

        if custom_instructions and custom_instructions.strip():
            filled_prompt += f"\n\n=== CHÚ Ý BỔ SUNG TỪ NGƯỜI DÙNG ===\n{custom_instructions.strip()}"

        return {
            "status": "ok",
            "symbol": base_sym,
            "token_name": token_name,
            "chain_name": chain_name,
            "explorer_name": explorer_name,
            "language": "vi" if lang.lower().startswith("vi") else "en",
            "prompt": filled_prompt,
            "snapshot": market_snapshot["snapshot"],
            "missing_fields": market_snapshot["missing_fields"],
            "fetched_at": market_snapshot["timestamp_utc"],
        }

    @classmethod
    async def check_token(cls, symbol: str) -> Dict[str, Any]:
        """Validate if a token symbol exists on Binance and fetch its live price snapshot."""
        clean_raw = symbol.strip().upper().replace("$", "")
        base_sym = clean_raw.replace("USDT", "").replace("BUSD", "")
        token_name = cls.get_token_name(base_sym)

        market_snapshot = await BinanceIntelService.build_token_market_snapshot(clean_raw)
        price = market_snapshot.get("snapshot", {}).get("price")
        if price is None:
            return {
                "valid": False,
                "symbol": base_sym,
                "token_name": token_name,
                "message": f"Không tìm thấy mã token '{base_sym}' trên sàn Binance.",
            }

        return {
            "valid": True,
            "symbol": base_sym,
            "token_name": token_name,
            "price": price,
            "price_formatted": market_snapshot["snapshot"].get("price_formatted"),
            "change_24h_pct": market_snapshot["snapshot"].get("change_24h_pct"),
            "change_24h_formatted": market_snapshot["snapshot"].get("change_24h_formatted"),
            "volume_24h_formatted": market_snapshot["snapshot"].get("volume_24h_formatted"),
            "timestamp_utc": market_snapshot.get("timestamp_utc"),
        }


token_prompt_builder = TokenPromptBuilder()
