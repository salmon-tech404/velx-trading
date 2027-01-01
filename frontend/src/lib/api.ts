import { authHeaders, getUserAccessToken } from "./apiAuth";

/** Endpoints that must never trigger the refresh-retry loop. */
const AUTH_ENDPOINT_RE = /\/api\/auth\//;

/** Shared in-flight refresh so parallel 401s trigger exactly one refresh round-trip. */
let refreshInFlight: Promise<boolean> | null = null;

async function refreshSessionOnce(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        // Dynamic import keeps lib/api.ts out of the auth store's import cycle.
        const { useAuthStore } = await import("@/features/auth/stores/authStore");
        await useAuthStore.getState().initAuth();
        return Boolean(useAuthStore.getState().accessToken);
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function clearExpiredSession(): Promise<void> {
  try {
    const { useAuthStore } = await import("@/features/auth/stores/authStore");
    // Route guards observe the cleared session and redirect, so no hard reload here.
    await useAuthStore.getState().logout();
  } catch {
    // Session cleanup is best-effort.
  }
}

const metaEnv = (import.meta as any).env || {};
const RAW_API_URL = typeof metaEnv.VITE_API_URL === "string" ? metaEnv.VITE_API_URL.trim() : "";
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, "");

export function resolveApiUrl(path: string): string {
  if (!path || path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  if (!API_BASE_URL) {
    return path;
  }
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}

/**
 * Fetch with the caller's credentials, retrying once after a silent token refresh.
 *
 * A 401 is only actionable when the caller actually held a session; guests get
 * the original response untouched so public endpoints keep their behaviour.
 */
async function authedFetch(url: string, init: RequestInit, extraHeaders?: Record<string, string>): Promise<Response> {
  const buildInit = (): RequestInit => ({
    ...init,
    headers: { ...(extraHeaders || {}), ...authHeaders() },
  });

  const targetUrl = resolveApiUrl(url);
  const hadSession = Boolean(getUserAccessToken());
  const res = await fetch(targetUrl, buildInit());

  if (res.status !== 401 || !hadSession || AUTH_ENDPOINT_RE.test(url)) {
    return res;
  }

  // Check if session was terminated due to a newer login on another device
  try {
    const clone = res.clone();
    const data = await clone.json();
    if (data?.detail === "SESSION_TERMINATED_BY_ANOTHER_DEVICE") {
      const { useAuthStore } = await import("@/features/auth/stores/authStore");
      useAuthStore.getState().handleSessionTerminated();
      return res;
    }
  } catch {}

  if (await refreshSessionOnce()) {
    return fetch(targetUrl, buildInit());
  }

  await clearExpiredSession();
  return res;
}

export interface InFlightPositionItem {
  symbol: string;
  direction?: "LONG" | "SHORT" | string;
  entryPrice: number;
  currentPrice?: number;
  pnlPct: number;
  holdingMinutes?: number;
  stopLoss?: number;
  tp1?: number;
  side?: "BUY" | "SELL";
  size?: number;
  markPrice?: number;
  unrealizedPnl?: number;
  percentagePnl?: number;
  leverage?: number;
}

export interface RunData { id: string; name: string; status: string; pnl?: number; }
export interface ValidationData { dsr: number; psr: number; purgedCvScore: number; }
export interface LLMSettings {
  provider: string;
  model: string;
  apiKey?: string;
  api_key_configured?: boolean;
  model_name?: string;
  temperature?: number;
  timeout_seconds?: number;
  reasoning_effort?: string;
}

export interface LiveStatus { active: boolean; positionsCount: number; netPnl: number; }
export interface PriceBar { time: number; open: number; high: number; low: number; close: number; volume: number; }
export interface TradeMarker { time: number; type: "buy" | "sell"; price: number; }
export interface IndicatorPoint { time: number; value: number; }
export interface EquityPoint { time: number; equity: number; benchmark?: number; }
export interface FactorReportPayload { factors: string[]; correlation: number[][]; }
export interface FactorResult { name: string; ic: number; sharpe: number; }
export interface MonteCarloEquityPaths { paths: number[][]; percentiles: Record<string, number[]>; }
export interface AttributionBrinson { allocation: number; selection: number; total: number; }
export interface AttributionCumulativePoint { time: number; allocation: number; selection: number; total: number; }
export interface AttributionRollingPoint { time: number; beta: number; alpha: number; }
export interface AttributionResponse { brinson: AttributionBrinson; points: AttributionCumulativePoint[]; }
export interface CorrelationRegimeResponse { regimes: string[]; matrix: number[][]; }
export interface LiveBrokerStatus { connected: boolean; balance: number; currency: string; }

export const api = {
  async get<T = any>(url: string): Promise<T> {
    const res = await authedFetch(url, {});
    const text = await res.text();
    try {
      return text ? JSON.parse(text) : ({} as T);
    } catch {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
      }
      return { status: "error", message: text } as T;
    }
  },
  async post<T = any>(url: string, body: any): Promise<T> {
    const res = await authedFetch(
      url,
      { method: "POST", body: JSON.stringify(body) },
      { "Content-Type": "application/json" }
    );
    const text = await res.text();
    try {
      return text ? JSON.parse(text) : ({} as T);
    } catch {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
      }
      return { status: "error", message: text } as T;
    }
  },
  async put<T = any>(url: string, body: any): Promise<T> {
    const res = await authedFetch(
      url,
      { method: "PUT", body: JSON.stringify(body) },
      { "Content-Type": "application/json" }
    );
    const text = await res.text();
    try {
      return text ? JSON.parse(text) : ({} as T);
    } catch {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
      }
      return { status: "error", message: text } as T;
    }
  },
  async delete<T = any>(url: string): Promise<T> {
    const res = await authedFetch(url, { method: "DELETE" });
    const text = await res.text();
    try {
      return text ? JSON.parse(text) : ({} as T);
    } catch {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
      }
      return { status: "error", message: text } as T;
    }
  },
  async getLLMSettings(): Promise<LLMSettings> {
    try {
      const res = await fetch(resolveApiUrl("/settings/llm"), { headers: authHeaders() });
      if (res.ok) return res.json();
    } catch {}
    return {
      provider: "deepseek",
      model: "deepseek-chat",
      api_key_configured: true,
      model_name: "deepseek-chat",
      temperature: 0.3,
      timeout_seconds: 60,
      reasoning_effort: "high"
    };
  },
  async updateLLMSettings(_settings: any): Promise<any> {
    return { success: true };
  },
  async appendReflection(_mode: string, _reflection: any) {
    return { success: true };
  },
  async evaluateInFlightPositions(_payload: any): Promise<{
    evaluations: Array<{
      symbol: string;
      action: "EMERGENCY_CLOSE" | "TIMEOUT_CLOSE" | "HOLD" | string;
      healthStatus: "HEALTHY" | "WARNING" | "CRITICAL" | string;
      diagnosis: string;
      urgency: "HIGH" | "MEDIUM" | "LOW" | string;
    }>
  }> {
    return { evaluations: [] };
  }
};
