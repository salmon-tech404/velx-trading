import unittest
from unittest.mock import MagicMock, patch

from src.api.square_routes import PublishPostRequest
from src.services.square_publisher import square_publisher_service


class TestSquareImagePublish(unittest.TestCase):
    def setUp(self):
        # Sample 1x1 transparent PNG in base64
        self.sample_base64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="

    def test_request_model_with_images(self):
        """PublishPostRequest must accept up to 4 images."""
        payload = {
            "symbol": "BTCUSDT",
            "direction": "LONG",
            "content": "BTC Long Setup Entry 82000 TP 85000 SL 80000",
            "entry": 82000.0,
            "tp1": 83000.0,
            "tp2": 84000.0,
            "tp3": 85000.0,
            "sl": 80000.0,
            "images": [self.sample_base64],
        }
        req = PublishPostRequest.model_validate(payload)
        self.assertEqual(len(req.images), 1)

    def test_parse_base64_image(self):
        """_parse_base64_image correctly parses data URL without disk writes."""
        raw_bytes, mime, ext = square_publisher_service._parse_base64_image(self.sample_base64)
        self.assertIsInstance(raw_bytes, bytes)
        self.assertEqual(mime, "image/png")
        self.assertEqual(ext, "png")

    @patch("src.services.square_publisher.key_manager.get_key")
    @patch("src.services.square_publisher.httpx.Client")
    def test_publish_post_with_image_upload(self, mock_client_cls, mock_get_key):
        """When images are passed and API key is set, image is uploaded via OpenAPI v2 flow and included in imageList."""
        mock_get_key.return_value = "binance-square-test-api-key-12345"

        mock_client = MagicMock()
        mock_client_cls.return_value.__enter__.return_value = mock_client

        # Mock responses:
        # 1. presignedUrl
        resp_presign = MagicMock()
        resp_presign.status_code = 200
        resp_presign.json.return_value = {
            "code": "000000",
            "data": {
                "presignedUrl": "https://s3.binance.com/upload/test.png",
                "fileTicket": "ticket-12345",
            },
        }

        # 2. S3 PUT
        resp_s3 = MagicMock()
        resp_s3.status_code = 200

        # 3. imageStatus
        resp_status = MagicMock()
        resp_status.status_code = 200
        resp_status.json.return_value = {
            "code": "000000",
            "data": {
                "status": 1,
                "imageUrl": "https://bin.bnbstatic.com/image/20261010/test.png",
            },
        }

        # 4. content/add
        resp_add = MagicMock()
        resp_add.status_code = 200
        resp_add.json.return_value = {
            "code": "000000",
            "success": True,
            "data": {"id": "999888"},
        }

        mock_client.post.side_effect = [resp_presign, resp_status, resp_add]
        mock_client.put.return_value = resp_s3

        # Never write the real backend/data/square_history.json from a test.
        with patch("time.sleep"), patch.object(square_publisher_service, "save_history"), \
                patch.object(square_publisher_service, "_history", []):
            res = square_publisher_service.publish_post(
                symbol="BTCUSDT",
                direction="LONG",
                content="BTC Long Setup Entry 82000 TP 85000 SL 80000",
                entry=82000.0,
                tp1=83000.0,
                tp2=84000.0,
                tp3=85000.0,
                sl=80000.0,
                images=[self.sample_base64],
            )

        self.assertTrue(res["success"])
        self.assertEqual(res["post_id"], "SQ-999888")

        # Verify content/add call received contentType=1 and imageList
        add_call_kwargs = mock_client.post.call_args_list[-1]
        sent_body = add_call_kwargs.kwargs.get("json", {})
        self.assertEqual(sent_body.get("contentType"), 1)
        self.assertIn("imageList", sent_body)
        self.assertEqual(sent_body["imageList"], ["https://bin.bnbstatic.com/image/20261010/test.png"])

    def test_history_does_not_contain_images(self):
        """Ephemeral RAM principle: square_history items must NOT contain images or imageList."""
        history = square_publisher_service.get_history()
        for item in history:
            self.assertNotIn("images", item)
            self.assertNotIn("imageList", item)
            self.assertNotIn("image_urls", item)


if __name__ == "__main__":
    unittest.main()
