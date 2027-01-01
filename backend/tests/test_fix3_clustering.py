"""Test suite for Fix-3 Square News intelligence clustering (P3-T02)."""

from __future__ import annotations

import copy
import itertools
import json
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List

import pytest

from src.services.news_intelligence.feed_collector import canonical_article_id
from src.services.news_intelligence.story_clusterer import cluster_articles, extract_entities

UTC = timezone.utc
FIXTURE_DIR = Path(__file__).resolve().parent / "fixtures" / "fix3"


@pytest.fixture(scope="module")
def gold_labels() -> dict:
    p = FIXTURE_DIR / "news_gold_labels_2026-10-10.json"
    return json.loads(p.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def raw_articles() -> list:
    p = FIXTURE_DIR / "news_raw_snapshot_2026-10-10.json"
    return json.loads(p.read_text(encoding="utf-8"))


def _score_clusters(stories: List[dict], gold: dict, raw: list) -> dict:
    by_aid: Dict[str, int] = {}
    for i, s in enumerate(stories):
        for aid in s.get("article_ids", []):
            by_aid[aid] = i

    def sid(link: str):
        return by_aid.get(canonical_article_id(link))

    pos = [(p["link"], q["link"]) for grp in gold["positive_groups"].values() for p, q in itertools.combinations(grp, 2)]
    rec = sum(1 for a, b in pos if sid(a) is not None and sid(a) == sid(b)) / len(pos)
    neg = [
        (n["a"]["link"], n["b"]["link"])
        for n in gold["negative_pairs"]
        if sid(n["a"]["link"]) is not None and sid(n["a"]["link"]) == sid(n["b"]["link"])
    ]
    comp_ids = {sid(link) for link in gold["binance_competition_links"]} - {None}
    media_links = [a["link"] for a in raw if a.get("source_id") != "binance_announcements"]
    comp = [link for link in media_links if sid(link) in comp_ids]
    missing = [link for link in media_links if sid(link) is None]

    return {"recall": rec, "neg": neg, "comp": comp, "missing": missing}


def _one_hot_embedder(gold: dict):
    group_of = {}
    for k, (name, grp) in enumerate(gold["positive_groups"].items()):
        for it in grp:
            group_of[it["title"]] = k
    dim = 64
    rng = random.Random(7)
    cache = {}

    def embed(texts: List[str]) -> List[List[float]]:
        out = []
        for t in texts:
            title = next((tt for tt in group_of if t.startswith(tt)), None)
            if title is not None:
                v = [0.0] * dim
                v[group_of[title]] = 1.0
            else:
                if t not in cache:
                    cache[t] = [rng.uniform(-1, 1) for _ in range(dim)]
                v = cache[t]
            out.append(v)
        return out

    return embed


def test_extract_entities_standalone():
    """Verify entity extraction correctly finds tickers and named proper nouns."""
    ents = extract_entities("Ethereum and Solana Surge as SEC Clarifies Token Staking Rules", "Vitalik comments on L2")
    assert "ETH" in ents
    assert "SOL" in ents
    assert "SEC" in ents

    mashinsky_ents = extract_entities("New York AG Secures Up to $35M From Ex-Celsius CEO Alex Mashinsky", "")
    assert "Celsius" in mashinsky_ents
    assert "Mashinsky" in mashinsky_ents or "Alex Mashinsky" in mashinsky_ents


def test_common_word_tickers_need_upper_case():
    """English words such as 'near', 'link', 'ton' must not be tagged as tokens."""
    ents = extract_entities("Bitcoin nears 3-week low, steadies near $82,500", "a ton of liquidity, link in bio")
    assert "NEAR" not in ents
    assert "TON" not in ents
    assert "LINK" not in ents
    assert "BTC" in ents

    assert "NEAR" in extract_entities("NEAR Rockets by 10% Daily", "")
    assert "NEAR" in extract_entities("Traders pile into $NEAR", "")
    assert "NEAR" in extract_entities("Near Protocol unveils sharding upgrade", "")


def test_lexical_clustering_offline(gold_labels, raw_articles):
    """Lexical clustering on fixture must achieve recall >= 0.65 with 0 negatives and 0 Binance competition merges."""
    stories = cluster_articles(copy.deepcopy(raw_articles), embed_fn=None, now=datetime(2026, 10, 10, 8, tzinfo=UTC))
    assert len(stories) > 0

    scores = _score_clusters(stories, gold_labels, raw_articles)
    assert not scores["missing"], f"Some articles missing from clusters: {scores['missing']}"
    assert not scores["neg"], f"Negative pairs clustered together: {scores['neg']}"
    assert not scores["comp"], f"Media articles merged with Binance competition notices: {scores['comp']}"
    assert scores["recall"] >= 0.65, f"Lexical recall {scores['recall']:.2f} < 0.65"

    for s in stories:
        if s["verification_status"] == "verified":
            assert s.get("publisher_count", 0) >= 2, f"Verified story has <2 publishers: {s['title']}"
        for key in ("id", "title", "sources", "article_ids", "publisher_count", "related_tokens", "entities"):
            assert key in s, f"Story missing required key: {key}"
        assert s["id"].startswith("st-a-")


def test_embedding_clustering_one_hot(gold_labels, raw_articles):
    """Embedding clustering with ideal one-hot vectors must achieve recall = 1.0 and 0 negatives."""
    embed_fn = _one_hot_embedder(gold_labels)
    stories = cluster_articles(copy.deepcopy(raw_articles), embed_fn=embed_fn, now=datetime(2026, 10, 10, 8, tzinfo=UTC))
    assert len(stories) > 0

    scores = _score_clusters(stories, gold_labels, raw_articles)
    assert not scores["neg"], f"Negative pairs clustered together in embedding mode: {scores['neg']}"
    assert scores["recall"] == 1.0, f"One-hot embedding recall {scores['recall']:.2f} != 1.0"


def test_order_invariance_shuffling(raw_articles):
    """Randomly shuffled inputs with different seeds must produce the exact same set of story IDs."""
    baseline_stories = cluster_articles(copy.deepcopy(raw_articles), embed_fn=None, now=datetime(2026, 10, 10, 8, tzinfo=UTC))
    baseline_ids = sorted(s["id"] for s in baseline_stories)

    for seed in (1, 2, 3):
        shuffled = copy.deepcopy(raw_articles)
        random.Random(seed).shuffle(shuffled)
        shuffled_stories = cluster_articles(shuffled, embed_fn=None, now=datetime(2026, 10, 10, 8, tzinfo=UTC))
        shuffled_ids = sorted(s["id"] for s in shuffled_stories)
        assert shuffled_ids == baseline_ids, f"Story IDs differed on seed {seed}"
