"""Top-level MCP Server entry point for Vibe Trading / Strategy Lab."""

from __future__ import annotations

from src.strategy_lab.mcp_server import main, mcp

__all__ = ["main", "mcp"]

if __name__ == "__main__":
    main()
