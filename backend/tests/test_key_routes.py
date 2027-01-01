"""API routes tests for /api/keys."""

import sys
from pathlib import Path
from fastapi.testclient import TestClient
import pytest

# Ensure backend in sys.path
backend_path = str(Path(__file__).resolve().parents[1])
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

import api_server
app = api_server.app
from src.services.key_manager import key_manager


def test_api_keys_crud_endpoints(tmp_path: Path):
    """Test full CRUD lifecycle via /api/keys endpoints."""
    # Point key_manager to isolated tmp json file for testing
    old_json = key_manager._json_path
    key_manager._json_path = tmp_path / "test_api_keys.json"
    key_manager._ensure_json_file()

    try:
        client = TestClient(app)

        # 1. GET /api/keys
        res = client.get("/api/keys")
        assert res.status_code == 200
        data = res.json()
        assert data["success"] is True
        assert "BINANCE_SQUARE_API_KEY" in data["keys"]
        assert "GEMINI_API_KEY" in data["keys"]

        # 2. PUT /api/keys (Save keys)
        save_res = client.put("/api/keys", json={
            "keys": {
                "BINANCE_SQUARE_API_KEY": "sq-api-key-test-abc",
                "GEMINI_API_KEY": "AIzaSy-Test-Gemini-12345",
            }
        })
        assert save_res.status_code == 200
        save_data = save_res.json()
        assert save_data["success"] is True
        assert save_data["keys"]["BINANCE_SQUARE_API_KEY"]["is_configured"] is True
        assert save_data["keys"]["BINANCE_SQUARE_API_KEY"]["source"] == "json"
        assert save_data["keys"]["GEMINI_API_KEY"]["is_configured"] is True
        assert save_data["keys"]["GEMINI_API_KEY"]["source"] == "json"

        # 3. GET /api/keys/raw
        raw_res = client.get("/api/keys/raw")
        assert raw_res.status_code == 200
        raw_data = raw_res.json()
        assert raw_data["keys"]["BINANCE_SQUARE_API_KEY"]["value"] == "sq-api-key-test-abc"
        assert raw_data["keys"]["GEMINI_API_KEY"]["value"] == "AIzaSy-Test-Gemini-12345"

        # 4. DELETE /api/keys/{key_name}
        del_res = client.delete("/api/keys/BINANCE_SQUARE_API_KEY")
        assert del_res.status_code == 200
        del_data = del_res.json()
        assert del_data["success"] is True
        assert del_data["deleted_from_json"] is True

    finally:
        key_manager._json_path = old_json
