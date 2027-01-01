#!/usr/bin/env python3
"""Veltrix Trading API Server - RESTful API for finance research and backtesting.

Thin assembler: creates the FastAPI app, mounts middleware, registers route
modules, and re-exports symbols for test compatibility.  All shared
infrastructure lives in ``src.api.{security,models,helpers,state}``.
"""

from __future__ import annotations

import logging
import sys as _sys
from pathlib import Path

import os

# Ensure backend directory and project root are in sys.path and PYTHONPATH
_backend_dir = str(Path(__file__).resolve().parent)
_project_root = str(Path(__file__).resolve().parent.parent)

if _backend_dir not in _sys.path:
    _sys.path.insert(0, _backend_dir)
if _project_root not in _sys.path:
    _sys.path.insert(0, _project_root)

_current_pp = os.environ.get("PYTHONPATH", "")
_pp_parts = [_project_root, _backend_dir]
if _current_pp:
    _pp_parts.append(_current_pp)
os.environ["PYTHONPATH"] = os.pathsep.join(_pp_parts)

for _s in ("stdout", "stderr"):
    _r = getattr(getattr(_sys, _s, None), "reconfigure", None)
    if callable(_r):
        _r(encoding="utf-8", errors="replace")

if "api_server" not in _sys.modules:
    _sys.modules["api_server"] = _sys.modules[__name__]

from contextlib import asynccontextmanager
from typing import Any, AsyncIterator, Dict

from fastapi import FastAPI, HTTPException, Request, status  # noqa: F401
from fastapi.responses import FileResponse  # noqa: F401
from fastapi.middleware.cors import CORSMiddleware
from rich.console import Console

from cli._version import __version__ as APP_VERSION
from src.ui_services import build_run_analysis, load_run_context  # noqa: F401
from dotenv import load_dotenv

# Load backend-isolated .env
load_dotenv(Path(__file__).resolve().parent / ".env")

if "api_server" not in _sys.modules:
    _sys.modules["api_server"] = _sys.modules[__name__]

# ---------------------------------------------------------------------------
# Extracted infrastructure — re-exported for route-module and test access
# ---------------------------------------------------------------------------

from src.api.security import (  # noqa: F401, E402
    _API_KEY, _CORS_ORIGINS, _DEFAULT_CORS_ORIGINS, _DEFAULT_LOOPBACK_HOSTS,
    _EXTRA_LOOPBACK_HOSTS, _SAFE_BROWSER_METHODS, _apply_security_headers,
    _auth_credential_from_header_or_query, _configured_api_key, _consume_sse_ticket,
    _default_gateway_ips, _env_shell_tools_enabled, _host_without_port,
    _is_allowed_loopback_host, _is_local_client, _is_loopback_bind_host,
    _is_loopback_origin, _mint_sse_ticket, _origin_matches_request_host,
    _parse_cors_origins, _parse_extra_cors_origins, _parse_extra_loopback_hosts,
    _redact_query_secrets, _reject_cross_site_browser_request, _reject_untrusted_loopback_host,
    _require_shutdown_authorization, _security, _shell_tools_enabled_for_request,
    _trusted_docker_loopback_ip, _validate_api_auth, install_access_log_redaction_filter,
    require_auth, require_event_stream_auth, require_local_or_auth, require_settings_write_auth,
)

from src.api.models import Artifact, BacktestMetrics, RAGSelection, RunInfo, RunResponse  # noqa: F401, E402

from src.api.helpers import (  # noqa: F401, E402
    AGENT_DIR, ENV_EXAMPLE_PATH, ENV_PATH, LEGACY_ENV_PATH, RUNS_DIR, SESSIONS_DIR,
    UPLOADS_DIR, _coerce_float, _coerce_int, _ensure_agent_env_file, _format_env_value,
    _FRONTEND_DIST, _is_configured_secret, _is_spa_html_route, _project_relative_path,
    _read_env_values, _SAFE_PATH_PARAM_RE, _spa_html_deep_link_fallback, _strip_env_value,
    _validate_path_param, _write_env_values,
)

from src.api.state import (  # noqa: F401, E402
    _channel_bus, _channel_manager, _channel_runtime, _get_channel_runtime,
    _get_session_service, _session_service,
)

console = Console()
logger = logging.getLogger(__name__)

from src.api.channels_routes import (  # noqa: E402
    _start_channel_runtime,
    _stop_channel_runtime,
)
from src.api.scheduled_routes import (  # noqa: E402
    _start_scheduled_research_executor,
    _stop_scheduled_research_executor,
)


async def _run_startup_preflight() -> None:
    """Run preflight checks on server startup."""
    from src.preflight import run_preflight

    from src.config import migrate as _migrate

    try:
        _migrate.migrate_legacy_state()  # one-time pre-#904 state move; must never block startup
    except Exception:  # pragma: no cover — best-effort
        logging.getLogger(__name__).warning("Legacy state migration failed", exc_info=True)

    try:
        from src.db.migrations import run_migrations
        run_migrations()
    except Exception as exc:
        logging.getLogger(__name__).warning("Database migration failed: %s", exc)

    import asyncio
    # Non-blocking preflight: run connectivity checks in background so server accepts traffic in <1s
    asyncio.create_task(asyncio.to_thread(run_preflight, console))
    _start_scheduled_research_executor()
    from src.config.accessor import get_env_config

    if get_env_config().agent_tuning.vibe_trading_channels_auto_start:
        await _start_channel_runtime()

    try:
        from src.services.square_autopilot_worker import square_autopilot_worker
        square_autopilot_worker.start()
    except Exception as exc:
        logging.getLogger(__name__).warning("Failed to start Square Auto-Pilot worker: %s", exc)


async def _stop_scheduled_research_on_shutdown() -> None:
    """Stop the scheduled research executor on server shutdown."""
    try:
        from src.services.square_autopilot_worker import square_autopilot_worker
        await square_autopilot_worker.stop()
    except Exception as exc:
        logging.getLogger(__name__).warning("Failed to stop Square Auto-Pilot worker: %s", exc)
    try:
        await _stop_channel_runtime()
    finally:
        await _stop_scheduled_research_executor()


@asynccontextmanager
async def _lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Run API startup and guaranteed reverse-order shutdown."""
    try:
        await _run_startup_preflight()
        yield
    finally:
        await _stop_scheduled_research_on_shutdown()


app = FastAPI(
    title="Veltrix Trading API",
    description="Veltrix Trading API: natural-language finance research, backtesting, and swarm workflows",
    version=APP_VERSION,
    docs_url=None,  # docs/redoc/openapi re-registered behind require_auth
    redoc_url=None,  # in register_system_routes -- see the rationale there
    openapi_url=None,
    lifespan=_lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from src.core.security_middleware import PayloadSizeLimitMiddleware  # noqa: E402
from src.core.rate_limiter import RateLimitMiddleware  # noqa: E402

app.add_middleware(PayloadSizeLimitMiddleware)
app.add_middleware(RateLimitMiddleware)

app.middleware("http")(_reject_untrusted_loopback_host)
app.middleware("http")(_spa_html_deep_link_fallback)
app.middleware("http")(_apply_security_headers)

from src.core.errors import register_error_handlers  # noqa: E402
register_error_handlers(app)


# Route registration + re-exports

# --- Runs ---
from src.api.runs_routes import register_runs_routes  # noqa: E402
register_runs_routes(app)

from src.api.runs_routes import (  # noqa: F401, E402
    _load_json_file,
    _load_csv_to_dict,
    _build_response_from_run_dir,
)
from src.api.attribution_routes import register_attribution_routes  # noqa: E402
register_attribution_routes(app)

# --- Sessions ---
from src.api.sessions_routes import register_sessions_routes  # noqa: E402
register_sessions_routes(app)

from src.api.sessions_routes import (  # noqa: F401, E402
    _goal_store,
    _live_action_frame_from_tool_result,
    _mandate_proposal_frame_from_tool_result,
)

# --- System ---
from src.api.system_routes import register_system_routes  # noqa: E402
register_system_routes(app)

from src.api.system_routes import _terminate_current_process  # noqa: F401, E402

# --- Settings ---
from src.api.settings_routes import register_settings_routes  # noqa: E402
register_settings_routes(app)

from src.api.settings_routes import (  # noqa: F401, E402
    _baostock_supported,
    _baostock_installed,
    _load_llm_providers,
)

# --- Uploads ---
try:
    from src.api.uploads_routes import register_uploads_routes  # noqa: E402
    register_uploads_routes(app)
except Exception as _upload_exc:
    logging.getLogger(__name__).warning("Uploads routes skipped: %s", _upload_exc)

try:
    from src.api.uploads_routes import (  # noqa: F401, E402
        MAX_UPLOAD_SIZE,
        _BLOCKED_UPLOAD_EXT,
        _BLOCKED_UPLOAD_NAMES,
        _SHADOW_ID_RE,
        _UPLOAD_CHUNK_SIZE,
    )
except Exception:
    pass

# --- Channels ---
from src.api.channels_routes import register_channels_routes  # noqa: E402
register_channels_routes(app)
from src.api.qveris_routes import qveris_router  # noqa: E402  # QVERIS-INTEGRATION
app.include_router(qveris_router)  # QVERIS-INTEGRATION

from src.api.channels_routes import (  # noqa: F401, E402
    ChannelPairingCommandRequest,
)

# --- Swarm ---
from src.api.swarm_routes import register_swarm_routes  # noqa: E402
register_swarm_routes(app)

from src.api.swarm_routes import _get_swarm_runtime  # noqa: F401, E402

# --- Live trading ---
from src.api.live_routes import register_live_routes  # noqa: E402
register_live_routes(app)

from src.api.live_routes import (  # noqa: F401, E402
    CommitMandateRequest,
    LiveHaltRequest,
    LiveAuthorizeRequest,
    LiveRunnerControlRequest,
    BrokerAuthState,
    MandateLimits,
    ActiveMandateState,
    RunnerLivenessState,
    LiveBrokerStatus,
    LiveStatusResponse,
    LiveRunnerUnavailable,
    _runner_tasks,
    _runner_factory,
    _emit_live_event,
    _fetch_broker_ceilings,
    _known_live_brokers,
    _oauth_token_present,
    _active_mandate_state,
    _runner_liveness_state,
    _live_broker_adapter,
    _build_live_runner,
    _drive_runner,
    _connector_verify_cache,
    _check_connector_status,
)

# --- Alpha Zoo ---
from src.api.alpha_routes import register_alpha_routes  # noqa: E402
register_alpha_routes(app)

# --- Options analysis ---
try:
    from src.api.options_routes import register_options_routes  # noqa: E402
    register_options_routes(app)
except Exception as _options_exc:
    logging.getLogger(__name__).warning("Options routes skipped: %s", _options_exc)

# --- Auth helpers (SSE tickets) ---
from src.api.auth_routes import register_auth_routes  # noqa: E402
register_auth_routes(app)

# --- OpenBB Workspace agent bridge (GET /agents.json, POST /v1/query) ---
# No-op unless the optional `openbb` extra is installed; self-reports either way.
from src.openbb_bridge import try_register_openbb_routes  # noqa: E402  # OPENBB-WORKSPACE-INTEGRATION
try_register_openbb_routes(app)

# --- Scheduled research ---
from src.api.scheduled_routes import register_scheduled_routes  # noqa: E402
register_scheduled_routes(app)

# --- Binance USD-M Futures Live Execution ---
from src.api.futures_routes import register_futures_routes  # noqa: E402
register_futures_routes(app)

# --- Physical Reflections & Strategy Active Learning Loop ---
from src.api.reflection_routes import register_reflection_routes  # noqa: E402
register_reflection_routes(app)

# --- In-Flight Position Evaluation & LLM Circuit Breaker ---
from src.api.position_eval_routes import register_position_eval_routes  # noqa: E402
register_position_eval_routes(app)

# --- Autonomous Closed-Loop Self-Optimizing Engine & Changelog ---
from src.api.optimization_bridge import register_optimization_bridge_routes  # noqa: E402
register_optimization_bridge_routes(app)

# --- Dual-Stream AI Market & Token Analysis ---
try:
    from src.api.market_ai_routes import register_market_ai_routes  # noqa: E402
    register_market_ai_routes(app)
except Exception as _market_ai_exc:
    logging.getLogger(__name__).warning("Market AI routes skipped: %s", _market_ai_exc)

# --- Strategy Lab MCP & AI Attribution Engine ---
from src.api.strategy_lab_routes import router as strategy_lab_router  # noqa: E402
app.include_router(strategy_lab_router)

# --- Quant Strategy Dynamic Configuration & Telemetry ---
from src.api.strategy_config_routes import router as strategy_config_router  # noqa: E402
app.include_router(strategy_config_router)

# --- Binance Square Studio & Automated Signals ---
from src.api.square_routes import router as square_router  # noqa: E402
app.include_router(square_router)

# --- Macro Calendar & Risk Event Radar ---
from src.api.calendar_routes import router as calendar_router  # noqa: E402
app.include_router(calendar_router)

# --- Per-account Watchlist ---
from src.api.watchlist_routes import router as watchlist_router  # noqa: E402
app.include_router(watchlist_router)

# --- Centralized API Key Management (JSON Priority 1, .env Priority 2) ---
from src.api.key_routes import router as key_router  # noqa: E402
app.include_router(key_router)

# --- Authentication, Accounts, User Config & Admin ---
from src.api.auth_api_routes import router as auth_router  # noqa: E402
app.include_router(auth_router)

from src.api.user_config_routes import router as user_config_router  # noqa: E402
app.include_router(user_config_router)

from src.api.admin_api_routes import router as admin_router  # noqa: E402
app.include_router(admin_router)

from src.api.admin_knowledge_routes import router as admin_knowledge_router  # noqa: E402
app.include_router(admin_knowledge_router)

from pydantic import BaseModel as _BaseModel
class _TerminalLogRequest(_BaseModel):
    level: str = "INFO"
    category: str = "BOT"
    message: str

@app.post("/api/terminal-log")
async def _handle_terminal_log(payload: _TerminalLogRequest):
    """Receive live log streams from Frontend Bot and print directly to the Terminal."""
    from datetime import datetime as _dt
    now = _dt.now().strftime("%H:%M:%S")
    color = "\033[92m" if payload.level == "TRADE" else "\033[93m" if payload.level == "WARN" else "\033[91m" if payload.level == "ERROR" else "\033[96m"
    reset = "\033[0m"
    print(f"[{now}] {color}[{payload.level}] [{payload.category}]{reset} {payload.message}", flush=True)
    return {"status": "ok"}


from src.api.scheduled_routes import (  # noqa: E402, F401
    CreateRunFromPlaybookRequest,
    CreateScheduledRunRequest,
    PlaybookResponse,
    ScheduledRunResponse,
    _dispatch_scheduled_research_job,
    _get_scheduled_research_executor,
    _get_scheduled_research_store,
    _scheduled_research_scheduler_enabled,
)


# ============================================================================
# Main Entry Point
# ============================================================================

def serve_main(argv: list[str] | None = None) -> int:
    """Start the API server from CLI-style arguments."""
    import argparse
    import os
    import uvicorn

    default_port = int(os.environ.get("PORT", os.environ.get("VIBE_TRADING_PORT", 8000)))
    default_host = os.environ.get("HOST", "127.0.0.1")

    parser = argparse.ArgumentParser(description="Vibe-Trading API Server")
    parser.add_argument("--port", type=int, default=default_port, help=f"Listen port (default {default_port})")
    parser.add_argument("--host", default=default_host, help=f"Bind address (default {default_host})")
    parser.add_argument("--reload", action="store_true", default=False, help="Auto-reload server on code changes")
    try:
        args = parser.parse_args(argv)
    except SystemExit as exc:
        return int(exc.code) if isinstance(exc.code, int) else 2

    if not _is_loopback_bind_host(args.host) and not _configured_api_key():
        print(
            f"[warn] Binding to {args.host} without API_AUTH_KEY set. "
            f"Remote requests are rejected by the loopback peer-IP check, "
            f"but consider using --host 127.0.0.1 for local-only access."
        )

    project_root = Path(__file__).resolve().parent.parent

    print("=" * 50)
    print("  Vibe-Trading API Server [Pure API Engine]")
    print(f"  http://127.0.0.1:{args.port}")
    print(f"  Reload on change: {'ENABLED' if args.reload else 'DISABLED'}")
    print("=" * 50)

    # Redact api_key=/ticket= values from Uvicorn's access log
    install_access_log_redaction_filter()

    # Route Uvicorn logs to stdout so PM2 does not label normal INFO logs as red/stderr
    import uvicorn.config
    log_config = dict(uvicorn.config.LOGGING_CONFIG)
    if "handlers" in log_config:
        if "default" in log_config["handlers"]:
            log_config["handlers"]["default"]["stream"] = "ext://sys.stdout"
        if "access" in log_config["handlers"]:
            log_config["handlers"]["access"]["stream"] = "ext://sys.stdout"

    if args.reload:
        reload_dirs = [
            str(project_root / "backend"),
            str(project_root / "backend" / "strategies")
        ]
        backend_dir = str(project_root / "backend")
        proj_root_str = str(project_root)
        current_pp = os.environ.get("PYTHONPATH", "")
        parts = [proj_root_str, backend_dir]
        if current_pp:
            parts.append(current_pp)
        os.environ["PYTHONPATH"] = os.pathsep.join(parts)

        if proj_root_str not in _sys.path:
            _sys.path.insert(0, proj_root_str)
        if backend_dir not in _sys.path:
            _sys.path.insert(0, backend_dir)

        uvicorn.run(
            "backend.api_server:app",
            host=args.host,
            port=args.port,
            reload=True,
            reload_dirs=reload_dirs,
            log_level="info",
            log_config=log_config
        )
    else:
        uvicorn.run(app, host=args.host, port=args.port, log_level="info", log_config=log_config)
    return 0


if __name__ == "__main__":
    raise SystemExit(serve_main())

