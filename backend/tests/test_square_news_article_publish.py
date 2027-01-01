import unittest
from unittest.mock import MagicMock, patch

from src.api.square_routes import PublishArticleRequest
from src.services.square_publisher import square_publisher_service


class TestSquareNewsArticlePublish(unittest.TestCase):
    def setUp(self):
        self.sample_base64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="

    def test_request_model(self):
        """PublishArticleRequest validates title, content, cover_image correctly."""
        req = PublishArticleRequest(
            title="Bitcoin Breaks 100k Resistance Level",
            content="Detailed crypto analysis content #BTC #Crypto",
            cover_image=self.sample_base64,
            article_format="breaking",
        )
        self.assertEqual(req.title, "Bitcoin Breaks 100k Resistance Level")
        self.assertEqual(req.cover_image, self.sample_base64)
        self.assertEqual(req.article_format, "breaking")

    @patch("src.services.square_publisher.key_manager.get_key")
    @patch("src.services.square_publisher.httpx.Client")
    def test_publish_article_with_cover_and_inline_image(self, mock_client_cls, mock_get_key):
        """When cover_image and inline images are present, both are uploaded to CDN and posted as contentType=2."""
        mock_get_key.return_value = "binance-square-article-key-12345"

        mock_client = MagicMock()
        mock_client_cls.return_value.__enter__.return_value = mock_client

        # Mock responses:
        # 1. presignedUrl for cover
        resp_presign_cover = MagicMock()
        resp_presign_cover.status_code = 200
        resp_presign_cover.json.return_value = {
            "code": "000000",
            "data": {
                "presignedUrl": "https://s3.binance.com/upload/cover.png",
                "fileTicket": "ticket-cover-123",
            },
        }

        # 2. presignedUrl for inline image
        resp_presign_inline = MagicMock()
        resp_presign_inline.status_code = 200
        resp_presign_inline.json.return_value = {
            "code": "000000",
            "data": {
                "presignedUrl": "https://s3.binance.com/upload/inline.png",
                "fileTicket": "ticket-inline-456",
            },
        }

        # S3 PUT response
        resp_s3 = MagicMock()
        resp_s3.status_code = 200

        # imageStatus for cover
        resp_stat_cover = MagicMock()
        resp_stat_cover.status_code = 200
        resp_stat_cover.json.return_value = {
            "code": "000000",
            "data": {
                "status": 1,
                "imageUrl": "https://bin.bnbstatic.com/image/cover_ready.png",
            },
        }

        # imageStatus for inline
        resp_stat_inline = MagicMock()
        resp_stat_inline.status_code = 200
        resp_stat_inline.json.return_value = {
            "code": "000000",
            "data": {
                "status": 1,
                "imageUrl": "https://bin.bnbstatic.com/image/inline_ready.png",
            },
        }

        # content/add response
        resp_add = MagicMock()
        resp_add.status_code = 200
        resp_add.json.return_value = {
            "code": "000000",
            "success": True,
            "data": {"id": "art-777888"},
        }

        # Sequence of POST calls:
        # 1: presign cover, 2: stat cover, 3: presign inline, 4: stat inline, 5: content/add
        mock_client.post.side_effect = [
            resp_presign_cover,
            resp_stat_cover,
            resp_presign_inline,
            resp_stat_inline,
            resp_add,
        ]
        mock_client.put.return_value = resp_s3

        content_with_inline = (
            "# Market Analysis\n\n"
            "Below is the chart analysis:\n\n"
            f"![Chart 1]({self.sample_base64})\n\n"
            "Conclusion: Bullish breakout expected."
        )

        with patch("time.sleep"), patch.object(square_publisher_service, "save_history"), \
                patch.object(square_publisher_service, "_history", []):
            res = square_publisher_service.publish_article(
                title="Bitcoin Breaks 100k Resistance Level",
                content=content_with_inline,
                cover_image=self.sample_base64,
                article_format="breaking",
            )

        self.assertTrue(res["success"])
        self.assertEqual(res["post_id"], "SQ-art-777888")
        self.assertIn("square_url", res)

        # Verify the call to content/add had contentType=2 and CDN URLs
        last_call_kwargs = mock_client.post.call_args_list[-1]
        sent_body = last_call_kwargs[1]["json"]
        self.assertEqual(sent_body["contentType"], 2)
        self.assertEqual(sent_body["title"], "Bitcoin Breaks 100k Resistance Level")
        self.assertEqual(sent_body["cover"], "https://bin.bnbstatic.com/image/cover_ready.png")
        self.assertIn("https://bin.bnbstatic.com/image/inline_ready.png", sent_body["bodyTextOnly"])
        self.assertNotIn("data:image", sent_body["bodyTextOnly"])

    @patch("src.services.square_publisher.key_manager.get_key", return_value="short")
    @patch("src.services.square_publisher.httpx.Client")
    def test_invalid_key_never_reports_success(self, mock_client_cls, _mock_get_key):
        """A too-short key must fail instead of recording a simulated post."""
        with patch.object(square_publisher_service, "save_history") as save, \
                patch.object(square_publisher_service, "_history", []):
            res = square_publisher_service.publish_article(title="Valid title", content="Long enough content")
        self.assertFalse(res["success"])
        mock_client_cls.assert_not_called()
        save.assert_not_called()

    @patch("src.services.square_publisher.key_manager.get_key", return_value="binance-square-article-key-12345")
    @patch("src.services.square_publisher.httpx.Client")
    def test_failed_cover_upload_does_not_publish(self, mock_client_cls, _mock_get_key):
        """If the cover cannot reach the CDN the article is not sent without it."""
        with patch.object(square_publisher_service, "_upload_image_to_binance", return_value=None), \
                patch.object(square_publisher_service, "save_history") as save, \
                patch.object(square_publisher_service, "_history", []):
            res = square_publisher_service.publish_article(
                title="Valid title", content="Long enough content", cover_image=self.sample_base64
            )
        self.assertFalse(res["success"])
        mock_client_cls.assert_not_called()
        save.assert_not_called()

    @patch("src.services.square_publisher.key_manager.get_key", return_value="binance-square-article-key-12345")
    @patch("src.services.square_publisher.httpx.Client")
    def test_accepted_without_id_has_no_invented_url(self, mock_client_cls, _mock_get_key):
        """Binance accepted the article but returned no id: no fake square URL."""
        resp_add = MagicMock(status_code=200)
        resp_add.json.return_value = {"code": "000000", "success": True, "data": {}}
        mock_client_cls.return_value.__enter__.return_value.post.return_value = resp_add
        with patch.object(square_publisher_service, "save_history"), \
                patch.object(square_publisher_service, "_history", []):
            res = square_publisher_service.publish_article(title="Valid title", content="Long enough content")
        self.assertTrue(res["success"])
        self.assertIsNone(res["square_url"])


if __name__ == "__main__":
    unittest.main()
