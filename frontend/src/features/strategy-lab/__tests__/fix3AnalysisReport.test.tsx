import { describe, it, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AnalysisAnswer } from "../components/analysis-report/AnalysisAnswer";
import { AnalysisReportView } from "../components/analysis-report/AnalysisReportView";
import { formatFactValue } from "../components/analysis-report/factUtils";
import type { StructuredAnalysis } from "../types/analysisReport.types";
import sample from "./fixtures/analysisReportSample.json";

// Real /api/analysis/query response for "NEAR có điểm vào tốt chưa?" (dual mode), structured fields only.
const realResponse = sample as unknown as StructuredAnalysis;

const BLOCKS = [
  "report-tldr", "report-timeframes", "report-levels", "report-derivatives", "report-analogs",
  "report-sections", "report-scenarios", "report-events", "report-sources",
];

describe("AnalysisReportView", () => {
  it("renders all nine blocks for a token answer", () => {
    render(<AnalysisReportView data={realResponse} />);
    for (const id of BLOCKS) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
  });

  it("warns when statements were removed by the numeric guard", () => {
    render(<AnalysisReportView data={realResponse} />);
    expect(realResponse.quality?.removed_bullets.length).toBeGreaterThan(0);
    expect(screen.getByTestId("report-quality-warning")).toBeTruthy();
  });

  it("shows no warning when nothing was removed", () => {
    const clean: StructuredAnalysis = {
      ...realResponse,
      quality: { ...realResponse.quality!, status: "ok", removed_bullets: [] },
    };
    render(<AnalysisReportView data={clean} />);
    expect(screen.queryByTestId("report-quality-warning")).toBeNull();
  });

  it("opens the verdict components table", () => {
    render(<AnalysisReportView data={realResponse} />);
    expect(screen.queryByTestId("verdict-components")).toBeNull();
    const confidence = realResponse.verdict_detail!.confidence;
    fireEvent.click(screen.getByText(new RegExp(String(confidence))));
    expect(screen.getByTestId("verdict-components")).toBeTruthy();
  });

  it("shows the facts behind a statement", () => {
    render(<AnalysisReportView data={realResponse} />);
    const chips = screen.getAllByTestId("fact-chip");
    expect(chips.length).toBeGreaterThan(0);
    fireEvent.click(chips[0]);
    const firstBullet = realResponse.report!.sections[0].bullets[0];
    const fact = [...realResponse.fact_sheet!.market!.facts, ...realResponse.fact_sheet!.token!.facts]
      .find((f) => f.id === firstBullet.fact_ids[0])!;
    expect(screen.getAllByText(fact.source).length).toBeGreaterThan(0);
  });
});

describe("AnalysisAnswer", () => {
  it("asks for a symbol instead of rendering an empty report", () => {
    render(<AnalysisAnswer data={{ status: "needs_symbol", message_key: "analysis.needsSymbol" }} legacy={<div>legacy</div>} />);
    expect(screen.getByTestId("needs-symbol")).toBeTruthy();
    expect(screen.queryByText("legacy")).toBeNull();
  });

  it("falls back to the legacy markdown body for old responses", () => {
    render(<AnalysisAnswer data={{}} legacy={<div>legacy markdown</div>} />);
    expect(screen.getByText("legacy markdown")).toBeTruthy();
    expect(screen.queryByTestId("analysis-report")).toBeNull();
  });
});

describe("formatFactValue", () => {
  it("formats units honestly", () => {
    expect(formatFactValue(12_345_678_901, "USD")).toBe("$12.35B");
    expect(formatFactValue(0.01, "%")).toBe("0.01%");
    expect(formatFactValue("trending_up", null)).toBe("trending_up");
  });
});
