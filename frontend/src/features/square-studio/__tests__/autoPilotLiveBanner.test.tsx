import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import React from "react";
import { AutoPilotLiveBanner } from "../components/AutoPilotLiveBanner";
import { SquareStudioPage } from "../SquareStudioPage";
import { useSquareStudioStore } from "../store/squareStudioStore";

describe("AutoPilotLiveBanner Telemetry & Countdown Widget", () => {
  beforeEach(() => {
    useSquareStudioStore.setState({
      publishMode: "auto",
      autopilotTelemetry: {
        running: true,
        mode: "auto",
        current_session: "us",
        current_time_vn: "20:45:00",
        check_interval_seconds: 60,
        last_cycle_time: Date.now() / 1000,
        last_result: {
          status: "skipped",
          reason: "Đang chờ hết thời gian Cooldown (110 phút còn lại).",
        },
        total_auto_published: 2,
      },
      quota: {
        publishedToday: 2,
        dailyLimit: 5,
        cooldownRemainingMinutes: 110,
      },
      scheduleConfig: {
        dailyLimit: 5,
        cooldownMinutes: 120,
        sessions: { asia: true, europe: true, us: true },
        minScore: 80,
        noDuplicateHours: 4,
        autoDisclaimer: true,
        filterJunkCoins: true,
        mode: "auto",
        slType: "fixed",
        slPercent: 5.0,
        slMinPercent: 3.0,
        slMaxPercent: 7.0,
      },
      saveScheduleConfigToServer: vi.fn().mockResolvedValue(true),
      fetchQuotaFromServer: vi.fn().mockResolvedValue(undefined),
      fetchAutopilotTelemetry: vi.fn().mockResolvedValue(undefined),
    });
  });

  it("renders live countdown, active trading session, quota, and last diagnostic reason", () => {
    render(<AutoPilotLiveBanner />);

    // Verify title and active badge
    expect(screen.getByText(/(?:Auto-Pilot Mode Active|Chế độ Auto-Pilot Đang Hoạt Động)/i)).toBeInTheDocument();
    expect(screen.getByText(/(?:Running in background|Đang chạy ngầm)/i)).toBeInTheDocument();

    // Verify circular timers and quota are displayed
    expect(screen.getByText(/(?:Next market scan|Quét thị trường)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/(?:Cooldown|Thời gian nghỉ)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/\/\s*5\s*(?:posts|bài)/i)).toBeInTheDocument();
    expect(screen.getByText(/Score ≥ 80/i)).toBeInTheDocument();

    // Verify diagnostic reason from last cycle is visible
    expect(
      screen.getByText(/(?:Waiting for cooldown|Đang chờ hết thời gian Cooldown)/i)
    ).toBeInTheDocument();
  });

  it("triggers run now test execution when button is clicked", async () => {
    const triggerMock = vi.fn().mockResolvedValue({
      status: "published",
      symbol: "$BTC",
      score: 92,
    });
    useSquareStudioStore.setState({
      triggerAutoPilotRunNow: triggerMock,
    });

    render(<AutoPilotLiveBanner />);

    const runBtn = screen.getByText(/(?:Run Test Now|Chạy thử ngay)/i);
    expect(runBtn).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(runBtn);
    });

    expect(triggerMock).toHaveBeenCalledTimes(1);
  });

  it("renders concise next candidate bar with symbol, entry, TP targets, and SL", () => {
    useSquareStudioStore.setState({
      autopilotTelemetry: {
        running: true,
        mode: "auto",
        current_session: "us",
        current_time_vn: "20:45:00",
        check_interval_seconds: 60,
        last_cycle_time: Date.now() / 1000,
        last_result: null,
        total_auto_published: 2,
        quota: {
          publishedToday: 2,
          dailyLimit: 5,
          cooldownRemainingMinutes: 2,
          cooldownRemainingSeconds: 120,
          cooldownTotalSeconds: 300,
          mode: "auto",
        },
        next_candidate: {
          symbol: "$SOL",
          direction: "LONG",
          key: "SOLUSDT",
          score: 95,
          raw_price: 150.0,
          entry: "150.00 ~ 150.33",
          tp1: "152.25",
          tp2: "155.25",
          tp3: "159.00",
          sl: "145.50",
          sl_percent: 3.0,
          compact_display: "$SOL  Entry: 150.00 ~ 150.33  TP1: 152.25  TP2: 155.25  TP3: 159.00  SL: 145.50",
        },
      },
    });

    render(<AutoPilotLiveBanner />);

    expect(screen.getByText("$SOL")).toBeInTheDocument();
    expect(screen.getByText("LONG")).toBeInTheDocument();
    expect(screen.getByText("150.00 ~ 150.33")).toBeInTheDocument();
    expect(screen.getByText("152.25")).toBeInTheDocument();
    expect(screen.getByText("155.25")).toBeInTheDocument();
    expect(screen.getByText("159.00")).toBeInTheDocument();
    expect(screen.getByText("145.50")).toBeInTheDocument();
  });

  it("resets cooldown to initial 5 minutes (300s) when switching to manual and restarting in pilot", () => {
    // 1. Initial state: Auto mode with 2 minutes (120s) remaining
    useSquareStudioStore.setState({
      publishMode: "auto",
      scheduleConfig: {
        dailyLimit: 5,
        cooldownMinutes: 5,
        sessions: { asia: true, europe: true, us: true },
        minScore: 80,
        noDuplicateHours: 4,
        autoDisclaimer: true,
        filterJunkCoins: true,
        mode: "auto",
        slType: "fixed",
        slPercent: 5.0,
        slMinPercent: 3.0,
        slMaxPercent: 7.0,
      },
      quota: {
        publishedToday: 1,
        dailyLimit: 5,
        cooldownRemainingMinutes: 2,
        cooldownRemainingSeconds: 120,
        cooldownTotalSeconds: 300,
        mode: "auto",
      },
    });

    const { rerender } = render(<AutoPilotLiveBanner />);
    expect(screen.getByText(/(?:Post in|Đăng sau)\s*120s/i)).toBeInTheDocument();

    // 2. User switches to Manual mode via store setPublishMode
    act(() => {
      useSquareStudioStore.getState().setPublishMode("manual");
    });

    rerender(<AutoPilotLiveBanner />);
    // In manual mode, cooldown is reset to initial full 300s
    expect(screen.getByText(/(?:Post in|Đăng sau)\s*300s/i)).toBeInTheDocument();

    // 3. User switches back to Pilot (auto mode)
    act(() => {
      useSquareStudioStore.getState().setPublishMode("auto");
    });

    rerender(<AutoPilotLiveBanner />);
    // Cooldown restarts from full 300s
    expect(screen.getByText(/(?:Post in|Đăng sau)\s*300s/i)).toBeInTheDocument();
  });

  it("displays gentle glowing green pulsing indicator on Draft & Publish Studio tab when Auto-Pilot is active", () => {
    useSquareStudioStore.setState({ publishMode: "auto" });
    const { rerender } = render(<SquareStudioPage />);
    expect(screen.getByLabelText("Auto-Pilot Active")).toBeInTheDocument();

    act(() => {
      useSquareStudioStore.setState({ publishMode: "manual" });
    });
    rerender(<SquareStudioPage />);
    expect(screen.queryByLabelText("Auto-Pilot Active")).not.toBeInTheDocument();
  });
});
