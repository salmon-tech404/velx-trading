import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { formatEventValue } from "../services/formatEventValue";
import { MacroCalendarPage } from "../MacroCalendarPage";
import { EventDetailPanel } from "../components/EventDetailPanel";
import { VerificationBadge } from "../components/VerificationBadge";
import { useCalendarStore } from "../store/calendarStore";
import type { MacroCalendarEvent } from "../types/macroCalendar.types";

const mockEventBase: MacroCalendarEvent = {
  id: "test-event-1",
  name: "US Core CPI m/m",
  category: "macro",
  group: "inflation",
  country_or_org: "US",
  scheduled_at: "2026-10-15T12:30:00Z",
  impact_level: "high",
  impact_label: "High Impact",
  status: "upcoming",
  data_status: "verified",
  period: "Sep",
  unit: "%",
  scale: null,
  previous_original: 0.3,
  previous_revised: 0.3,
  consensus: 0.2,
  actual: null,
  related_assets: ["DXY", "BTC"],
  source_name: "TradingView",
  last_synced_at: "2026-10-10T12:00:00Z",
  description: "Core Consumer Price Index",
  why_it_matters: "Key inflation gauge for the Fed",
  name_vi: "CPI Cốt Lõi Mỹ Tháng/Tháng",
  why_it_matters_vi: "Thước đo lạm phát cốt lõi quan trọng",
  description_vi: "Chỉ số giá tiêu dùng loại trừ thực phẩm và năng lượng",
  verification: "cross_checked",
  sources_matched: ["tradingview", "forexfactory"],
  date_basis: "event",
};

describe("P2-T07: Calendar Honest Display & Badges", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("formatEventValue", () => {
    it("formats 3.97 with scale M to 3.97M", () => {
      expect(formatEventValue(3.97, "M", null)).toBe("3.97M");
    });

    it("formats 0.2 with unit % to 0.2%", () => {
      expect(formatEventValue(0.2, null, "%")).toBe("0.2%");
    });

    it("handles null/undefined gracefully", () => {
      expect(formatEventValue(null, null, null)).toBe("--");
      expect(formatEventValue(undefined, "B", "USD")).toBe("--");
    });
  });

  describe("Sync Banner on MacroCalendarPage", () => {
    it("renders error banner when sync.macro.status is error", () => {
      useCalendarStore.setState({
        events: [mockEventBase],
        total: 1,
        isLoading: false,
        error: null,
        sync: {
          macro: { status: "error", last_synced_at: null, message: "Connection failed" },
          crypto: { status: "ok", last_synced_at: "2026-10-10T12:00:00Z" },
        },
      });

      render(<MacroCalendarPage />);

      // Banner must be visible with error notice and Retry button
      expect(screen.getByText(/(?:Không lấy được dữ liệu lịch vĩ mô|Failed to fetch macro calendar data)/i)).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /(?:Thử lại|Retry)/i }).length).toBeGreaterThanOrEqual(1);
    });

    it("renders stale banner when sync.macro.status is stale", () => {
      useCalendarStore.setState({
        events: [mockEventBase],
        total: 1,
        isLoading: false,
        error: null,
        sync: {
          macro: { status: "stale", last_synced_at: "2026-10-10T08:00:00Z", message: "Using cached data" },
          crypto: { status: "ok", last_synced_at: "2026-10-10T12:00:00Z" },
        },
      });

      render(<MacroCalendarPage />);

      expect(screen.getByText(/(?:Dữ liệu lịch vĩ mô chưa cập nhật được|Macro calendar data could not be updated)/i)).toBeInTheDocument();
    });
  });

  describe("VerificationBadge", () => {
    it("renders time_mismatch badge with warning style", () => {
      render(<VerificationBadge verification="time_mismatch" />);
      expect(screen.getByText(/(?:Các nguồn lệch giờ|Source time mismatch)/i)).toBeInTheDocument();
    });

    it("renders cross_checked badge with source count", () => {
      render(<VerificationBadge verification="cross_checked" sourcesMatched={["tv", "ff"]} />);
      expect(screen.getByText(/(?:Đã đối chiếu 2 nguồn|Cross-checked across 2 sources)/i)).toBeInTheDocument();
    });

    it("renders official badge", () => {
      render(<VerificationBadge verification="official" />);
      expect(screen.getByText(/(?:Lịch chính thức|Official calendar)/i)).toBeInTheDocument();
    });

    it("renders nothing for single_source", () => {
      const { container } = render(<VerificationBadge verification="single_source" />);
      expect(container.firstChild).toBeNull();
    });
  });

  describe("EventDetailPanel", () => {
    it("hides why_it_matters section when why_it_matters is empty", () => {
      const emptyWhyEvent: MacroCalendarEvent = {
        ...mockEventBase,
        why_it_matters: "",
        why_it_matters_vi: "",
      };

      render(<EventDetailPanel event={emptyWhyEvent} />);

      // Header or section label for whyItMatters should NOT appear
      expect(screen.queryByText(/Why it matters|Tại sao điều này quan trọng/i)).not.toBeInTheDocument();
    });

    it("renders why_it_matters section when why_it_matters is populated", () => {
      render(<EventDetailPanel event={mockEventBase} />);

      expect(screen.getByText(/Why it matters|Tại sao điều này quan trọng/i)).toBeInTheDocument();
    });
  });
});
