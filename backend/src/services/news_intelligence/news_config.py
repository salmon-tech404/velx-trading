"""Configuration parameters and thresholds for Square News intelligence pipeline."""

from __future__ import annotations

# Clustering span limit in hours
MAX_STORY_SPAN_HOURS: int = 48

# Embedding clustering thresholds
JOIN_COSINE: float = 0.80
JOIN_COSINE_NO_ENTITY: float = 0.88
MERGE_COSINE: float = 0.86

# Lexical mode fallback threshold
LEXICAL_JACCARD: float = 0.20

# Written registry thresholds
WRITTEN_SIMILARITY: float = 0.85
DUPLICATE_CONTENT_SIMILARITY: float = 0.90
WRITTEN_REGISTRY_LIMIT: int = 1000

# Embedding cache settings
EMBEDDING_CACHE_LIMIT: int = 3000

# Hotness scoring constants
HOT_DECAY_HOURS: float = 12.0
TIER_WEIGHT = {
    "official": 1.2,
    "top_tier_media": 1.0,
    "secondary_media": 0.7,
}
