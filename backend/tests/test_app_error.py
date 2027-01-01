from __future__ import annotations

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.core.errors import AppError, register_error_handlers


def test_app_error_attributes():
    err = AppError(
        status_code=400,
        code="INVALID_ORDER",
        message_key="errors.trading.invalidOrder",
        params={"symbol": "BTCUSDT"},
    )
    assert err.status_code == 400
    assert err.code == "INVALID_ORDER"
    assert err.message_key == "errors.trading.invalidOrder"
    assert err.params == {"symbol": "BTCUSDT"}

    payload = err.to_dict()
    assert payload["success"] is False
    assert payload["error"]["code"] == "INVALID_ORDER"
    assert payload["error"]["messageKey"] == "errors.trading.invalidOrder"
    assert payload["error"]["params"]["symbol"] == "BTCUSDT"


def test_app_error_convenience_factories():
    err404 = AppError.not_found("errors.notFound", {"id": "123"})
    assert err404.status_code == 404
    assert err404.code == "NOT_FOUND"

    err401 = AppError.unauthorized()
    assert err401.status_code == 401
    assert err401.code == "UNAUTHORIZED"

    err403 = AppError.forbidden()
    assert err403.status_code == 403
    assert err403.code == "FORBIDDEN"


def test_app_error_exception_handler():
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/test-error")
    def trigger_error():
        raise AppError(
            status_code=422,
            code="VALIDATION_FAILED",
            message_key="errors.validationFailed",
            params={"field": "amount"},
        )

    client = TestClient(app)
    resp = client.get("/test-error")
    assert resp.status_code == 422
    data = resp.json()
    assert data["success"] is False
    assert data["error"]["code"] == "VALIDATION_FAILED"
    assert data["error"]["messageKey"] == "errors.validationFailed"
    assert data["error"]["params"]["field"] == "amount"
