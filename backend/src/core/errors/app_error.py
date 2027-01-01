from __future__ import annotations

from typing import Any, Dict, Optional


class AppError(Exception):
    """Enterprise standardized error for all business & API exceptions.

    Adheres to CODING_STANDARDS_AND_RULES.md Section 7.3.2:
    - Never returns raw hardcoded strings to client.
    - Provides machine-readable error code, i18n messageKey, and parameter map.
    """

    def __init__(
        self,
        status_code: int = 400,
        code: str = "BAD_REQUEST",
        message_key: str = "errors.badRequest",
        params: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(f"[{code}] {message_key}")
        self.status_code = status_code
        self.code = code
        self.message_key = message_key
        self.params = params or {}

    def to_dict(self) -> Dict[str, Any]:
        return {
            "success": False,
            "error": {
                "code": self.code,
                "messageKey": self.message_key,
                "params": self.params,
            },
        }

    @classmethod
    def not_found(cls, message_key: str = "errors.notFound", params: Optional[Dict[str, Any]] = None) -> AppError:
        return cls(status_code=404, code="NOT_FOUND", message_key=message_key, params=params)

    @classmethod
    def bad_request(cls, message_key: str = "errors.badRequest", params: Optional[Dict[str, Any]] = None) -> AppError:
        return cls(status_code=400, code="BAD_REQUEST", message_key=message_key, params=params)

    @classmethod
    def unauthorized(cls, message_key: str = "errors.unauthorized", params: Optional[Dict[str, Any]] = None) -> AppError:
        return cls(status_code=401, code="UNAUTHORIZED", message_key=message_key, params=params)

    @classmethod
    def forbidden(cls, message_key: str = "errors.forbidden", params: Optional[Dict[str, Any]] = None) -> AppError:
        return cls(status_code=403, code="FORBIDDEN", message_key=message_key, params=params)

    @classmethod
    def conflict(cls, message_key: str = "errors.conflict", params: Optional[Dict[str, Any]] = None) -> AppError:
        return cls(status_code=409, code="CONFLICT", message_key=message_key, params=params)

    @classmethod
    def internal(cls, message_key: str = "errors.internal", params: Optional[Dict[str, Any]] = None) -> AppError:
        return cls(status_code=500, code="INTERNAL_SERVER_ERROR", message_key=message_key, params=params)
