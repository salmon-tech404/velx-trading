import unittest
from src.api.square_routes import ScheduleConfigModel
from src.services.square_publisher import square_publisher_service


class TestSquareStudioStopLossConfig(unittest.TestCase):
    def test_camel_case_parsing(self):
        """Frontend sends camelCase JSON payloads; ensure Pydantic model parses them correctly."""
        payload = {
            "dailyLimit": 8,
            "cooldownMinutes": 60,
            "slType": "random",
            "slPercent": 4.5,
            "slMinPercent": 2.5,
            "slMaxPercent": 6.5,
        }
        model = ScheduleConfigModel.model_validate(payload)
        self.assertEqual(model.daily_limit, 8)
        self.assertEqual(model.cooldown_minutes, 60)
        self.assertEqual(model.sl_type, "random")
        self.assertEqual(model.sl_percent, 4.5)
        self.assertEqual(model.sl_min_percent, 2.5)
        self.assertEqual(model.sl_max_percent, 6.5)

    def test_snake_case_parsing(self):
        """Backend storage uses snake_case JSON payloads."""
        payload = {
            "daily_limit": 10,
            "cooldown_minutes": 90,
            "sl_type": "fixed",
            "sl_percent": 7.0,
            "sl_min_percent": 3.0,
            "sl_max_percent": 8.0,
        }
        model = ScheduleConfigModel.model_validate(payload)
        self.assertEqual(model.daily_limit, 10)
        self.assertEqual(model.sl_type, "fixed")
        self.assertEqual(model.sl_percent, 7.0)

    def test_publisher_service_config_has_sl_fields(self):
        """square_publisher_service defaults or loaded config must include sl_* fields."""
        cfg = square_publisher_service.get_config()
        self.assertIn("sl_type", cfg)
        self.assertIn("sl_percent", cfg)
        self.assertIn("sl_min_percent", cfg)
        self.assertIn("sl_max_percent", cfg)

    def test_minimum_cooldown_five_minutes(self):
        """Ensure min GAP 5 minutes is valid in ScheduleConfigModel and values < 5 are rejected."""
        from pydantic import ValidationError
        payload = {"cooldownMinutes": 5}
        model = ScheduleConfigModel.model_validate(payload)
        self.assertEqual(model.cooldown_minutes, 5)

        with self.assertRaises(ValidationError):
            ScheduleConfigModel.model_validate({"cooldownMinutes": 4})


if __name__ == "__main__":
    unittest.main()
