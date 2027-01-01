import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { StructuredAnalysis } from "../../types/analysisReport.types";
import { AnalysisReportView } from "./AnalysisReportView";

/** Chooses how an answer is shown: structured report, "needs a symbol" prompt, or the legacy markdown body. */
export function AnalysisAnswer({ data, legacy }: { data?: StructuredAnalysis; legacy: ReactNode }) {
  const { t } = useTranslation();
  if (data?.status === "needs_symbol") {
    return (
      <div data-testid="needs-symbol" className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-600 dark:text-amber-400">
        {t("analysis.needsSymbol")}
      </div>
    );
  }
  if (data?.report) {
    return (
      <div className="pt-3 border-t border-border/40">
        <AnalysisReportView data={data} />
      </div>
    );
  }
  return <>{legacy}</>;
}
