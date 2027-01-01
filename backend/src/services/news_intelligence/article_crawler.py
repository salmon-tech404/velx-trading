"""Full-Text Article Content Crawler for News Synthesis.

Extracts readable editorial text from source news articles (CoinDesk, Cointelegraph,
The Block, Decrypt, Binance Announcements, DefiLlama) using trafilatura with a standard-library
HTML parser fallback, stripping navigation, scripts, ads, and footers.

Provides ground-truth contextual depth (up to 6,000 chars per source) to LLM prompts,
eliminating the 250-char RSS snippet bottleneck and preventing hallucinations.
"""

from __future__ import annotations

import asyncio
import logging
import time
from html.parser import HTMLParser
from typing import Any, Dict, List, Optional

import httpx

logger = logging.getLogger(__name__)

# In-memory crawl cache with TTL 15 minutes to avoid redundant network requests
_CRAWL_CACHE: Dict[str, Dict[str, Any]] = {}
_CRAWL_CACHE_TTL = 900.0


class _ArticleHTMLTextExtractor(HTMLParser):
    """HTML Parser that selectively extracts article body text."""

    def __init__(self) -> None:
        super().__init__()
        self.ignore_depth = 0
        self.ignore_tags = {
            "script",
            "style",
            "noscript",
            "nav",
            "header",
            "footer",
            "svg",
            "iframe",
            "button",
            "form",
            "aside",
            "menu",
        }
        self.text_parts: List[str] = []

    def handle_starttag(self, tag: str, attrs: Any) -> None:
        tag_lower = tag.lower()
        if tag_lower in self.ignore_tags:
            self.ignore_depth += 1
        elif self.ignore_depth == 0 and tag_lower in {"p", "br", "h1", "h2", "h3", "h4", "li", "blockquote", "tr"}:
            self.text_parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        tag_lower = tag.lower()
        if tag_lower in self.ignore_tags:
            self.ignore_depth = max(0, self.ignore_depth - 1)
        elif self.ignore_depth == 0 and tag_lower in {"p", "h1", "h2", "h3", "h4", "li", "blockquote"}:
            self.text_parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self.ignore_depth == 0 and data.strip():
            self.text_parts.append(data.strip() + " ")


class ArticleCrawler:
    """Async crawler for extracting clean text from news URLs."""

    @classmethod
    def extract_text_from_html(cls, html_content: str, max_chars: int = 6000) -> str:
        """Parse HTML string using trafilatura first, falling back to stdlib HTMLParser."""
        if not html_content:
            return ""

        # 1. Try trafilatura first (D-11 / T05.1)
        try:
            import trafilatura

            extracted = trafilatura.extract(
                html_content,
                include_comments=False,
                include_tables=False,
            )
            if extracted and extracted.strip():
                text = extracted.strip()
                if len(text) > max_chars:
                    return text[:max_chars] + "..."
                return text
        except Exception as exc:
            logger.debug("Trafilatura extraction failed, falling back: %s", exc)

        # 2. Fallback to standard library HTML parser
        try:
            parser = _ArticleHTMLTextExtractor()
            parser.feed(html_content)
            raw = "".join(parser.text_parts)
            lines = [line.strip() for line in raw.split("\n") if len(line.strip()) > 15]
            full_text = "\n".join(lines)
            if len(full_text) > max_chars:
                return full_text[:max_chars] + "..."
            return full_text
        except Exception as exc:
            logger.debug("Failed extracting text from HTML fallback: %s", exc)
            return ""

    @classmethod
    async def fetch_article_text(
        cls,
        url: str,
        timeout: float = 6.0,
        max_chars: int = 6000,
        client: Optional[httpx.AsyncClient] = None,
    ) -> str:
        """Fetch article HTML and extract clean readable text with caching."""
        if not url or not url.startswith("http"):
            return ""

        now = time.time()
        cached = _CRAWL_CACHE.get(url)
        if cached and (now - cached["timestamp"] < _CRAWL_CACHE_TTL):
            return cached["text"]

        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9,vi;q=0.8",
        }

        should_close = False
        if client is None:
            client = httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=timeout)
            should_close = True

        try:
            resp = await client.get(url)
            if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                extracted = cls.extract_text_from_html(resp.text, max_chars=max_chars)
                _CRAWL_CACHE[url] = {"timestamp": now, "text": extracted}
                return extracted
            return ""
        except Exception as exc:
            logger.debug("Article crawl failed for %s: %s", url, exc)
            return ""
        finally:
            if should_close:
                await client.aclose()

    @classmethod
    async def crawl_sources_content(
        cls,
        sources: List[Dict[str, Any]],
        max_sources: int = 4,
        max_chars_per_source: int = 6000,
    ) -> List[Dict[str, Any]]:
        """Concurrently fetch and extract clean content from top source URLs (distinct publishers)."""
        if not sources:
            return []

        # T05.2: select up to max_sources distinct publishers
        selected_sources: List[Dict[str, Any]] = []
        seen_publishers = set()
        for s in sources:
            pub = s.get("name") or s.get("source_id") or "Unknown"
            if pub not in seen_publishers:
                seen_publishers.add(pub)
                selected_sources.append(s)
            if len(selected_sources) >= max_sources:
                break

        # Fallback if no distinct publishers
        if not selected_sources:
            selected_sources = sources[:max_sources]

        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        }

        results: List[Dict[str, Any]] = []
        async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=6.0) as client:
            tasks = [
                cls.fetch_article_text(
                    url=s.get("url", ""),
                    timeout=6.0,
                    max_chars=max_chars_per_source,
                    client=client,
                )
                for s in selected_sources
            ]
            extracted_texts = await asyncio.gather(*tasks, return_exceptions=True)

            for s, text_or_err in zip(selected_sources, extracted_texts):
                content = text_or_err if isinstance(text_or_err, str) else ""
                results.append({
                    "name": s.get("name", "Media"),
                    "title": s.get("title", ""),
                    "url": s.get("url", ""),
                    "content": content,
                })

        return results


article_crawler = ArticleCrawler()
