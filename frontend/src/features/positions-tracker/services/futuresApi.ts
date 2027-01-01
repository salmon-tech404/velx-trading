import { authHeaders } from "@/lib/apiAuth";

export async function testFuturesConnection(
  apiKey: string,
  apiSecret: string,
  isTestnet: boolean = true
): Promise<{
  success: boolean;
  message: string;
  balance: number;
  totalBalance: number;
  availableBalance: number;
}> {
  try {
    const res = await fetch("/api/futures/test-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ apiKey, apiSecret, isTestnet })
    });
    if (res.ok) {
      const data = await res.json();
      return {
        success: true,
        message: `Binance Futures ${isTestnet ? "Testnet" : "Mainnet"} connected successfully!`,
        balance: data.totalBalance ?? 0.0,
        totalBalance: data.totalBalance ?? 0.0,
        availableBalance: data.availableBalance ?? 0.0
      };
    }
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error(`Backend server (port 8000) is unreachable or disconnected (HTTP ${res.status}). Please check backend status.`);
    }
    const errData = await res.json().catch(() => null);
    if (errData && errData.detail) {
      throw new Error(errData.detail);
    }
    throw new Error(`Failed to authenticate Binance API (Status code ${res.status}).`);
  } catch (err: any) {
    throw new Error(err.message || "Network error while connecting to Binance API.");
  }
}
