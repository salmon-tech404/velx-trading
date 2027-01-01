import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "@/lib/api";

export interface QuantParameters {
  // Group 1: Entry Precision & Guardrails
  kaufmanErMin: number;
  choppyErMin: number;
  zScoreLongMax: number;
  zScoreShortMin: number;
  rsiLongMin: number;
  rsiLongMax: number;
  rsiShortMin: number;
  rsiShortMax: number;
  minSetupScore: number;
  minChoppyScore: number;

  // Group 2: Macro Regime Alignment
  macroShortLock: number;
  antiKnifeScore: number;
  extremeFearScore: number;

  // Group 3: Triple Barrier Method
  scalpTp: number;
  timeDecayMin: number;
  timeDecayPnl: number;
  verticalTimeout: number;
  breakevenRoi: number;
  hardCircuit: number;
  dynamicSlFloor: number;

  // Group 4: Portfolio Risk Guard
  maxSameDir: number;
  maxSlots: number;
  defaultLeverage: number;
  marginPerTrade: number;
  atrWhiplashCap: number;
}

export const FACTORY_DEFAULTS: QuantParameters = {
  kaufmanErMin: 0.50,
  choppyErMin: 0.60,
  zScoreLongMax: 1.20,
  zScoreShortMin: -1.20,
  rsiLongMin: 38.0,
  rsiLongMax: 65.0,
  rsiShortMin: 35.0,
  rsiShortMax: 62.0,
  minSetupScore: 75,
  minChoppyScore: 80,
  macroShortLock: 65,
  antiKnifeScore: 50,
  extremeFearScore: 30,
  scalpTp: 25.0,
  timeDecayMin: 15,
  timeDecayPnl: -10.0,
  verticalTimeout: 30,
  breakevenRoi: 10.0,
  hardCircuit: -35.0,
  dynamicSlFloor: 3.5,
  maxSameDir: 3,
  maxSlots: 5,
  defaultLeverage: 10,
  marginPerTrade: 50.0,
  atrWhiplashCap: 3.5,
};

interface StrategyConfigState {
  parameters: QuantParameters;
  version: string;
  updatedAt: string;
  hash: string;
  isLoading: boolean;
  isSaving: boolean;
  isDirty: boolean;
  isEditing: boolean;

  setIsEditing: (editing: boolean) => void;
  updateParam: <K extends keyof QuantParameters>(key: K, value: QuantParameters[K]) => void;
  fetchConfig: () => Promise<void>;
  saveConfig: () => Promise<boolean>;
  resetDefaults: () => Promise<boolean>;
  discardChanges: () => void;
}

export const useStrategyConfigStore = create<StrategyConfigState>()(
  persist(
    (set, get) => ({
      parameters: { ...FACTORY_DEFAULTS },
      version: "1.0.0",
      updatedAt: new Date().toISOString(),
      hash: "init-defaults",
      isLoading: false,
      isSaving: false,
      isDirty: false,
      isEditing: false,

      setIsEditing: (isEditing: boolean) => {
        set({ isEditing });
      },

      updateParam: (key, value) => {
        const oldVal = get().parameters[key];
        if (oldVal === value) return;

        // Single clean console log
        console.log(`[QUANT_CONFIG] Updated parameter '${String(key)}': ${oldVal} -> ${value}`);

        set((state) => ({
          parameters: {
            ...state.parameters,
            [key]: value,
          },
          isDirty: true,
        }));
      },

      fetchConfig: async () => {
        try {
          set({ isLoading: true });
          const res = await api.get<{
            version: string;
            updatedAt: string;
            hash: string;
            parameters: QuantParameters;
          }>(`/api/strategy/config?t=${Date.now()}`);

          if (res && res.parameters) {
            set({
              parameters: { ...FACTORY_DEFAULTS, ...res.parameters },
              version: res.version || "1.0.0",
              updatedAt: res.updatedAt || new Date().toISOString(),
              hash: res.hash || "synced",
              isDirty: false,
            });
          }
        } catch (err) {
          console.warn("[QUANT_CONFIG] Backend offline, using local parameters cache");
        } finally {
          set({ isLoading: false });
        }
      },

      saveConfig: async () => {
        try {
          set({ isSaving: true });
          const { parameters } = get();
          const res = await api.put<{
            version: string;
            updatedAt: string;
            hash: string;
            parameters: QuantParameters;
          }>("/api/strategy/config", { parameters });

          if (res && res.parameters) {
            set({
              parameters: { ...FACTORY_DEFAULTS, ...res.parameters },
              version: res.version,
              updatedAt: res.updatedAt,
              hash: res.hash,
              isDirty: false,
              isEditing: false,
            });
            console.log(`[QUANT_CONFIG] Saved parameters successfully (v${res.version}, Hash: #${res.hash})`);
            return true;
          }
          return false;
        } catch (err: any) {
          console.error("[QUANT_CONFIG] Failed to persist configuration:", err?.message || err);
          // Still mark not dirty on client so user can continue
          set({ isDirty: false, isEditing: false });
          return false;
        } finally {
          set({ isSaving: false });
        }
      },

      resetDefaults: async () => {
        try {
          set({ isSaving: true });
          const res = await api.post<{
            version: string;
            updatedAt: string;
            hash: string;
            parameters: QuantParameters;
          }>("/api/strategy/config/reset", {});

          const updatedParams = res?.parameters ? { ...FACTORY_DEFAULTS, ...res.parameters } : { ...FACTORY_DEFAULTS };
          set({
            parameters: updatedParams,
            version: res?.version || "1.0.1",
            updatedAt: res?.updatedAt || new Date().toISOString(),
            hash: res?.hash || "factory-defaults",
            isDirty: false,
            isEditing: false,
          });

          console.log("[QUANT_CONFIG] Restored factory default parameters");
          return true;
        } catch (err: any) {
          console.warn("[QUANT_CONFIG] Offline reset to factory defaults:", err?.message || err);
          set({
            parameters: { ...FACTORY_DEFAULTS },
            isDirty: false,
            isEditing: false,
          });
          console.log("[QUANT_CONFIG] Restored factory default parameters (local)");
          return true;
        } finally {
          set({ isSaving: false });
        }
      },

      discardChanges: () => {
        get().fetchConfig();
        set({ isEditing: false, isDirty: false });
      },
    }),
    {
      name: "vibe-quant-strategy-config-v1",
      partialize: (state) => ({
        parameters: state.parameters,
        version: state.version,
        updatedAt: state.updatedAt,
        hash: state.hash,
      }),
    }
  )
);

/**
 * Fast synchronous accessor for non-React code (e.g. quantEngine, tracker workers).
 */
export function getQuantParam<K extends keyof QuantParameters>(key: K): QuantParameters[K] {
  return useStrategyConfigStore.getState().parameters[key] ?? FACTORY_DEFAULTS[key];
}
