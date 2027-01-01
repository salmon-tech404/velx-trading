"""Crypto News Multi-Source Fact Verification Service.

Acts as a backward-compatible wrapper calling story_clusterer.cluster_articles.
"""

from __future__ import annotations

from typing import Any, Dict, List

from src.services.news_intelligence.story_clusterer import _detect_topic, cluster_articles

__all__ = ["FactVerifier", "fact_verifier", "_detect_topic"]


class FactVerifier:
    """Backward-compatible wrapper for news clustering and verification."""

    @classmethod
    def cluster_and_verify(cls, articles: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Group raw articles into clustered stories using lexical mode."""
        return cluster_articles(articles, embed_fn=None)


fact_verifier = FactVerifier()
