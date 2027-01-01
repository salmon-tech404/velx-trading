import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AnalysisHistorySidebar } from "../components/AnalysisHistorySidebar";
import type { AnalysisSession } from "../types/analysisHistory.types";

const mockSessions: AnalysisSession[] = [
  {
    id: "session-today-1",
    title: "Phân tích xu hướng BTC",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    mode: "dual",
    messages: [
      { id: "m1", sender: "user", text: "Phân tích xu hướng BTC", timestamp: Date.now() },
      { id: "m2", sender: "ai", text: "BTC đang trong xu hướng tăng mạnh", timestamp: Date.now() },
    ],
  },
  {
    id: "session-today-2",
    title: "Đánh giá NEAR Protocol",
    createdAt: Date.now() - 1000 * 60 * 30, // 30 mins ago
    updatedAt: Date.now() - 1000 * 60 * 30,
    mode: "market_only",
    messages: [
      { id: "m3", sender: "user", text: "Đánh giá NEAR Protocol", timestamp: Date.now() - 1000 * 60 * 30 },
    ],
  },
  {
    id: "session-yesterday",
    title: "Kiểm tra ETH Funding Rate",
    createdAt: Date.now() - 1000 * 60 * 60 * 25, // 25 hours ago (yesterday)
    updatedAt: Date.now() - 1000 * 60 * 60 * 25,
    mode: "quant_only",
    messages: [
      { id: "m4", sender: "user", text: "Kiểm tra ETH Funding Rate", timestamp: Date.now() - 1000 * 60 * 60 * 25 },
    ],
  },
];

describe("AnalysisHistorySidebar", () => {
  it("renders when isOpen is true and shows all session titles", () => {
    render(
      <AnalysisHistorySidebar
        sessions={mockSessions}
        activeSessionId="session-today-1"
        isOpen={true}
        onSelectSession={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteSession={vi.fn()}
        onClearAll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByTestId("analysis-history-sidebar")).toBeTruthy();
    expect(screen.getByText("Phân tích xu hướng BTC")).toBeTruthy();
    expect(screen.getByText("Đánh giá NEAR Protocol")).toBeTruthy();
    expect(screen.getByText("Kiểm tra ETH Funding Rate")).toBeTruthy();
  });

  it("does not render when isOpen is false", () => {
    render(
      <AnalysisHistorySidebar
        sessions={mockSessions}
        activeSessionId="session-today-1"
        isOpen={false}
        onSelectSession={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteSession={vi.fn()}
        onClearAll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByTestId("analysis-history-sidebar")).toBeNull();
  });

  it("calls onSelectSession when clicking a conversation item", () => {
    const onSelect = vi.fn();
    render(
      <AnalysisHistorySidebar
        sessions={mockSessions}
        activeSessionId="session-today-1"
        isOpen={true}
        onSelectSession={onSelect}
        onNewChat={vi.fn()}
        onDeleteSession={vi.fn()}
        onClearAll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText("Đánh giá NEAR Protocol"));
    expect(onSelect).toHaveBeenCalledWith("session-today-2");
  });

  it("calls onNewChat when clicking the new chat button", () => {
    const onNewChat = vi.fn();
    render(
      <AnalysisHistorySidebar
        sessions={mockSessions}
        activeSessionId="session-today-1"
        isOpen={true}
        onSelectSession={vi.fn()}
        onNewChat={onNewChat}
        onDeleteSession={vi.fn()}
        onClearAll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const newChatBtns = screen.getAllByTitle(/New Chat|Cuộc trò chuyện mới/i);
    fireEvent.click(newChatBtns[0]);
    expect(onNewChat).toHaveBeenCalled();
  });

  it("filters sessions in real-time when searching", () => {
    render(
      <AnalysisHistorySidebar
        sessions={mockSessions}
        activeSessionId="session-today-1"
        isOpen={true}
        onSelectSession={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteSession={vi.fn()}
        onClearAll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const searchInput = screen.getByPlaceholderText(/Search conversations|Tìm kiếm cuộc trò chuyện/i);
    fireEvent.change(searchInput, { target: { value: "NEAR" } });

    expect(screen.getByText("Đánh giá NEAR Protocol")).toBeTruthy();
    expect(screen.queryByText("Phân tích xu hướng BTC")).toBeNull();
    expect(screen.queryByText("Kiểm tra ETH Funding Rate")).toBeNull();
  });

  it("calls onDeleteSession when clicking the delete button of a session", () => {
    const onDelete = vi.fn();
    render(
      <AnalysisHistorySidebar
        sessions={mockSessions}
        activeSessionId="session-today-1"
        isOpen={true}
        onSelectSession={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteSession={onDelete}
        onClearAll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const deleteBtns = screen.getAllByTitle(/Delete conversation|Xóa cuộc trò chuyện/i);
    expect(deleteBtns.length).toBeGreaterThan(0);
    fireEvent.click(deleteBtns[0]);
    expect(onDelete).toHaveBeenCalledWith("session-today-1");
  });

  it("shows empty state when there are no sessions", () => {
    render(
      <AnalysisHistorySidebar
        sessions={[]}
        activeSessionId={null}
        isOpen={true}
        onSelectSession={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteSession={vi.fn()}
        onClearAll={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/No chat history yet|Chưa có lịch sử trò chuyện/i)).toBeTruthy();
  });

  it("opens ConfirmDialog when clicking clear all and triggers onClearAll on confirmation", () => {
    const onClearAll = vi.fn();
    render(
      <AnalysisHistorySidebar
        sessions={mockSessions}
        activeSessionId="session-today-1"
        isOpen={true}
        onSelectSession={vi.fn()}
        onNewChat={vi.fn()}
        onDeleteSession={vi.fn()}
        onClearAll={onClearAll}
        onClose={vi.fn()}
      />
    );

    const clearAllBtn = screen.getByText(/Clear all history|Xóa toàn bộ lịch sử/i);
    fireEvent.click(clearAllBtn);

    // Confirmation dialog should appear
    expect(screen.getByText(/Clear all chat history\?|Xóa toàn bộ lịch sử trò chuyện\?/i)).toBeTruthy();
    const confirmBtn = screen.getByRole("button", { name: /^Xóa tất cả$/i });
    fireEvent.click(confirmBtn);

    expect(onClearAll).toHaveBeenCalled();
  });
});
