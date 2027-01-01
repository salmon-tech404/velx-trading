"""DeepSeek post generation must disable reasoning and flag truncated output."""

from unittest.mock import MagicMock, patch

from src.services.square_publisher import square_publisher_service


def _fake_client(finish_reason: str):
    resp = MagicMock()
    resp.status_code = 200
    resp.json.return_value = {"choices": [{"message": {"content": "Bài viết"}, "finish_reason": finish_reason}]}
    client = MagicMock()
    client.__enter__.return_value = client
    client.post.return_value = resp
    return client


def test_deepseek_payload_disables_thinking_and_reports_truncation():
    client = _fake_client("length")
    with patch("src.services.square_publisher.httpx.Client", return_value=client):
        res = square_publisher_service.generate_ai_post(
            provider="deepseek", model="deepseek-flash", api_key="sk-test", prompt="p", system_prompt="s", max_tokens=100
        )
    payload = client.post.call_args.kwargs["json"]
    assert payload["thinking"] == {"type": "disabled"}
    assert res["success"] is True and res["truncated"] is True


def test_deepseek_complete_output_not_flagged():
    client = _fake_client("stop")
    with patch("src.services.square_publisher.httpx.Client", return_value=client):
        res = square_publisher_service.generate_ai_post(
            provider="deepseek", model="deepseek-flash", api_key="sk-test", prompt="p", max_tokens=100
        )
    assert res["truncated"] is False
