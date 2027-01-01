"""Access-control tests for the user/admin split on trading-facing routers.

Covers the Phase 1 guard rollout: user surfaces require an authenticated
account, Strategy Lab is admin-only, and the end-user JWT is accepted from the
dedicated ``X-User-Token`` header so it never competes with the shared operator
key carried in ``Authorization``.
"""

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.api.calendar_routes import router as calendar_router
from src.api.market_ai_routes import router as market_ai_router
from src.api.position_eval_routes import router as position_eval_router
from src.api.strategy_lab_routes import router as strategy_lab_router
from src.auth.dependencies import USER_TOKEN_HEADER, get_current_user, require_admin

USER_PROTECTED_ENDPOINTS = [
    ("GET", "/api/calendar/events"),
    ("GET", "/api/analysis/market-overview"),
    ("GET", "/api/eval/prompts"),
]

ADMIN_PROTECTED_ENDPOINTS = [
    ("GET", "/api/strategy-lab/trades"),
    ("GET", "/api/strategy-lab/strategies"),
]

FAKE_USER = {"id": "user-1", "email": "trader@test.local", "role": "user", "is_active": True}
FAKE_ADMIN = {"id": "admin-1", "email": "admin@test.local", "role": "admin", "is_active": True}


def _build_app() -> FastAPI:
    app = FastAPI()
    for router in (calendar_router, market_ai_router, position_eval_router, strategy_lab_router):
        app.include_router(router)
    return app


class TestRouteAccessControl(unittest.TestCase):
    def setUp(self):
        self.app = _build_app()
        self.client = TestClient(self.app)

    def tearDown(self):
        self.app.dependency_overrides.clear()

    def test_user_routes_reject_anonymous_callers(self):
        """Signed-out callers must not reach user data surfaces."""
        for method, path in USER_PROTECTED_ENDPOINTS:
            with self.subTest(path=path):
                resp = self.client.request(method, path)
                self.assertEqual(resp.status_code, 401, f"{path} should require auth")

    def test_strategy_lab_rejects_anonymous_callers(self):
        for method, path in ADMIN_PROTECTED_ENDPOINTS:
            with self.subTest(path=path):
                resp = self.client.request(method, path)
                self.assertEqual(resp.status_code, 401, f"{path} should require auth")

    def test_strategy_lab_rejects_non_admin_user(self):
        """A signed-in regular user must be refused Strategy Lab, not just anonymous ones."""
        self.app.dependency_overrides[get_current_user] = lambda: FAKE_USER
        for method, path in ADMIN_PROTECTED_ENDPOINTS:
            with self.subTest(path=path):
                resp = self.client.request(method, path)
                self.assertEqual(resp.status_code, 403, f"{path} should be admin-only")

    def test_strategy_lab_allows_admin(self):
        self.app.dependency_overrides[require_admin] = lambda: FAKE_ADMIN
        resp = self.client.get("/api/strategy-lab/strategies")
        self.assertNotIn(resp.status_code, (401, 403))

    def test_user_routes_allow_authenticated_user(self):
        self.app.dependency_overrides[get_current_user] = lambda: FAKE_USER
        resp = self.client.get("/api/calendar/events")
        self.assertEqual(resp.status_code, 200)


class TestUserTokenHeader(unittest.TestCase):
    """The Web UI sends the user JWT in X-User-Token; Authorization stays reserved."""

    def test_header_constant_matches_frontend_contract(self):
        self.assertEqual(USER_TOKEN_HEADER, "X-User-Token")

    def test_invalid_user_token_header_is_rejected(self):
        app = _build_app()
        client = TestClient(app)
        resp = client.get("/api/calendar/events", headers={USER_TOKEN_HEADER: "not-a-jwt"})
        self.assertEqual(resp.status_code, 401)

    def test_shared_key_authorization_header_does_not_grant_user_access(self):
        """An operator shared key in Authorization must not be read as a user session."""
        app = _build_app()
        client = TestClient(app)
        resp = client.get("/api/calendar/events", headers={"Authorization": "Bearer shared-operator-key"})
        self.assertEqual(resp.status_code, 401)


if __name__ == "__main__":
    unittest.main()
