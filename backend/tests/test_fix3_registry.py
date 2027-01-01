"""Test suite for Written Registry and duplicate risk (P3-T03)."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

import pytest

from src.services.news_intelligence.written_registry import WrittenRegistry

UTC = timezone.utc


def test_registry_record_and_article_id_match(tmp_path: Path):
    """Recording a story and matching by shared article_id."""
    reg_file = tmp_path / "news_written_registry.json"
    reg = WrittenRegistry(reg_file)

    story = {"id": "st-a-1", "article_ids": ["a-101", "a-102"], "title": "BTC Breakout"}
    entry = reg.record(story, "Full body content of article", mode="hot", symbol=None, article_format="breaking")

    assert entry["story_id"] == "st-a-1"
    assert entry["article_ids"] == ["a-101", "a-102"]
    assert "content" not in entry
    assert "content_hash" in entry

    # Match by overlapping article_id
    match = reg.find_match({"id": "st-diff", "article_ids": ["a-102", "a-999"]})
    assert match is not None
    assert match["story_id"] == "st-a-1"

    # Non-overlapping article_id
    no_match = reg.find_match({"id": "st-diff", "article_ids": ["a-888"]})
    assert no_match is None


def test_registry_embedding_similarity_match(tmp_path: Path):
    """Cosine >= 0.85 matches, cosine 0.5 does not."""
    reg_file = tmp_path / "news_written_registry.json"
    reg = WrittenRegistry(reg_file)

    story = {"id": "st-a-1", "article_ids": ["a-1"], "title": "Base Story"}
    reg.record(story, "Sample content", mode="hot", symbol="BTC", article_format="breaking", embedding=[1.0, 0.0, 0.0])

    # Cosine 0.90 -> matches
    match_high = reg.find_match(
        {"id": "st-diff", "article_ids": ["different-id"]},
        story_embedding=[0.9, math.sqrt(1 - 0.81), 0.0],
    )
    assert match_high is not None
    assert match_high["story_id"] == "st-a-1"

    # Cosine 0.50 -> does not match
    match_low = reg.find_match(
        {"id": "st-diff", "article_ids": ["different-id"]},
        story_embedding=[0.5, math.sqrt(0.75), 0.0],
    )
    assert match_low is None


def test_registry_expiration_31_days(tmp_path: Path):
    """Entries older than within_days (30 days default) must not match."""
    reg_file = tmp_path / "news_written_registry.json"
    reg = WrittenRegistry(reg_file)

    old_date = datetime.now(UTC) - timedelta(days=31)
    story = {"id": "st-old", "article_ids": ["a-old"], "title": "Old Story"}
    reg.record(story, "Old article content", mode="hot", symbol=None, article_format="explainer", now=old_date)

    # 31 days old should not match within 30 days
    match_expired = reg.find_match({"id": "st-new", "article_ids": ["a-old"]}, within_days=30)
    assert match_expired is None

    # But should match if within 60 days
    match_valid = reg.find_match({"id": "st-new", "article_ids": ["a-old"]}, within_days=60)
    assert match_valid is not None


def test_atomic_write_failure_resilience(tmp_path: Path):
    """When atomic replace fails mid-way, original registry file remains intact."""
    reg_file = tmp_path / "news_written_registry.json"
    reg = WrittenRegistry(reg_file)

    story1 = {"id": "st-1", "article_ids": ["a-1"], "title": "First Story"}
    reg.record(story1, "Content 1", mode="hot", symbol=None, article_format="breaking")

    original_content = reg_file.read_text(encoding="utf-8")
    assert "Content 1" not in original_content  # Full content not stored
    assert "st-1" in original_content

    # Mock os.replace to raise OSError
    story2 = {"id": "st-2", "article_ids": ["a-2"], "title": "Second Story"}
    with mock.patch("os.replace", side_effect=OSError("Disk write error")):
        with pytest.raises(OSError):
            reg.record(story2, "Content 2", mode="hot", symbol=None, article_format="breaking")

    # Verify original file was preserved unchanged
    current_content = reg_file.read_text(encoding="utf-8")
    assert current_content == original_content
    assert "st-2" not in current_content


def test_duplicate_risk_check(tmp_path: Path):
    """Cosine >= 0.90 flags duplicate risk."""
    reg_file = tmp_path / "news_written_registry.json"
    reg = WrittenRegistry(reg_file)

    story = {"id": "st-1", "article_ids": ["a-1"], "title": "Market Crash Analysis"}
    reg.record(story, "Body", mode="hot", symbol=None, article_format="breaking", embedding=[1.0, 0.0, 0.0])

    # Embedding with 0.95 similarity
    risk = reg.check_duplicate_risk([0.95, math.sqrt(1 - 0.95**2), 0.0])
    assert risk is not None
    assert risk["similar_title"] == "Market Crash Analysis"
    assert risk["similarity"] >= 0.90

    # Embedding with 0.70 similarity
    no_risk = reg.check_duplicate_risk([0.70, math.sqrt(1 - 0.70**2), 0.0])
    assert no_risk is None
