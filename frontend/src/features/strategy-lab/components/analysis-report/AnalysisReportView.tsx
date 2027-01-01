import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";
import type { StructuredAnalysis } from "../../types/analysisReport.types";
import { indexById, indexByKey } from "./factUtils";
import {
  AnalogBlock,
  DerivativesBlock,
  EventsBlock,
  LevelsBlock,
  ScenariosBlock,
  SectionsBlock,
  SourcesBlock,
  TimeframeTable,
  TldrBlock,
} from "./ReportBlocks";

/** Structured Market Search answer: TL;DR, multi-timeframe table, levels, derivatives, analogs, narrative, scenarios, events, sources. */
export function AnalysisReportView({ data }: { data: StructuredAnalysis }) {
  const { t } = useTranslation();
  const token = data.fact_sheet?.token;
  const market = data.fact_sheet?.market;
  // Market-wide answers have no token sheet: show BTC's structure instead.
  const technical = useMemo(() => (token ? indexByKey(token) : indexByKey(market, "btc.")), [token, market]);
  const events = useMemo(() => indexByKey(token ?? market), [token, market]);
  const factsById = useMemo(() => indexById([token, market]), [token, market]);
  const report = data.report;
  if (!report) return null;

  const removed = data.quality?.removed_bullets.length ?? 0;
  const allFacts = [...(token?.facts ?? []), ...(market?.facts ?? [])];

  return (
    <div className="space-y-3" data-testid="analysis-report">
      {(data.quality?.status === "low" || removed > 0) && (
        <div data-testid="report-quality-warning" className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 text-xs text-amber-600 dark:text-amber-400">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          {t("analysisReport.removedWarning", { n: removed })}
        </div>
      )}
      <TldrBlock tldr={report.tldr} verdict={data.verdict_detail} />
      <div className="grid lg:grid-cols-2 gap-3">
        <TimeframeTable index={technical} />
        <LevelsBlock index={technical} />
        <DerivativesBlock index={technical} />
        <AnalogBlock index={technical} />
      </div>
      <SectionsBlock
        sections={report.sections}
        facts={factsById}
        extra={[
          { title: t("analysisReport.bullCase"), bullets: report.bull_case },
          { title: t("analysisReport.bearCase"), bullets: report.bear_case },
          { title: t("analysisReport.watchNext"), bullets: report.watch_next },
          { title: t("analysisReport.riskNotes"), bullets: report.risk_notes },
        ]}
      />
      <ScenariosBlock scenarios={data.scenarios} />
      <EventsBlock index={events} />
      <SourcesBlock facts={allFacts} generatedAt={token?.generated_at ?? market?.generated_at} />
    </div>
  );
}
