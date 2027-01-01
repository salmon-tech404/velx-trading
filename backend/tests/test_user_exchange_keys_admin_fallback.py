from unittest.mock import patch
from src.services.user_config_service import user_config_service


def test_user_exchange_keys_regular_user_unconfigured():
    with patch("src.services.user_config_service.get_db") as mock_db:
        mock_conn = mock_db.return_value.__enter__.return_value
        mock_conn.execute.return_value.fetchall.return_value = []

        res = user_config_service.get_user_exchange_keys("user-123", is_admin=False)
        assert res["testnet"]["configured"] is False
        assert res["mainnet"]["configured"] is False


def test_user_exchange_keys_admin_fallback_from_env():
    with patch("src.services.user_config_service.get_db") as mock_db:
        mock_conn = mock_db.return_value.__enter__.return_value
        mock_conn.execute.return_value.fetchall.return_value = []

        with patch("src.services.key_manager.key_manager.get_key") as mock_get_key:
            def side_effect(key_name):
                if key_name == "BINANCE_TESTNET_API_KEY":
                    return "testnet_key_12345678"
                if key_name == "BINANCE_TESTNET_API_SECRET":
                    return "testnet_secret_12345678"
                if key_name == "BINANCE_API_KEY":
                    return "mainnet_key_12345678"
                if key_name == "BINANCE_API_SECRET":
                    return "mainnet_secret_12345678"
                return ""

            mock_get_key.side_effect = side_effect

            res = user_config_service.get_user_exchange_keys("admin-123", is_admin=True)
            assert res["testnet"]["configured"] is True
            assert res["testnet"]["updatedAt"] == "env:operator"
            assert res["mainnet"]["configured"] is True
            assert res["mainnet"]["updatedAt"] == "env:operator"
