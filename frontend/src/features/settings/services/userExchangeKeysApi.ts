/**
 * Per-account Binance credential storage.
 *
 * Distinct from `lib/keyManager`, which manages the operator-wide `api_keys.json`
 * (LLM providers, Square...). Exchange keys are personal: they are encrypted at
 * rest per user and the server never returns the secret back to the browser.
 */

import { api } from "@/lib/api";

export type ExchangeMode = "testnet" | "mainnet";

export interface ExchangeKeyStatus {
  configured: boolean;
  maskedKey: string;
  updatedAt?: string;
}

export interface UserExchangeKeys {
  testnet: ExchangeKeyStatus;
  mainnet: ExchangeKeyStatus;
}

export async function fetchUserExchangeKeys(): Promise<UserExchangeKeys | null> {
  try {
    const res = await api.get<{ success: boolean; keys: UserExchangeKeys }>("/api/user/api-keys");
    return res?.keys ?? null;
  } catch {
    return null;
  }
}

export async function saveUserExchangeKeys(
  mode: ExchangeMode,
  apiKey: string,
  apiSecret: string
): Promise<{ success: boolean; message?: string }> {
  const res = await api.put<{ success?: boolean; message?: string; detail?: string }>(
    "/api/user/api-keys",
    { mode, apiKey, apiSecret }
  );
  if (!res?.success) {
    throw new Error(res?.detail || res?.message || "Không thể lưu API key.");
  }
  return { success: true, message: res.message };
}
