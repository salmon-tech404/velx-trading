"""Security hardening middlewares: Payload size limits and error obfuscation."""

from __future__ import annotations

import logging
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

logger = logging.getLogger(__name__)

# Max body size: 2MB for standard requests, 25MB for document/knowledge file uploads
MAX_STANDARD_CONTENT_LENGTH = 2 * 1024 * 1024       # 2MB
MAX_UPLOAD_CONTENT_LENGTH = 25 * 1024 * 1024       # 25MB


class PayloadSizeLimitMiddleware(BaseHTTPMiddleware):
    """Enforces strict body size limits to prevent memory exhaustion and DoS."""

    async def dispatch(self, request: Request, call_next) -> Response:
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                length = int(content_length)
                is_upload = (
                    request.url.path.startswith("/api/upload")
                    or request.url.path.startswith("/api/admin/knowledge/upload")
                )
                max_allowed = MAX_UPLOAD_CONTENT_LENGTH if is_upload else MAX_STANDARD_CONTENT_LENGTH

                if length > max_allowed:
                    logger.warning(
                        "Payload too large: %d bytes (limit: %d bytes) on %s",
                        length,
                        max_allowed,
                        request.url.path,
                    )
                    return JSONResponse(
                        status_code=413,
                        content={
                            "success": False,
                            "detail": f"Dung lượng yêu cầu quá lớn ({round(length / (1024 * 1024), 2)}MB). Giới hạn tối đa là {round(max_allowed / (1024 * 1024))}MB.",
                        },
                    )
            except ValueError:
                pass

        return await call_next(request)
