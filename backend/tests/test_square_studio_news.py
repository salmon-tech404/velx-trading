import unittest
from unittest.mock import patch
from src.services.news_intelligence.feed_collector import DEFAULT_FEEDS
from src.services.news_intelligence.fact_verifier import fact_verifier, _detect_topic
from src.services.news_intelligence.news_synthesizer import news_synthesizer
from src.api.square_routes import router, GenerateNewsRequest


class TestSquareStudioNews(unittest.TestCase):
    def test_reputable_feed_registry(self):
        """Ensure all curated feeds are reputable top-tier crypto publications or official channels."""
        self.assertGreaterEqual(len(DEFAULT_FEEDS), 5)
        feed_ids = {f["id"] for f in DEFAULT_FEEDS}
        self.assertIn("binance_announcements", feed_ids)
        self.assertIn("coindesk", feed_ids)
        self.assertIn("cointelegraph", feed_ids)
        self.assertIn("decrypt", feed_ids)
        self.assertIn("theblock", feed_ids)

        for f in DEFAULT_FEEDS:
            self.assertIn(f["tier"], ["official", "top_tier_media", "secondary_media", "onchain_data"])
            self.assertTrue(f["url"].startswith("http"))

    def test_topic_detection(self):
        """Verify automatic crypto taxonomy tagging."""
        self.assertEqual(_detect_topic("Bitcoin spot ETF net inflows hit $1B", "Institutional BTC adoption grows"), "macro_btc")
        self.assertEqual(_detect_topic("Ethereum Arbitrum and Optimism L2 gas fees", "Vitalik comments on scaling"), "eth_l2")
        self.assertEqual(_detect_topic("Aave and Uniswap liquidity yields jump", "DeFi lending protocols report metrics"), "defi_rwa")
        self.assertEqual(_detect_topic("SEC lawsuit filed in federal court", "Commission alleges unregistered securities"), "regulation")
        self.assertEqual(_detect_topic("DeFi protocol drained in flash loan exploit", "Hacker steals funds from smart contract"), "security")

    def test_multi_source_fact_verification_clustering(self):
        """Cross-checks that multi-source corroboration yields verified badge and single source yields warning."""
        mock_articles = [
            {
                "source_name": "CoinDesk",
                "title": "Bitcoin reaches new high above 75000 amid institutional inflows",
                "description": "BTC price broke records today as institutional ETFs saw heavy daily inflows.",
                "link": "https://coindesk.com/article-1",
                "published_at": "2026-09-16T08:00:00Z",
                "tier": "top_tier_media",
            },
            {
                "source_name": "The Block",
                "title": "Bitcoin reaches new high above 75000 as spot ETF inflows surge",
                "description": "Institutional demand drove BTC past 75000 with record spot ETF volume recorded.",
                "link": "https://theblock.co/article-2",
                "published_at": "2026-09-16T08:30:00Z",
                "tier": "top_tier_media",
            },
            {
                "source_name": "Cointelegraph",
                "title": "Solana network transaction fees drop following upgrade",
                "description": "SOL developers deployed an optimization that decreased gas costs.",
                "link": "https://cointelegraph.com/article-3",
                "published_at": "2026-09-16T07:15:00Z",
                "tier": "top_tier_media",
            },
        ]

        clusters = fact_verifier.cluster_and_verify(mock_articles)
        self.assertEqual(len(clusters), 2)

        btc_cluster = [c for c in clusters if "75000" in c["title"]][0]
        self.assertEqual(btc_cluster["verified_source_count"], 2)
        self.assertEqual(btc_cluster["verification_status"], "verified")
        self.assertIn("Đã đối chiếu (2 nguồn độc lập)", btc_cluster["badge_text"])
        self.assertEqual(btc_cluster["badge_color"], "emerald")

        sol_cluster = [c for c in clusters if "Solana" in c["title"]][0]
        self.assertEqual(sol_cluster["verified_source_count"], 1)
        self.assertEqual(sol_cluster["verification_status"], "single_source")

    def test_news_synthesizer_guardrails(self):
        """Verify strict anti-hallucination prompt generation."""
        sp_vi = news_synthesizer.build_system_prompt(language="vi", target_length="standard", tone="analytical")
        self.assertIn("Trưởng ban Biên tập", sp_vi)
        self.assertIn("ANTI-HALLUCINATION", sp_vi)
        self.assertIn("TUYỆT ĐỐI KHÔNG tự bịa đặt", sp_vi)

        sp_en = news_synthesizer.build_system_prompt(language="en", target_length="deep_dive", tone="institutional")
        self.assertIn("Binance Square", sp_en)
        self.assertIn("ANTI-HALLUCINATION", sp_en)
        self.assertIn("NEVER fabricate", sp_en)

    def test_square_routes_news_endpoints_registration(self):
        """Ensure all 3 News intelligence routes are registered with FastAPI router."""
        route_paths = [r.path for r in router.routes]
        self.assertIn("/api/square/news/topics", route_paths)
        self.assertIn("/api/square/news/generate", route_paths)
        self.assertIn("/api/square/news/verify-sources", route_paths)

    def test_generate_news_request_validation(self):
        """Verify Pydantic model for news synthesis request."""
        valid_payload = {
            "story_title": "Bitcoin ETF Inflow Analysis",
            "story_summary": "Weekly net inflows hit $1.2 billion",
            "sources": [{"name": "CoinDesk", "url": "https://coindesk.com"}],
            "language": "vi",
            "target_length": "standard",
            "tone": "analytical",
        }
        model = GenerateNewsRequest.model_validate(valid_payload)
        self.assertEqual(model.story_title, "Bitcoin ETF Inflow Analysis")
        self.assertEqual(model.language, "vi")
        self.assertEqual(model.provider, "deepseek")

    def test_article_crawler_extraction(self):
        """Verify HTML parser extracts readable content while discarding scripts, styles, and navigation."""
        from src.services.news_intelligence.article_crawler import article_crawler

        sample_html = """
        <html>
        <head><title>Test Title</title><style>.hidden { display: none; }</style></head>
        <body>
            <header><nav><a href="/">Home</a><a href="/news">News</a></nav></header>
            <main>
                <h1>Federal Reserve Announces Digital Asset Policy Review</h1>
                <p>The Federal Reserve today announced a comprehensive study on wholesale digital asset liquidity.</p>
                <script>window.analytics.push({event: "pageview"});</script>
                <p>Chairman Jerome Powell stated that tokenized deposits represent an evolving aspect of commercial banking.</p>
                <aside><p>Sponsored Ad: Trade with zero fees!</p></aside>
            </main>
            <footer><p>© 2026 Crypto News Media Inc.</p></footer>
        </body>
        </html>
        """
        extracted = article_crawler.extract_text_from_html(sample_html)
        self.assertIn("Federal Reserve Announces Digital Asset Policy Review", extracted)
        self.assertIn("wholesale digital asset liquidity", extracted)
        self.assertIn("Chairman Jerome Powell stated", extracted)
        self.assertNotIn("analytics.push", extracted)
        self.assertNotIn("display: none", extracted)

    def test_cluster_timestamp_update_and_conflict_status(self):
        """Verify cluster timestamp updates to the latest article arrival and conflict status is assigned."""
        mock_articles = [
            {
                "source_name": "CoinDesk",
                "title": "SEC Approves In-Kind Creation for Spot Solana ETF Applications",
                "description": "The Securities and Exchange Commission approved rule changes permitting in-kind creations.",
                "link": "https://coindesk.com/sol-approval",
                "published_at": "2026-09-16T08:00:00Z",
                "tier": "top_tier_media",
            },
            {
                "source_name": "The Block",
                "title": "SEC Denies Reports of Solana ETF Approval, Citing Premature Filings",
                "description": "Officials clarified that no formal approval order has been issued for Solana ETFs.",
                "link": "https://theblock.co/sol-denial",
                "published_at": "2026-09-16T09:15:00Z",
                "tier": "top_tier_media",
            },
        ]

        clusters = fact_verifier.cluster_and_verify(mock_articles)
        self.assertEqual(len(clusters), 1)
        cluster = clusters[0]
        # Verify timestamp updated to the later one (09:15 > 08:00)
        self.assertEqual(cluster["published_at"], "2026-09-16T09:15:00Z")
        # Verify conflict status detected due to "Approves" vs "Denies"
        self.assertEqual(cluster["verification_status"], "conflict")
        self.assertIn("Mâu thuẫn thông tin", cluster["badge_text"])
        self.assertEqual(cluster["badge_color"], "rose")

    def test_news_synthesizer_with_article_context(self):
        """Verify prompt builder injects full-text extracted article context to eliminate 250-char bottleneck."""
        contexts = [
            {
                "name": "CoinDesk",
                "title": "Bitcoin ETF Inflows Top $1.5B",
                "url": "https://coindesk.com/article",
                "content": "Institutional investors poured $1.52 billion into spot Bitcoin exchange-traded funds this week.",
            }
        ]
        prompt = news_synthesizer.build_user_prompt(
            story_title="Bitcoin ETF Surging",
            story_summary="Brief 250-char summary...",
            sources=[{"name": "CoinDesk", "title": "Bitcoin ETF Inflows Top $1.5B", "url": "https://coindesk.com/article"}],
            verification_status="verified",
            language="vi",
            article_contexts=contexts,
        )
        self.assertIn("Nội dung chi tiết trích xuất trực tiếp từ các bài báo gốc", prompt)
        self.assertIn("Institutional investors poured $1.52 billion", prompt)

    def test_news_synthesizer_custom_prompts(self):
        """Verify custom_system_prompt and custom_user_prompt interpolation in news synthesis."""
        with patch("src.services.square_publisher.square_publisher_service.generate_ai_post") as mock_gen:
            mock_gen.return_value = {
                "success": True,
                "content": "# Custom Analysis\n\nCustom prompt generated content successfully.",
            }

            res = news_synthesizer.generate_news_article(
                story_title="Solana Breakout 2026",
                story_summary="SOL breaks $300 level",
                sources=[{"name": "CoinTelegraph", "title": "SOL Surges", "url": "https://cointelegraph.com/sol"}],
                verification_status="verified",
                provider="deepseek",
                custom_system_prompt="CUSTOM SYSTEM PROMPT: You are a macro crypto author.",
                custom_user_prompt="CUSTOM USER PROMPT: Analyze {STORY_TITLE} based on {VERIFIED_SOURCES}.",
            )

            self.assertTrue(res.get("success"))
            self.assertIn("Custom prompt generated content", res.get("content"))
            # Check arguments passed to generate_ai_post
            mock_gen.assert_called_once()
            called_kwargs = mock_gen.call_args[1]
            self.assertEqual(called_kwargs["system_prompt"], "CUSTOM SYSTEM PROMPT: You are a macro crypto author.")
            self.assertIn("Solana Breakout 2026", called_kwargs["prompt"])
            self.assertIn("CoinTelegraph", called_kwargs["prompt"])

    def test_category_interleaving_and_entity_deduplication(self):
        """Verify that cluster_and_verify interleaves across distinct categories and prevents entity repetition."""
        raw_articles = [
            {"title": "Clarity Act passes Senate vote 1", "description": "Regulation clarity act details", "link": "http://1", "source_name": "CoinDesk", "published_at": "2026-09-16T10:00:00Z", "tier": "top_tier_media"},
            {"title": "Bitcoin holds $76k amid Clarity Act debate", "description": "Fed rate and clarity act macro", "link": "http://2", "source_name": "The Block", "published_at": "2026-09-16T09:00:00Z", "tier": "top_tier_media"},
            {"title": "OpenAI Brockman reveals new AI Agent breakthrough", "description": "AI agent autonomous model", "link": "http://3", "source_name": "Decrypt", "published_at": "2026-09-16T08:00:00Z", "tier": "top_tier_media"},
            {"title": "Hyperliquid perpetuals funding rate surge", "description": "Trading perpetual funding rate long squeeze", "link": "http://4", "source_name": "CoinDesk", "published_at": "2026-09-16T07:00:00Z", "tier": "top_tier_media"},
        ]
        clusters = fact_verifier.cluster_and_verify(raw_articles)
        self.assertGreater(len(clusters), 1)
        # Topics must alternate across categories
        topics = [c["topic"] for c in clusters]
        for i in range(len(topics) - 1):
            self.assertNotEqual(topics[i], topics[i + 1], "Consecutive clusters should not share identical topic category")

    def test_dynamic_length_and_token_allocation(self):
        """Verify that News synthesis uses dynamic max_tokens (8192 for long articles) and formats custom length."""
        with patch("src.services.square_publisher.square_publisher_service.generate_ai_post") as mock_gen:
            mock_gen.return_value = {"success": True, "content": "Article content"}

            # Test 5000 words
            res = news_synthesizer.generate_news_article(
                story_title="Major Protocol Upgrade",
                story_summary="Network upgrade complete",
                sources=[{"name": "CoinDesk", "title": "Upgrade Complete", "url": "https://coindesk.com"}],
                target_length="5000",
                language="vi",
            )
            self.assertTrue(res.get("success"))
            called_kwargs = mock_gen.call_args[1]
            self.assertEqual(called_kwargs["max_tokens"], 8192)
            self.assertIn("5000 từ", called_kwargs["prompt"])

            # Test concise length
            news_synthesizer.generate_news_article(
                story_title="Brief Flash News",
                story_summary="Quick update",
                sources=[{"name": "Decrypt", "title": "Flash", "url": "https://decrypt.co"}],
                target_length="concise",
                language="en",
            )
            called_kwargs_concise = mock_gen.call_args[1]
            self.assertEqual(called_kwargs_concise["max_tokens"], 2048)

    def test_playbook_cold_open_and_disclaimer_presence(self):
        """Verify that category playbooks, cold open instructions, and disclaimer are present in prompts."""
        # Vietnamese with Security Playbook
        sp_vi = news_synthesizer.build_system_prompt(
            language="vi",
            target_length="in_depth_2500",
            category="security",
            persona="crypto_native",
        )
        self.assertIn("COLD OPEN", sp_vi)
        self.assertIn("Góc nhìn giao dịch (Trading Angle)", sp_vi)
        self.assertIn("PLAYBOOK CHUYÊN MỤC BẢO MẬT & HACK", sp_vi)
        self.assertIn("Tuyên bố miễn trừ", sp_vi)
        self.assertIn("DYOR", sp_vi)

        # English with Derivatives Playbook
        sp_en = news_synthesizer.build_system_prompt(
            language="en",
            target_length="in_depth_2500",
            category="derivatives",
            persona="crypto_native",
        )
        self.assertIn("COLD OPEN", sp_en)
        self.assertIn("Trading Angle", sp_en)
        self.assertIn("DERIVATIVES & TRADING INTEL PLAYBOOK", sp_en)
        self.assertIn("Disclaimer", sp_en)
        self.assertIn("DYOR", sp_en)
        self.assertIn("MANDATORY HASHTAGS AT THE END (STRICTLY ZERO $TOKEN SYMBOLS)", sp_en)
        self.assertIn("HASHTAGS BẮT BUỘC Ở CUỐI BÀI (TUYỆT ĐỐI KHÔNG CÓ SYMBOL / CASHTAG)", sp_vi)

    def test_news_cashtags_and_hashtags_guarantee(self):
        """Verify that symbols ($TOKEN) are strictly excluded and only hashtags are generated."""
        from src.services.news_intelligence.news_synthesizer import (
            extract_relevant_tokens,
            ensure_news_cashtags_and_hashtags,
        )

        # 1. Test token extraction: specific token
        tokens_sol = extract_relevant_tokens(
            title="Solana ecosystem DEX volume jumps 30%",
            summary="SOL transactions hit record highs",
        )
        self.assertEqual(tokens_sol, ["SOL"])

        # 2. Test token extraction: multiple tokens
        tokens_multi = extract_relevant_tokens(
            title="Ethereum and Arbitrum announce interoperability upgrade",
            summary="ETH gas drops as ARB rollups scale",
        )
        self.assertIn("ETH", tokens_multi)
        self.assertIn("ARB", tokens_multi)

        # 3. Test token extraction: macro news with zero token mentioned -> strictly defaults to BTC
        tokens_macro = extract_relevant_tokens(
            title="Federal Reserve signals pause in interest rate hikes",
            summary="Chairman Powell delivers testimony before Senate banking committee",
        )
        self.assertEqual(tokens_macro, ["BTC"])

        # 4. Test ensure_news_cashtags_and_hashtags: plain article without any tags
        raw_article = (
            "# Federal Reserve Rate Decision\n\n"
            "The Federal Reserve concluded its FOMC meeting today with a widely anticipated decision...\n\n"
            "💡 Tuyên bố miễn trừ: Bài viết tổng hợp dữ liệu cho mục đích DYOR."
        )
        processed = ensure_news_cashtags_and_hashtags(
            content=raw_article,
            story_title="Federal Reserve signals rate pause",
            story_summary="Macro interest rates stabilize",
            category="macro_btc",
        )
        # MUST NOT contain $ symbol
        self.assertNotIn("$", processed)
        self.assertIn("#CryptoNews", processed)
        self.assertIn("#BinanceSquare", processed)
        self.assertIn("#Bitcoin", processed)

        # 5. Test with specific token (Solana) and verify $SOL is stripped
        raw_sol_article = (
            "# Solana Breakout\n\n"
            "Network activity for $SOL surges past resistance levels...\n\n"
            "💡 Disclaimer: DYOR."
        )
        processed_sol = ensure_news_cashtags_and_hashtags(
            content=raw_sol_article,
            story_title="Solana DEX volume overtakes competitors",
            story_summary="SOL rallies on network usage",
            category="altcoins",
        )
        self.assertNotIn("$", processed_sol)
        self.assertIn("SOL", processed_sol)
        self.assertIn("#Solana", processed_sol)
        self.assertIn("#CryptoNews", processed_sol)

        # 6. Test that any article with $ETH tag has $ removed to prevent [20028]
        already_tagged_with_symbol = (
            "# Analysis\n\nBody text with $ETH...\n\n"
            "💡 Disclaimer: DYOR.\n\n"
            "$ETH #CryptoNews #BinanceSquare #Ethereum"
        )
        cleaned = ensure_news_cashtags_and_hashtags(
            content=already_tagged_with_symbol,
            story_title="Ethereum upgrade complete",
        )
        self.assertNotIn("$", cleaned)
        self.assertIn("#CryptoNews", cleaned)
        self.assertIn("#BinanceSquare", cleaned)
        self.assertIn("#Ethereum", cleaned)

    def test_sanitize_article_markdown_tables_to_bullets(self):
        """Verify that markdown tables are automatically converted to clean bullet points."""
        from src.services.news_intelligence.news_synthesizer import sanitize_article_markdown

        raw = (
            "## On-Chain Data Comparison\n\n"
            "| Nguồn | Số tiền ước tính | Số ví | Số blockchain |\n"
            "|---|---|---|---|\n"
            "| **Bitquery** | 93,2 triệu USD | 315 | 6 |\n"
            "| **YFarmX** | 94,5 triệu USD | 521 | 7 |\n"
            "| **Specter** | >86 triệu USD | — | Ethereum, Tron |\n\n"
            "Next paragraph."
        )
        cleaned = sanitize_article_markdown(raw)

        # MUST NOT contain table pipe delimiter syntax
        self.assertNotIn("|---|", cleaned)
        self.assertNotIn("|---", cleaned)
        # MUST contain bullet points
        self.assertIn("• **Bitquery**:", cleaned)
        self.assertIn("93,2 triệu USD", cleaned)
        self.assertIn("• **YFarmX**:", cleaned)
        self.assertIn("521", cleaned)
        self.assertIn("• **Specter**:", cleaned)

    def test_sanitize_article_markdown_headings_and_asterisks(self):
        """Verify deep headings (###, ####) are reduced to ## and *** is sanitized to **."""
        from src.services.news_intelligence.news_synthesizer import sanitize_article_markdown

        raw = (
            "#### BÓC TÁCH DỮ KIỆN & TIMELINE\n\n"
            "Ledger ra thông báo khẳng định ***\"tất cả các trường hợp đã xác nhận\"***.\n\n"
            "##### TIỂU MỤC CHI TIẾT\n\n"
            "Thông tin bổ sung."
        )
        cleaned = sanitize_article_markdown(raw)

        # Deep headings MUST be reduced to ##
        self.assertNotIn("####", cleaned)
        self.assertNotIn("#####", cleaned)
        self.assertIn("## BÓC TÁCH DỮ KIỆN & TIMELINE", cleaned)
        self.assertIn("## TIỂU MỤC CHI TIẾT", cleaned)
        # Triple asterisks MUST be converted to double
        self.assertNotIn("***", cleaned)
        self.assertIn('**"tất cả các trường hợp đã xác nhận"**', cleaned)

    def test_sanitize_article_markdown_disclaimer_quote(self):
        """Verify disclaimers are wrapped in blockquotes (>)."""
        from src.services.news_intelligence.news_synthesizer import sanitize_article_markdown

        raw = (
            "## Phân tích kết luận\n\n"
            "Thị trường đang trong giai đoạn nhạy cảm.\n\n"
            "💡 Tuyên bố miễn trừ: Bài viết tổng hợp dữ liệu cho mục đích DYOR.\n\n"
            "#TradingCommunity #BinanceSquareTalks"
        )
        cleaned = sanitize_article_markdown(raw)

        self.assertIn("> 💡 Tuyên bố miễn trừ:", cleaned)

    def test_official_binance_topics_in_hashtags(self):
        """Verify official Binance Square topics (#TradingCommunity, #BinanceSquareTalks) are included."""
        from src.services.news_intelligence.news_synthesizer import ensure_news_cashtags_and_hashtags

        processed = ensure_news_cashtags_and_hashtags(
            content="Normal article body text.",
            story_title="Bitcoin ETF inflows set new records",
            category="macro_btc",
        )
        self.assertIn("#TradingCommunity", processed)
        self.assertIn("#BinanceSquareTalks", processed)
        self.assertIn("#Bitcoin", processed)


if __name__ == "__main__":
    unittest.main()

