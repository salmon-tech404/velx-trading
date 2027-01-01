import { describe, it, expect, beforeEach, vi } from "vitest";
import { marked } from "marked";
import { useSquareStudioStore } from "../store/squareStudioStore";
import type { NewsStoryTopic } from "../types/squareStudio.types";

describe("Square Studio Dual Mode (Trading vs News)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    // Reset store to known baseline
    const store = useSquareStudioStore.getState();
    store.setStudioMode("trading");
    store.setPostContent("");
    store.setNewsDraft("");

    globalThis.fetch = vi.fn().mockImplementation(async (input: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/api/square/news/topics")) {
        return {
          ok: true,
          json: async () => ({ status: "ok", count: 2, topics: [] }),
        } as any;
      }
      return { ok: true, json: async () => ({}) } as any;
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("initializes with zero mock data and preserves draft separation", () => {
    const store = useSquareStudioStore.getState();
    expect(store.studioMode).toBe("trading");
    expect(store.tokens).toEqual([]);
    expect(store.newsTopics).toEqual([]);
    expect(store.postContent).toBe("");
    expect(store.newsDraft).toBe("");

    // Simulate user editing trading signal post
    store.setPostContent("$BTC Setup Long 🟢\nEntry: 70,000 ~ 70,150\nTP: 70,700 – 71,400");
    expect(useSquareStudioStore.getState().postContent).toContain("$BTC Setup Long");

    // Switch to News Mode
    store.setStudioMode("news");
    expect(useSquareStudioStore.getState().studioMode).toBe("news");

    // Trading draft must be strictly preserved
    expect(useSquareStudioStore.getState().postContent).toContain("$BTC Setup Long");
    expect(useSquareStudioStore.getState().newsDraft).toBe("");

    // User drafts news analysis in News mode
    const newsContent = "# Bitcoin ETF Inflows Hit Record High\n\nInstitutional capital continues pouring in...";
    store.setNewsDraft(newsContent);
    expect(useSquareStudioStore.getState().newsDraft).toBe(newsContent);

    // Switch back to Trading Mode
    store.setStudioMode("trading");
    expect(useSquareStudioStore.getState().studioMode).toBe("trading");

    // Both drafts must remain 100% intact and non-interfering
    expect(useSquareStudioStore.getState().postContent).toContain("$BTC Setup Long");
    expect(useSquareStudioStore.getState().newsDraft).toBe(newsContent);
  });

  it("defaults to 2500 words, institutional tone, english, and deepseek provider", () => {
    const store = useSquareStudioStore.getState();
    expect(store.newsConfig.targetLength).toBe("in_depth_2500");
    expect(store.newsConfig.tone).toBe("institutional");
    expect(store.newsConfig.language).toBe("en");
    expect(store.selectedLlmProvider).toBe("deepseek");
  });

  it("manages news configuration (topic, timeRange, length, tone, language)", () => {
    const store = useSquareStudioStore.getState();
    expect(store.newsConfig.selectedTopicCategory).toBe("all");
    expect(store.newsConfig.timeRangeHours).toBe(24);

    store.setNewsConfig({
      selectedTopicCategory: "macro_btc",
      timeRangeHours: 12,
      targetLength: "in_depth_2500",
      tone: "institutional",
      language: "en",
    });

    const updated = useSquareStudioStore.getState().newsConfig;
    expect(updated.selectedTopicCategory).toBe("macro_btc");
    expect(updated.timeRangeHours).toBe(12);
    expect(updated.targetLength).toBe("in_depth_2500");
    expect(updated.tone).toBe("institutional");
    expect(updated.language).toBe("en");
  });

  it("populates real news stories from backend and supports topic selection", async () => {
    const mockTopics: NewsStoryTopic[] = [
      {
        id: "story-crypto-1",
        title: "Bitcoin ETF Surpasses $1B Volume",
        summary: "Massive institutional inflow reported across major spot funds.",
        category: "macro_btc",
        published_at: new Date().toISOString(),
        sources: [
          { name: "CoinDesk", title: "Bitcoin Surge", url: "https://coindesk.com/btc" },
          { name: "The Block", title: "Record Inflows", url: "https://theblock.co/btc" },
        ],
        verified_source_count: 2,
        verification_status: "verified",
        badge_text: "Đã đối chiếu (2 nguồn)",
        badge_color: "emerald",
      },
    ];

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: "ok", count: 1, topics: mockTopics }),
    } as any);

    const store = useSquareStudioStore.getState();
    await store.fetchNewsTopics(true);

    const state = useSquareStudioStore.getState();
    expect(state.newsTopics.length).toBe(1);
    expect(state.selectedNewsTopicId).toBe("story-crypto-1");

    const firstStory = state.newsTopics[0];
    expect(firstStory.title).toBe("Bitcoin ETF Surpasses $1B Volume");
    expect(firstStory.verification_status).toBe("verified");
    expect(firstStory.verified_source_count).toBe(2);
  });

  it("gracefully handles API offline error without fabricating fake mock news", async () => {
    const originalFetch = globalThis.fetch;
    // Simulate failed network/LLM call
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network timeout"));

    const mockStory: NewsStoryTopic = {
      id: "story-test-1",
      title: "Market Analysis",
      summary: "Sample summary",
      category: "macro_btc",
      published_at: new Date().toISOString(),
      sources: [{ name: "CoinDesk", title: "Sample", url: "https://coindesk.com" }],
      verified_source_count: 1,
      verification_status: "single_source",
      badge_text: "Nguồn đơn",
      badge_color: "amber",
    };

    useSquareStudioStore.setState({
      newsTopics: [mockStory],
      selectedNewsTopicId: "story-test-1",
      newsDraft: "",
      studioMode: "news",
    });

    try {
      const store = useSquareStudioStore.getState();
      const success = await store.generateNewsArticleAI();
      expect(success).toBe(false);

      // Strict requirement: zero mock news injection on error
      const generated = useSquareStudioStore.getState().newsDraft;
      expect(generated).toBe("");
      expect(useSquareStudioStore.getState().isGeneratingNews).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("successfully updates news draft when API returns synthesized article", async () => {
    const originalFetch = globalThis.fetch;
    const mockArticle = "# Tiêu đề phân tích chuyên sâu\n\nNội dung phân tích thực tế từ 2 nguồn...";

    const mockStory: NewsStoryTopic = {
      id: "story-test-2",
      title: "Real Story",
      summary: "Real summary",
      category: "macro_btc",
      published_at: new Date().toISOString(),
      sources: [{ name: "CoinDesk", title: "Real", url: "https://coindesk.com" }],
      verified_source_count: 2,
      verification_status: "verified",
      badge_text: "Đã đối chiếu (2 nguồn)",
      badge_color: "emerald",
    };

    useSquareStudioStore.setState({
      newsTopics: [mockStory],
      selectedNewsTopicId: "story-test-2",
      studioMode: "news",
    });

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        content: mockArticle,
        model: "gemini-2.0-flash",
        word_count: 350,
      }),
    } as any);

    try {
      const store = useSquareStudioStore.getState();
      const success = await store.generateNewsArticleAI();
      expect(success).toBe(true);
      expect(useSquareStudioStore.getState().newsDraft).toBe(mockArticle);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("verifies news sources on demand and reports live status", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "ok",
        sources: [
          { name: "CoinDesk", is_live: true, http_status: 200 },
          { name: "The Block", is_live: true, http_status: 200 },
        ],
        verified_count: 2,
      }),
    } as any);

    const mockStory: NewsStoryTopic = {
      id: "story-test-verify",
      title: "Story for verification",
      summary: "Summary",
      category: "macro_btc",
      published_at: new Date().toISOString(),
      sources: [
        { name: "CoinDesk", title: "CoinDesk Link", url: "https://coindesk.com" },
        { name: "The Block", title: "The Block Link", url: "https://theblock.co" },
      ],
      verified_source_count: 2,
      verification_status: "verified",
      badge_text: "Đã đối chiếu (2 nguồn)",
      badge_color: "emerald",
    };

    useSquareStudioStore.setState({
      newsTopics: [mockStory],
      selectedNewsTopicId: "story-test-verify",
    });

    try {
      const store = useSquareStudioStore.getState();
      await store.verifyCurrentNewsSources();
      expect(useSquareStudioStore.getState().isVerifyingNewsSources).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("persists trading draft to localStorage and removes on successful publish", async () => {
    useSquareStudioStore.setState({
      tokens: [
        {
          key: "ETHUSDT",
          symbol: "$ETH",
          direction: "LONG",
          rawPrice: 3500,
          change: "+2.5%",
          score: 88,
        },
      ],
      selectedSymbol: "ETHUSDT",
    });

    const store = useSquareStudioStore.getState();
    const testDraft = "$ETH Long Setup @ 3,500";
    store.setPostContent(testDraft);
    store.updateScheduleConfig({ squareApiKey: "test-square-key" });

    expect(localStorage.getItem("qa-square-trading-draft")).toBe(testDraft);

    // Mock successful publish
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ post_id: "SQ-99999", square_url: "https://binance.com" }),
    } as any);

    try {
      const ok = await store.publishPostNow();
      expect(ok).toBe(true);
      expect(useSquareStudioStore.getState().postContent).toBe("");
      expect(localStorage.getItem("qa-square-trading-draft")).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("manages priority and excluded sources filtering controls", () => {
    const store = useSquareStudioStore.getState();
    expect(store.newsConfig.prioritySources).toEqual([]);
    expect(store.newsConfig.excludedSources).toEqual([]);

    // Exclude CoinDesk
    store.toggleExcludeSource("CoinDesk");
    expect(useSquareStudioStore.getState().newsConfig.excludedSources).toContain("CoinDesk");
    expect(useSquareStudioStore.getState().newsConfig.prioritySources).not.toContain("CoinDesk");

    // Prioritizing an excluded source removes it from excluded and adds to priority
    store.togglePrioritySource("CoinDesk");
    expect(useSquareStudioStore.getState().newsConfig.prioritySources).toContain("CoinDesk");
    expect(useSquareStudioStore.getState().newsConfig.excludedSources).not.toContain("CoinDesk");

    // Reset filters clears both
    store.resetSourceFilters();
    expect(useSquareStudioStore.getState().newsConfig.prioritySources).toEqual([]);
    expect(useSquareStudioStore.getState().newsConfig.excludedSources).toEqual([]);
  });

  it("converts markdown news article into rich text HTML for clipboard copy", async () => {
    const rawMarkdown = "# Market Analysis: Bitcoin Surge\n\nInstitutional capital **surpassed expectations** today.\n\n- Catalyst 1: Spot ETF Inflows\n- Catalyst 2: Treasury Demand";
    const htmlResult = await marked.parse(rawMarkdown);

    expect(htmlResult).toContain("<h1");
    expect(htmlResult).toContain("Market Analysis: Bitcoin Surge</h1>");
    expect(htmlResult).toContain("<strong>surpassed expectations</strong>");
    expect(htmlResult).toContain("<ul>");
    expect(htmlResult).toContain("<li>Catalyst 1: Spot ETF Inflows</li>");
  });

  it("manages dedicated News prompt configuration with persistence and reset", () => {
    const store = useSquareStudioStore.getState();
    expect(store.newsPromptConfig).toBeDefined();
    expect(store.newsPromptConfig.systemPrompt).toContain("{TARGET_LENGTH}");
    expect(store.newsPromptConfig.systemPrompt).toContain("ANTI-HALLUCINATION");
    expect(store.newsPromptConfig.userPromptTemplate).toContain("{STORY_TITLE}");
    expect(store.newsPromptConfig.userPromptTemplate).toContain("{VERIFIED_SOURCES}");

    // Custom prompt update
    store.updateNewsPromptConfig({
      systemPrompt: "CUSTOM NEWS SYSTEM PROMPT",
      userPromptTemplate: "CUSTOM NEWS USER TEMPLATE: {STORY_TITLE}",
    });

    const updated = useSquareStudioStore.getState().newsPromptConfig;
    expect(updated.systemPrompt).toBe("CUSTOM NEWS SYSTEM PROMPT");
    expect(updated.userPromptTemplate).toBe("CUSTOM NEWS USER TEMPLATE: {STORY_TITLE}");
    expect(localStorage.getItem("qa-square-news-prompt-config")).toContain("CUSTOM NEWS SYSTEM PROMPT");

    // Reset to default
    store.resetNewsPromptConfig("en");
    const reset = useSquareStudioStore.getState().newsPromptConfig;
    expect(reset.systemPrompt).toContain("{TARGET_LENGTH}");
  });

  it("passes custom news prompts and auto-fetches market story when generating news without pre-selection", async () => {
    const originalFetch = globalThis.fetch;
    const store = useSquareStudioStore.getState();

    store.updateNewsPromptConfig({
      systemPrompt: "TEST SYSTEM PROMPT 2026",
      userPromptTemplate: "TEST USER PROMPT: {STORY_TITLE}",
    });

    const mockTopStory: NewsStoryTopic = {
      id: "breaking-cluster-101",
      title: "SEC Grants Final Approval for Crypto Index",
      summary: "Regulatory breakthrough expands institutional access.",
      topic: "regulation",
      published_at: new Date().toISOString(),
      sources: [{ name: "Bloomberg", title: "SEC Approval", url: "https://bloomberg.com" }],
      verified_source_count: 3,
      verification_status: "verified",
      badge_text: "Đã đối chiếu (3 nguồn)",
      badge_color: "emerald",
      confidence_score: 95,
    };

    let sentPayload: any = null;

    globalThis.fetch = vi.fn().mockImplementation(async (input: any, init?: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/api/square/news/topics")) {
        return {
          ok: true,
          json: async () => ({
            status: "ok",
            count: 1,
            topics: [mockTopStory],
          }),
        } as any;
      }
      if (url.includes("/api/square/news/generate")) {
        sentPayload = JSON.parse(init?.body || "{}");
        return {
          ok: true,
          json: async () => ({
            success: true,
            content: "# Generated Breaking News\n\nFull institutional article body.",
            model: "deepseek-chat",
            word_count: 2500,
          }),
        } as any;
      }
      return { ok: true, json: async () => ({}) } as any;
    });

    // Reset selected story and topics to verify auto-discovery
    useSquareStudioStore.setState({
      newsTopics: [],
      selectedNewsTopicId: "",
      newsDraft: "",
    });

    try {
      const ok = await store.generateNewsArticleAI();
      expect(ok).toBe(true);

      // Verify story was auto-discovered and selected
      expect(useSquareStudioStore.getState().selectedNewsTopicId).toBe("breaking-cluster-101");
      expect(useSquareStudioStore.getState().newsDraft).toContain("Generated Breaking News");

      // Verify custom prompts were sent in payload
      expect(sentPayload).not.toBeNull();
      expect(sentPayload.story_title).toBe("SEC Grants Final Approval for Crypto Index");
      expect(sentPayload.custom_system_prompt).toBe("TEST SYSTEM PROMPT 2026");
      expect(sentPayload.custom_user_prompt).toBe("TEST USER PROMPT: {STORY_TITLE}");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("shuffles topics to next unwritten story in distinct category", () => {
    const store = useSquareStudioStore.getState();
    const topics: NewsStoryTopic[] = [
      {
        id: "topic-1",
        title: "Senate Votes on Clarity Act",
        summary: "Clarity Act regulation details",
        topic: "regulation",
        published_at: new Date().toISOString(),
        sources: [{ name: "CoinDesk", title: "Clarity", url: "https://coindesk.com" }],
        verified_source_count: 3,
        verification_status: "verified",
      },
      {
        id: "topic-2",
        title: "Bitcoin Surges Past $85,000 as Whales Accumulate",
        summary: "Macro BTC liquidity",
        topic: "macro_btc",
        published_at: new Date().toISOString(),
        sources: [{ name: "The Block", title: "BTC", url: "https://theblock.co" }],
        verified_source_count: 2,
        verification_status: "verified",
      },
      {
        id: "topic-3",
        title: "New AI Agents Transform Decentralized Compute",
        summary: "AI crypto agent landscape",
        topic: "ai_crypto",
        published_at: new Date().toISOString(),
        sources: [{ name: "Decrypt", title: "AI", url: "https://decrypt.co" }],
        verified_source_count: 2,
        verification_status: "verified",
      },
    ];

    useSquareStudioStore.setState({
      newsTopics: topics,
      selectedNewsTopicId: "topic-1",
      recentStoryIds: ["topic-1"],
    });

    store.shuffleNewsTopic();

    // Must advance to a topic from a different category and not topic-1
    const nextSelected = useSquareStudioStore.getState().selectedNewsTopicId;
    expect(nextSelected).not.toBe("topic-1");
    expect(["topic-2", "topic-3"]).toContain(nextSelected);
  });

  it("shuffleNewsTopic continuously selects non-current topics across multiple shuffles", () => {
    const store = useSquareStudioStore.getState();
    const topics: NewsStoryTopic[] = [
      { id: "t1", title: "Story One", summary: "s1", topic: "macro_btc", published_at: "", sources: [], verified_source_count: 2, verification_status: "verified" },
      { id: "t2", title: "Story Two", summary: "s2", topic: "regulation", published_at: "", sources: [], verified_source_count: 2, verification_status: "verified" },
      { id: "t3", title: "Story Three", summary: "s3", topic: "ai_crypto", published_at: "", sources: [], verified_source_count: 2, verification_status: "verified" },
      { id: "t4", title: "Story Four", summary: "s4", topic: "defi_rwa", published_at: "", sources: [], verified_source_count: 2, verification_status: "verified" },
    ];

    useSquareStudioStore.setState({
      newsTopics: topics,
      selectedNewsTopicId: "t1",
      recentStoryIds: [],
    });

    for (let i = 0; i < 3; i++) {
      const prevId = useSquareStudioStore.getState().selectedNewsTopicId;
      store.shuffleNewsTopic();
      const currentId = useSquareStudioStore.getState().selectedNewsTopicId;
      expect(currentId).not.toBe(prevId);
    }
    // 4th shuffle exhausts available unshown topics in this session
    const prevId = useSquareStudioStore.getState().selectedNewsTopicId;
    store.shuffleNewsTopic();
    expect(useSquareStudioStore.getState().selectedNewsTopicId).toBe(prevId);
  });

  it("clearNewsDraftAndTopic clears both draft and topic, prevents fetchNewsTopics resurrection, and ensures subsequent generation picks a new topic", async () => {
    const store = useSquareStudioStore.getState();
    const topics: NewsStoryTopic[] = [
      { id: "story-old", title: "Old Story With Old Links", summary: "old", topic: "security", published_at: "", sources: [{ name: "SourceA", title: "LinkA", url: "https://a.com" }], verified_source_count: 2, verification_status: "verified" },
      { id: "story-new", title: "New Fresh Story With New Links", summary: "new", topic: "ai_crypto", published_at: "", sources: [{ name: "SourceB", title: "LinkB", url: "https://b.com" }], verified_source_count: 2, verification_status: "verified" },
    ];

    useSquareStudioStore.setState({
      newsTopics: topics,
      selectedNewsTopicId: "story-old",
      newsDraft: "Draft for Old Story",
      shownStoryIdsThisSession: [],
      isNewsTopicUserCleared: false,
    });

    // 1. User clicks Clear
    store.clearNewsDraftAndTopic();

    const stateAfterClear = useSquareStudioStore.getState();
    expect(stateAfterClear.newsDraft).toBe("");
    expect(stateAfterClear.selectedNewsTopicId).toBe("");
    expect(stateAfterClear.isNewsTopicUserCleared).toBe(true);
    expect(stateAfterClear.shownStoryIdsThisSession).toContain("story-old");

    // 2. Simulate fetchNewsTopics finishing in the background
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ topics }),
    } as any);

    try {
      await store.fetchNewsTopics(true);
      // It must NOT resurrect "story-old" or auto-select topics[0]!
      expect(useSquareStudioStore.getState().selectedNewsTopicId).toBe("");
    } finally {
      globalThis.fetch = originalFetch;
    }

    // 3. User generates article with AI -> Must select the NEW topic (story-new)
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("/api/square/news/generate")) {
        return {
          ok: true,
          json: async () => ({
            content: "Generated article for fresh story",
            model: "gemini-2.5-flash",
            word_count: 50,
          }),
        } as any;
      }
      return { ok: true, json: async () => ({}) } as any;
    });

    try {
      const ok = await store.generateNewsArticleAI();
      expect(ok).toBe(true);
      // Must have selected story-new, NOT the cleared story-old!
      expect(useSquareStudioStore.getState().selectedNewsTopicId).toBe("story-new");
      expect(useSquareStudioStore.getState().newsDraft).toContain("Generated article for fresh story");
      expect(useSquareStudioStore.getState().isNewsTopicUserCleared).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
