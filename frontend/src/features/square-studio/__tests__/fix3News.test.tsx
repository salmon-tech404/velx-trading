import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { NewsEditorPanel } from "../components/NewsEditorPanel";
import { useSquareStudioStore, normalizeTokenSymbol } from "../store/squareStudioStore";
import type { NewsStoryTopic } from "../types/squareStudio.types";

const makeStory = (id: string, title: string, opts?: Partial<NewsStoryTopic>): NewsStoryTopic => ({
  id,
  title,
  summary: `Summary of ${title}`,
  topic: "macro_btc",
  published_at: "2026-10-10T10:00:00Z",
  sources: [
    { name: "CoinDesk", title, url: "https://coindesk.com/article", tier: "top_tier_media" },
    { name: "The Block", title, url: "https://theblock.co/article", tier: "top_tier_media" },
  ],
  verified_source_count: 2,
  verification_status: "verified",
  confidence_score: 95,
  badge_color: "emerald",
  hot_score: 5.0,
  already_written: false,
  ...opts,
});

describe("P3-T06: Frontend Square News & Selection Modes", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    useSquareStudioStore.setState({
      studioMode: "news",
      newsTopics: [],
      selectedNewsTopicId: "",
      newsDraft: "",
      shownStoryIdsThisSession: [],
      newsSelectionMode: "hot",
      newsTokenSymbol: "ETH",
      newsEmptyReason: null,
      newsArticleFormat: null,
      newsDuplicateRisk: null,
      isFetchingNews: false,
      isGeneratingNews: false,
    });

    globalThis.fetch = vi.fn().mockImplementation(async (input: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/api/square/news/topics")) {
        return {
          ok: true,
          json: async () => ({ status: "ok", count: 0, topics: [] }),
        } as any;
      }
      return { ok: true, json: async () => ({}) } as any;
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("T06.1 Symbol normalization", () => {
    it("normalizes ethusdt -> ETH and $btc -> BTC", () => {
      expect(normalizeTokenSymbol("ethusdt")).toBe("ETH");
      expect(normalizeTokenSymbol("$btc")).toBe("BTC");
      expect(normalizeTokenSymbol("ETH")).toBe("ETH");
      expect(normalizeTokenSymbol("$SOLUSDT")).toBe("SOL");
      expect(normalizeTokenSymbol("  bnbusdt  ")).toBe("BNB");
      expect(normalizeTokenSymbol("$DOGE")).toBe("DOGE");
      expect(normalizeTokenSymbol("")).toBe("");
    });
  });

  describe("T06.2 Shuffle behavior on 5 topics", () => {
    it("shuffles 10 times on 5 topics: never repeats, and 6th time onwards triggers toast", () => {
      const topics: NewsStoryTopic[] = [
        makeStory("t1", "Story 1", { hot_score: 10 }),
        makeStory("t2", "Story 2", { hot_score: 8 }),
        makeStory("t3", "Story 3", { hot_score: 6 }),
        makeStory("t4", "Story 4", { hot_score: 4 }),
        makeStory("t5", "Story 5", { hot_score: 2 }),
      ];

      useSquareStudioStore.setState({
        newsTopics: topics,
        selectedNewsTopicId: "",
        shownStoryIdsThisSession: [],
      });

      const store = useSquareStudioStore.getState();
      const chosenIds: string[] = [];
      const toastSpy = vi.spyOn(store, "showToast");

      // First 5 shuffles should yield each topic once
      for (let i = 0; i < 5; i++) {
        store.shuffleNewsTopic();
        const currentId = useSquareStudioStore.getState().selectedNewsTopicId;
        expect(currentId).toBeTruthy();
        expect(chosenIds).not.toContain(currentId);
        chosenIds.push(currentId);
      }

      expect(chosenIds).toHaveLength(5);
      expect(new Set(chosenIds).size).toBe(5);

      // 6th to 10th shuffles: no more unshown topics, must trigger out-of-stories toast
      for (let i = 5; i < 10; i++) {
        const prevId = useSquareStudioStore.getState().selectedNewsTopicId;
        store.shuffleNewsTopic();
        const currentId = useSquareStudioStore.getState().selectedNewsTopicId;
        expect(currentId).toBe(prevId); // Does not change
      }

      // showToast was called for exhaustion
      expect(toastSpy).toHaveBeenCalled();
    });

    it("topic with already_written=true is never selected by shuffle", () => {
      const topics: NewsStoryTopic[] = [
        makeStory("t1", "Story 1", { hot_score: 5, already_written: false }),
        makeStory("t2_written", "Already Written Story", { hot_score: 10, already_written: true }),
        makeStory("t3", "Story 3", { hot_score: 4, already_written: false }),
      ];

      useSquareStudioStore.setState({
        newsTopics: topics,
        selectedNewsTopicId: "",
        shownStoryIdsThisSession: [],
      });

      const store = useSquareStudioStore.getState();
      const chosenIds: string[] = [];

      for (let i = 0; i < 5; i++) {
        store.shuffleNewsTopic();
        const cur = useSquareStudioStore.getState().selectedNewsTopicId;
        if (cur) chosenIds.push(cur);
      }

      expect(chosenIds).not.toContain("t2_written");
      expect(chosenIds.every((id) => id === "t1" || id === "t3")).toBe(true);
    });
  });

  describe("T06.5 Token mode empty state and tab switch", () => {
    it("renders warning and switch button when topics=[] in token mode", () => {
      useSquareStudioStore.setState({
        studioMode: "news",
        newsSelectionMode: "token",
        newsTokenSymbol: "ETH",
        newsTopics: [],
        newsEmptyReason: "no_recent_news_for_symbol",
      });

      render(<NewsEditorPanel />);

      // Warning text about ETH in 72h
      const emptyBanner = screen.getByTestId("news-token-empty-banner");
      expect(emptyBanner).toBeInTheDocument();
      expect(emptyBanner.textContent).toContain("ETH");

      // Switch button to Token Analysis
      const switchBtn = screen.getByTestId("switch-to-token-analysis-btn");
      expect(switchBtn).toBeInTheDocument();

      fireEvent.click(switchBtn);

      // Studio mode switches to "token"
      expect(useSquareStudioStore.getState().studioMode).toBe("token");
    });
  });

  describe("T06.4 & T06.6 Topic details, badges and duplicate risk warning", () => {
    it("renders hot_score badge, already_written badge, and format badge", () => {
      const story = makeStory("st-1", "Bitcoin Climbs Past 100k", {
        hot_score: 7.891,
        already_written: true,
        written_at: "2026-10-10T09:30:00Z",
      });

      useSquareStudioStore.setState({
        studioMode: "news",
        newsTopics: [story],
        selectedNewsTopicId: "st-1",
        newsArticleFormat: "breaking",
      });

      render(<NewsEditorPanel />);

      const hotBadge = screen.getByTestId("topic-hot-score-badge");
      expect(hotBadge).toBeInTheDocument();
      expect(hotBadge.textContent).toContain("7.9");

      const writtenBadge = screen.getByTestId("topic-already-written-badge");
      expect(writtenBadge).toBeInTheDocument();

      const formatBadge = screen.getByTestId("topic-format-badge");
      expect(formatBadge).toBeInTheDocument();
    });

    it("renders duplicate risk warning when returned by server", () => {
      const story = makeStory("st-2", "Ethereum Upgrade Deployed", { hot_score: 4.2 });

      useSquareStudioStore.setState({
        studioMode: "news",
        newsTopics: [story],
        selectedNewsTopicId: "st-2",
        newsDuplicateRisk: {
          similar_title: "Ethereum Dencun Upgrade Live",
          similarity: 0.88,
        },
      });

      render(<NewsEditorPanel />);

      const dupBanner = screen.getByTestId("news-duplicate-risk-banner");
      expect(dupBanner).toBeInTheDocument();
      expect(dupBanner.textContent).toContain("Ethereum Dencun Upgrade Live");
      expect(dupBanner.textContent).toContain("88%");
    });
  });
});
