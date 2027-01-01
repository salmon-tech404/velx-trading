"""Calendar Providers Package.

Contains external data feed adapters for Macro Calendar (Finnhub, etc.).
"""

from .finnhub_provider import FinnhubCalendarProvider, FinnhubProviderError
from .tradingview_provider import TradingViewCalendarProvider, TradingViewProviderError
from .binance_crypto_provider import BinanceCryptoCalendarProvider, BinanceCryptoProviderError
from .forexfactory_provider import ForexFactoryCalendarProvider
from .official_anchors import FOMC_MEETINGS, fomc_decision_datetimes
from .fred_provider import FredReleaseProvider
from .indicator_catalog import resolve_indicator

__all__ = [
    "FinnhubCalendarProvider",
    "FinnhubProviderError",
    "TradingViewCalendarProvider",
    "TradingViewProviderError",
    "BinanceCryptoCalendarProvider",
    "BinanceCryptoProviderError",
    "ForexFactoryCalendarProvider",
    "FOMC_MEETINGS",
    "fomc_decision_datetimes",
    "FredReleaseProvider",
    "resolve_indicator",
]
