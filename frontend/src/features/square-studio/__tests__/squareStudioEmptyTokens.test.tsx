import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import React from "react";
import { PostEditorPanel } from "../components/PostEditorPanel";
import { useSquareStudioStore } from "../store/squareStudioStore";

vi.mock("@/lib/keyManager", () => ({
  fetchKeysStatus: vi.fn().mockResolvedValue({}),
}));

describe("Square Studio Empty Tokens Fallback Handling", () => {
  beforeEach(() => {
    // Reset store state with empty tokens array
    useSquareStudioStore.setState({
      tokens: [],
      selectedSymbol: "",
      postContent: "",
      isGenerating: false,
    });
  });

  it("renders PostEditorPanel cleanly without crashing when tokens is empty", () => {
    expect(() => {
      render(<PostEditorPanel />);
    }).not.toThrow();

    // Verify fallback token symbol is safely displayed
    expect(screen.getByText("$BTC")).toBeInTheDocument();
  });

  it("safely handles regeneratePostContent when tokens array is empty", () => {
    const store = useSquareStudioStore.getState();
    expect(store.tokens).toEqual([]);

    expect(() => {
      store.regeneratePostContent();
    }).not.toThrow();

    // State isGenerating should not remain stuck
    expect(useSquareStudioStore.getState().isGenerating).toBe(false);
  });

  it("updates correctly when tokens are populated after initial empty mount", () => {
    const { rerender } = render(<PostEditorPanel />);

    expect(screen.getByText("$BTC")).toBeInTheDocument();

    // Simulate live tokens loaded asynchronously
    act(() => {
      useSquareStudioStore.setState({
        tokens: [
          {
            key: "ETHUSDT",
            symbol: "$ETH",
            direction: "SHORT",
            rawPrice: 3500.5,
            change: "-1.5%",
            score: 85,
          },
        ],
        selectedSymbol: "ETHUSDT",
      });
    });

    rerender(<PostEditorPanel />);

    expect(screen.getByText("$ETH")).toBeInTheDocument();
    expect(screen.getByText("[SHORT]")).toBeInTheDocument();
  });
});
