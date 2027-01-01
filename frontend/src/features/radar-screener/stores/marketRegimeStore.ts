import { create } from "zustand";
import { evaluateMarketRegime, DEFAULT_REGIME_STATE, type MarketRegimeState } from "../services/marketRegimeEngine";

interface MarketRegimeStore {
  regimeState: MarketRegimeState;
  isEvaluating: boolean;
  evaluateRegime: () => Promise<void>;
}

export const useMarketRegimeStore = create<MarketRegimeStore>((set) => {
  let isRunning = false;

  return {
    regimeState: DEFAULT_REGIME_STATE,
    isEvaluating: false,
    evaluateRegime: async () => {
      if (isRunning) return;
      isRunning = true;
      set({ isEvaluating: true });
      try {
        const next = await evaluateMarketRegime();
        set({ regimeState: next });
      } catch (err) {
        console.warn("evaluateRegime error:", err);
      } finally {
        isRunning = false;
        set({ isEvaluating: false });
      }
    },
  };
});
