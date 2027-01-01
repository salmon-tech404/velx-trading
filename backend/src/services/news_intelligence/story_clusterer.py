"""Crypto News Event Clustering Service (v2).

Implements Bloomberg NSTM-inspired online clustering with centroid representations:
1. Lexical mode (Jaccard on title stems >= LEXICAL_JACCARD + entity overlap).
2. Embedding mode (cosine similarity with centroid + entity conditions + cluster merge).
3. Stable deterministic ordering and story ID generation ("st-" + min_article_id).
4. Exchange notices are strictly isolated as single-article clusters.
"""

from __future__ import annotations

import math
import re
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Set

from src.services.news_intelligence.feed_collector import canonical_article_id
from src.services.news_intelligence.news_config import (
    JOIN_COSINE,
    JOIN_COSINE_NO_ENTITY,
    LEXICAL_JACCARD,
    MAX_STORY_SPAN_HOURS,
    MERGE_COSINE,
)

UTC = timezone.utc

STOP_WORDS: Set[str] = {
    "the", "a", "an", "and", "or", "in", "on", "at", "to", "for", "with", "by", "of", "from", "as",
    "is", "are", "was", "were", "be", "been", "have", "has", "had", "will", "would", "could", "should",
    "says", "said", "new", "crypto", "market", "after", "over", "into", "amid", "about", "what", "how",
    "its", "their", "this", "that", "than", "more", "first", "post", "today", "now", "up", "out", "it",
    "all", "so", "can", "may", "no", "not",
}

ENTITY_STOPWORDS: Set[str] = {
    "The", "A", "An", "And", "Or", "In", "On", "At", "To", "For", "With", "By", "Of", "From", "As",
    "Is", "Are", "Was", "Were", "Be", "Been", "Have", "Has", "Had", "Will", "Would", "Could", "Should",
    "Says", "Said", "New", "Crypto", "Market", "After", "Over", "Into", "Amid", "About", "What", "How",
    "Its", "Their", "This", "That", "Than", "More", "First", "Post", "Today", "Now", "Up", "Out", "It",
    "US", "U.S.", "USA", "Why", "Who", "When", "Where", "See", "Top", "Here", "Daily", "Weekly", "Report",
    "Bitcoin's", "Ethereum's", "Crypto's",
}

COIN_ALIASES: Dict[str, str] = {
    "bitcoin": "BTC", "btc": "BTC",
    "ethereum": "ETH", "ether": "ETH", "eth": "ETH",
    "solana": "SOL", "sol": "SOL",
    "ripple": "XRP", "xrp": "XRP",
    "binance coin": "BNB", "bnb": "BNB",
    "cardano": "ADA", "ada": "ADA",
    "dogecoin": "DOGE", "doge": "DOGE",
    "avalanche": "AVAX", "avax": "AVAX",
    "sui": "SUI",
    "aptos": "APT",
    "toncoin": "TON", "ton": "TON",
    "near protocol": "NEAR",
    "polkadot": "DOT", "dot": "DOT",
    "chainlink": "LINK", "link": "LINK",
    "uniswap": "UNI", "uni": "UNI",
    "polygon": "POL", "matic": "POL", "pol": "POL",
    "litecoin": "LTC", "ltc": "LTC",
    "cosmos": "ATOM", "atom": "ATOM",
    "monero": "XMR", "xmr": "XMR",
    "stellar": "XLM", "xlm": "XLM",
    "hedera": "HBAR", "hbar": "HBAR",
    "fetch.ai": "FET", "fet": "FET",
    "bittensor": "TAO", "tao": "TAO",
    "render network": "RENDER", "rndr": "RENDER",
    "arbitrum": "ARB", "arb": "ARB",
    "optimism": "OP", "op": "OP",
    "ethena": "ENA", "ena": "ENA",
    "hyperliquid": "HYPE", "hype": "HYPE",
    "aave": "AAVE",
    "makerdao": "MKR", "mkr": "MKR",
    "injective": "INJ", "inj": "INJ",
    "fantom": "FTM", "ftm": "FTM",
    "pepe": "PEPE",
    "shiba inu": "SHIB", "shiba": "SHIB", "shib": "SHIB",
    "filecoin": "FIL", "fil": "FIL",
    "sei": "SEI",
    "celestia": "TIA", "tia": "TIA",
    "kaspa": "KAS", "kas": "KAS",
    "worldcoin": "WLD", "wld": "WLD",
    "ondo": "ONDO",
    "pendle": "PENDLE",
    "starknet": "STRK", "strk": "STRK",
    "thorchain": "RUNE", "rune": "RUNE",
    "tether": "USDT", "usdt": "USDT",
    "usdc": "USDC",
    "algorand": "ALGO", "algo": "ALGO",
    "vechain": "VET", "vet": "VET",
    "internet computer": "ICP", "icp": "ICP",
    "jupiter": "JUP", "jup": "JUP",
}

# Tickers that are also common English words or names. Matched only when written in
# upper case ("NEAR", "LINK") or as a cashtag ("$NEAR"), so "Bitcoin nears 3-week low"
# does not tag NEAR. Full project names stay in COIN_ALIASES (e.g. "near protocol").
CASE_SENSITIVE_TICKERS: Set[str] = {
    "NEAR", "LINK", "DOT", "UNI", "OP", "TON", "SOL", "ADA", "ATOM", "HYPE", "RUNE",
    "ALGO", "VET", "ARB", "SUI", "SEI", "ENA", "FIL", "INJ", "KAS", "TIA", "JUP", "POL", "TAO",
}
for _ticker in CASE_SENSITIVE_TICKERS:
    COIN_ALIASES.pop(_ticker.lower(), None)
KNOWN_TICKERS: Set[str] = set(COIN_ALIASES.values()) | CASE_SENSITIVE_TICKERS

TOPIC_KEYWORDS: Dict[str, List[str]] = {
    "security": ["hack", "exploit", "stolen", "breach", "drain", "vulnerability", "scam", "phishing", "flash loan", "ransomware", "leak"],
    "regulation": ["sec", "cftc", "binance", "coinbase", "lawsuit", "judge", "court", "senate", "doj", "treasury", "compliance", "policy", "mica", "clarity", "congress", "regulator", "legislation"],
    "ai_crypto": ["artificial intelligence", "ai agent", "ai agents", "depin", "gpu", "bittensor", "tao", "render", "virtuals", "fetch.ai", "ocean protocol", "asi alliance", "deepseek", "chatgpt", "openai", "machine learning", "neural"],
    "trading_intel": ["trading", "trader", "traders", "futures", "liquidation", "liquidations", "orderbook", "perpetual", "perpetuals", "leverage", "funding rate", "short squeeze", "long squeeze", "open interest", "hyperliquid", "scalping"],
    "macro_btc": ["bitcoin", "btc", "etf", "fed", "inflation", "cpi", "powell", "macro", "central bank", "rate cut", "rate hike", "treasuries"],
    "eth_l2": ["ethereum", "eth", "layer 2", "arbitrum", "optimism", "base", "polygon", "vitalik", "staking", "eip", "blob"],
    "defi_rwa": ["defi", "rwa", "yield", "uniswap", "aave", "lending", "liquidity", "stablecoin", "tether", "usdt", "usdc", "ethena"],
    "altcoins": ["solana", "sol", "ripple", "xrp", "cardano", "ada", "doge", "meme", "sui", "aptos", "ton", "avalanche", "avax"],
}

TIER_RANK: Dict[str, int] = {
    "official": 3,
    "top_tier_media": 2,
    "secondary_media": 1,
}

CONFLICT_KEYWORDS: Set[str] = {
    "fake", "hoax", "debunk", "debunked", "denies", "denied", "false", "fud", "refutes", "refuted",
}


def _stem(w: str) -> str:
    w = w.lower()
    if len(w) > 4 and w.endswith("ing"):
        return w[:-3]
    if len(w) > 4 and w.endswith("ed"):
        return w[:-2]
    if len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
        return w[:-1]
    return w


def _tokenize_title(text: str) -> Set[str]:
    words = re.findall(r"[a-zA-Z0-9$]+", text.lower())
    return {_stem(w) for w in words if len(w) >= 2 and w not in STOP_WORDS}


def _detect_topic(title: str, desc: str) -> str:
    combined_lower = f"{title} {desc}".lower()
    tokens = _tokenize_title(combined_lower)
    scores: Dict[str, int] = {}
    for topic, kws in TOPIC_KEYWORDS.items():
        score = 0
        for kw in kws:
            if " " in kw:
                if kw in combined_lower:
                    score += 3
            else:
                if _stem(kw) in tokens or kw in tokens:
                    score += 1
        if score > 0:
            scores[topic] = score
    if bool(re.search(r"\bai\b", combined_lower)):
        scores["ai_crypto"] = scores.get("ai_crypto", 0) + 2
    if scores:
        return max(scores.items(), key=lambda x: x[1])[0]
    return "general_crypto"


def extract_entities(title: str, description: str = "") -> List[str]:
    """Extract tickers and named entities from title and description."""
    entities: Set[str] = set()
    combined_lower = f"{title} {description}".lower()

    # 1. Tickers & aliases
    for alias, ticker in COIN_ALIASES.items():
        pattern = r"\b" + re.escape(alias) + r"\b"
        if re.search(pattern, combined_lower):
            entities.add(ticker)
    combined = f"{title} {description}"
    for ticker in CASE_SENSITIVE_TICKERS:
        if re.search(r"(?<![A-Za-z0-9])\$?" + ticker + r"(?![A-Za-z0-9])", combined):
            entities.add(ticker)

    # 2. Capitalized phrases from title
    title_words = re.findall(r"[A-Za-z0-9.'’]+", title)
    i = 0
    while i < len(title_words):
        w = title_words[i]
        if w in ENTITY_STOPWORDS or not (w[0].isupper() or w.startswith("$")):
            i += 1
            continue
        phrase = [w]
        j = i + 1
        while j < len(title_words):
            next_w = title_words[j]
            if (next_w[0].isupper() or next_w.startswith("$")) and next_w not in ENTITY_STOPWORDS:
                phrase.append(next_w)
                j += 1
            elif next_w in ("of", "for", "and", "de", "in") and j + 1 < len(title_words) and title_words[j + 1][0].isupper():
                phrase.append(next_w)
                j += 1
            else:
                break

        full_phrase = " ".join(phrase).strip(".'’")
        if len(full_phrase) >= 2 and full_phrase not in ENTITY_STOPWORDS:
            entities.add(full_phrase)
            if len(phrase) > 1:
                for p in phrase:
                    p_clean = p.strip(".'’")
                    if len(p_clean) >= 2 and p_clean not in ENTITY_STOPWORDS:
                        entities.add(p_clean)
        i = j

    return sorted(entities)


def _jaccard(s1: Set[str], s2: Set[str]) -> float:
    if not s1 or not s2:
        return 0.0
    inter = s1.intersection(s2)
    union = s1.union(s2)
    return len(inter) / len(union)


def _cosine(v1: List[float], v2: List[float]) -> float:
    dot = sum(a * b for a, b in zip(v1, v2))
    norm1 = math.sqrt(sum(a * a for a in v1))
    norm2 = math.sqrt(sum(b * b for b in v2))
    if norm1 <= 0 or norm2 <= 0:
        return 0.0
    return dot / (norm1 * norm2)


def _parse_dt(s: str) -> datetime:
    if not s:
        return datetime(1970, 1, 1, tzinfo=UTC)
    s = s.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=UTC)
        return dt
    except Exception:
        return datetime(1970, 1, 1, tzinfo=UTC)


def cluster_articles(
    articles: List[Dict[str, Any]],
    embed_fn: Optional[Callable[[List[str]], List[List[float]]]] = None,
    now: Optional[datetime] = None,
) -> List[Dict[str, Any]]:
    """Clusters news articles into stories using lexical or embedding similarity.

    Deterministic and order-invariant: sorts input articles by (published_at, article_id) first.
    """
    if not articles:
        return []

    # 1. Normalize articles
    norm_arts: List[Dict[str, Any]] = []
    texts_to_embed: List[str] = []
    for a in articles:
        art = dict(a)
        if not art.get("article_id"):
            art["article_id"] = canonical_article_id(art.get("link", ""))
        if "is_exchange_notice" not in art:
            art["is_exchange_notice"] = (art.get("source_id") == "binance_announcements")
        norm_arts.append(art)
        if embed_fn is not None:
            text = art.get("title", "") + ". " + (art.get("description", "") or "")[:300]
            texts_to_embed.append(text)

    # 2. Optional embedding computation
    if embed_fn is not None and texts_to_embed:
        embeddings = embed_fn(texts_to_embed)
        for art, emb in zip(norm_arts, embeddings):
            art["_embedding"] = emb

    # 3. Sort articles deterministically by (published_at, article_id)
    norm_arts.sort(key=lambda x: (x.get("published_at", ""), x.get("article_id", "")))

    clusters: List[Dict[str, Any]] = []

    for art in norm_arts:
        aid = art["article_id"]
        is_notice = art.get("is_exchange_notice", False)
        title = art.get("title", "")
        desc = art.get("description", "") or ""
        pub_at = art.get("published_at", "")
        pub_dt = _parse_dt(pub_at)
        tier = art.get("tier", "top_tier_media")
        source_name = art.get("source_name", "Unknown Source")
        source_id = art.get("source_id", "")
        url = art.get("link", "")

        art_tokens = _tokenize_title(title)
        art_entities = set(extract_entities(title, desc))
        related_tokens = sorted(t for t in art_entities if t in KNOWN_TICKERS)

        source_obj = {
            "article_id": aid,
            "url": url,
            "name": source_name,
            "source_id": source_id,
            "title": title,
            "published_at": pub_at,
            "tier": tier,
        }

        # Binance exchange notices are isolated as single-article clusters
        if is_notice:
            clusters.append({
                "articles": [art],
                "article_ids": [aid],
                "sources": [source_obj],
                "publishers": {source_name},
                "entities": art_entities,
                "related_tokens": related_tokens,
                "title_token_sets": [art_tokens],
                "embeddings": [art.get("_embedding")] if "_embedding" in art else [],
                "centroid": list(art["_embedding"]) if "_embedding" in art else [],
                "best_article": art,
                "latest_dt": pub_dt,
                "published_at": pub_at,
                "is_notice": True,
            })
            continue

        best_cluster = None
        best_sim = -1.0

        if embed_fn is not None and "_embedding" in art:
            # Embedding mode
            emb = art["_embedding"]
            for c in clusters:
                if c.get("is_notice", False):
                    continue
                span = abs((pub_dt - c["latest_dt"]).total_seconds()) / 3600.0
                if span > MAX_STORY_SPAN_HOURS:
                    continue
                cos = _cosine(emb, c["centroid"])
                shared_ents = bool(art_entities.intersection(c["entities"]))
                can_join = (cos >= JOIN_COSINE and shared_ents) or (cos >= JOIN_COSINE_NO_ENTITY)
                if can_join and cos > best_sim:
                    best_sim = cos
                    best_cluster = c
        else:
            # Lexical mode
            for c in clusters:
                if c.get("is_notice", False):
                    continue
                shared_ents = bool(art_entities.intersection(c["entities"]))
                if not shared_ents:
                    continue
                max_j = max(_jaccard(art_tokens, mem_tokens) for mem_tokens in c["title_token_sets"])
                if max_j >= LEXICAL_JACCARD and max_j > best_sim:
                    best_sim = max_j
                    best_cluster = c

        if best_cluster is not None:
            # Join existing cluster
            best_cluster["articles"].append(art)
            best_cluster["article_ids"].append(aid)
            best_cluster["sources"].append(source_obj)
            best_cluster["publishers"].add(source_name)
            best_cluster["entities"].update(art_entities)
            best_cluster["title_token_sets"].append(art_tokens)

            if "_embedding" in art and best_cluster.get("centroid"):
                best_cluster["embeddings"].append(art["_embedding"])
                n = len(best_cluster["embeddings"])
                best_cluster["centroid"] = [
                    sum(v[k] for v in best_cluster["embeddings"]) / n
                    for k in range(len(best_cluster["centroid"]))
                ]

            if pub_dt > best_cluster["latest_dt"]:
                best_cluster["latest_dt"] = pub_dt
                best_cluster["published_at"] = pub_at

            cur_tier = TIER_RANK.get(art.get("tier"), 1)
            best_tier = TIER_RANK.get(best_cluster["best_article"].get("tier"), 1)
            if cur_tier > best_tier:
                best_cluster["best_article"] = art
            elif cur_tier == best_tier:
                if (art.get("published_at", ""), art["article_id"]) < (
                    best_cluster["best_article"].get("published_at", ""),
                    best_cluster["best_article"]["article_id"],
                ):
                    best_cluster["best_article"] = art
        else:
            # Create new cluster
            clusters.append({
                "articles": [art],
                "article_ids": [aid],
                "sources": [source_obj],
                "publishers": {source_name},
                "entities": art_entities,
                "related_tokens": related_tokens,
                "title_token_sets": [art_tokens],
                "embeddings": [art.get("_embedding")] if "_embedding" in art else [],
                "centroid": list(art["_embedding"]) if "_embedding" in art else [],
                "best_article": art,
                "latest_dt": pub_dt,
                "published_at": pub_at,
                "is_notice": False,
            })

    # Step 4: Embedding cluster merge pass
    if embed_fn is not None:
        changed = True
        while changed:
            changed = False
            for i in range(len(clusters)):
                if clusters[i].get("is_notice", False):
                    continue
                for j in range(i + 1, len(clusters)):
                    if clusters[j].get("is_notice", False):
                        continue
                    shared = bool(clusters[i]["entities"].intersection(clusters[j]["entities"]))
                    if shared:
                        cos = _cosine(clusters[i]["centroid"], clusters[j]["centroid"])
                        if cos >= MERGE_COSINE:
                            clusters[i]["articles"].extend(clusters[j]["articles"])
                            clusters[i]["article_ids"].extend(clusters[j]["article_ids"])
                            clusters[i]["sources"].extend(clusters[j]["sources"])
                            clusters[i]["publishers"].update(clusters[j]["publishers"])
                            clusters[i]["entities"].update(clusters[j]["entities"])
                            clusters[i]["title_token_sets"].extend(clusters[j]["title_token_sets"])
                            clusters[i]["embeddings"].extend(clusters[j]["embeddings"])
                            n = len(clusters[i]["embeddings"])
                            clusters[i]["centroid"] = [
                                sum(v[k] for v in clusters[i]["embeddings"]) / n
                                for k in range(len(clusters[i]["centroid"]))
                            ]
                            if clusters[j]["latest_dt"] > clusters[i]["latest_dt"]:
                                clusters[i]["latest_dt"] = clusters[j]["latest_dt"]
                                clusters[i]["published_at"] = clusters[j]["published_at"]

                            cur_tier = TIER_RANK.get(clusters[j]["best_article"].get("tier"), 1)
                            best_tier = TIER_RANK.get(clusters[i]["best_article"].get("tier"), 1)
                            if cur_tier > best_tier:
                                clusters[i]["best_article"] = clusters[j]["best_article"]
                            elif cur_tier == best_tier:
                                if (clusters[j]["best_article"].get("published_at", ""), clusters[j]["best_article"]["article_id"]) < (
                                    clusters[i]["best_article"].get("published_at", ""),
                                    clusters[i]["best_article"]["article_id"],
                                ):
                                    clusters[i]["best_article"] = clusters[j]["best_article"]

                            clusters.pop(j)
                            changed = True
                            break
                if changed:
                    break

    # 5. Convert clusters to story objects
    stories: List[Dict[str, Any]] = []
    for c in clusters:
        earliest_art = min(c["articles"], key=lambda x: (x.get("published_at", ""), x.get("article_id", "")))
        sid = f"st-{earliest_art['article_id']}"
        best_art = c["best_article"]
        title = best_art.get("title", "")
        desc = best_art.get("description", "") or ""
        summary = desc[:250] + ("..." if len(desc) > 250 else "")
        topic = _detect_topic(title, desc)

        pub_count = len(c["publishers"])
        has_official = any(s.get("tier") == "official" for s in c["sources"])
        titles = [s.get("title", "").lower() for s in c["sources"]]

        has_conflict = (
            len(titles) >= 2
            and any(any(cw in t for cw in CONFLICT_KEYWORDS) for t in titles)
            and any(not any(cw in t for cw in CONFLICT_KEYWORDS) for t in titles)
        )

        if has_conflict:
            status = "conflict"
            badge_text = "Mâu thuẫn thông tin (Cần đối chiếu thêm)"
            badge_color = "rose"
            confidence = 45
        elif pub_count >= 2:
            status = "verified"
            badge_text = f"Đã đối chiếu ({pub_count} nguồn độc lập)"
            badge_color = "emerald"
            confidence = min(98, 70 + pub_count * 10)
        elif has_official:
            status = "single_source"
            badge_text = "Nguồn chính thức (1 nguồn)"
            badge_color = "amber"
            confidence = 80
        elif any(s.get("tier") == "top_tier_media" for s in c["sources"]):
            status = "single_source"
            badge_text = "Nguồn đơn - Cần theo dõi thêm"
            badge_color = "slate"
            confidence = 60
        else:
            status = "unverified"
            badge_text = "Chưa kiểm chứng"
            badge_color = "slate"
            confidence = 40

        related_tokens = sorted(t for t in c["entities"] if t in KNOWN_TICKERS)

        story = {
            "id": sid,
            "title": title,
            "summary": summary,
            "topic": topic,
            "sources": c["sources"],
            "verified_source_count": pub_count,
            "verification_status": status,
            "badge_text": badge_text,
            "badge_color": badge_color,
            "confidence_score": confidence,
            "published_at": c["published_at"],
            "article_ids": sorted(c["article_ids"]),
            "entities": sorted(list(c["entities"])),
            "related_tokens": related_tokens,
            "publisher_count": pub_count,
        }
        stories.append(story)

    return stories
