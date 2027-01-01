import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["fetching", "computing", "writing"] as const;
// Typical stage durations measured on the live pipeline (fact sheet ~6s, scenarios <1s, LLM ~15s).
const STEP_DELAYS_MS = [6000, 1500];

/** Progress steps shown while /api/analysis/query runs (the request itself is not streamed). */
export function AnalysisProgress() {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timers = STEP_DELAYS_MS.map((_, i) =>
      setTimeout(() => setStep(i + 1), STEP_DELAYS_MS.slice(0, i + 1).reduce((a, b) => a + b, 0)),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <ol data-testid="analysis-progress" className="space-y-1 text-xs">
      {STEPS.map((name, i) => (
        <li key={name} className={cn("flex items-center gap-2", i > step ? "text-muted-foreground/60" : "text-muted-foreground")}>
          {i < step ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : i === step ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <span className="w-3.5" />}
          {t(`analysisReport.progress.${name}`)}
        </li>
      ))}
    </ol>
  );
}
