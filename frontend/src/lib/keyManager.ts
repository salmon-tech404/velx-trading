/**
 * Centralized API Key Management Client for Vibe Trading.
 * Communicates with backend /api/keys to handle 2-tier resolution:
 * Priority 1: User input in backend/data/api_keys.json
 * Priority 2: Fallback to .env
 */

export interface KeyInfo {
  key_name: string;
  label: string;
  category: "square" | "llm" | "binance_mainnet" | "binance_testnet" | "notifications" | string;
  description: string;
  is_configured: boolean;
  source: "json" | "env" | "none";
  masked_value: string;
  value?: string;
}

export interface KeysResponse {
  success: boolean;
  keys: Record<string, KeyInfo>;
}

export const CANONICAL_KEY_NAMES = {
  BINANCE_SQUARE: "BINANCE_SQUARE_API_KEY",
  BINANCE_CREATOR_ID: "BINANCE_CREATOR_ID",
  GEMINI: "GEMINI_API_KEY",
  DEEPSEEK: "DEEPSEEK_API_KEY",
  OPENAI: "OPENAI_API_KEY",
  ANTHROPIC: "ANTHROPIC_API_KEY",
  BINANCE_MAINNET_KEY: "BINANCE_API_KEY",
  BINANCE_MAINNET_SECRET: "BINANCE_API_SECRET",
  BINANCE_TESTNET_KEY: "BINANCE_TESTNET_API_KEY",
  BINANCE_TESTNET_SECRET: "BINANCE_TESTNET_API_SECRET",
  TELEGRAM_BOT_TOKEN: "TELEGRAM_BOT_TOKEN",
} as const;

export const LLM_CANONICAL_KEYS: Record<string, string> = {
  gemini: CANONICAL_KEY_NAMES.GEMINI,
  deepseek: CANONICAL_KEY_NAMES.DEEPSEEK,
  openai: CANONICAL_KEY_NAMES.OPENAI,
  anthropic: CANONICAL_KEY_NAMES.ANTHROPIC,
};

/**
 * Fetch status, source (json/env/none), and masked values for all keys.
 */
export async function fetchKeysStatus(): Promise<Record<string, KeyInfo>> {
  try {
    const res = await fetch("/api/keys");
    if (res.ok) {
      const data: KeysResponse = await res.json();
      return data.keys || {};
    }
  } catch (err) {
    console.error("Failed to fetch keys status:", err);
  }
  return {};
}

/**
 * Fetch raw unmasked key values for local editing forms in Settings.
 */
export async function fetchRawKeys(): Promise<Record<string, KeyInfo>> {
  try {
    const res = await fetch("/api/keys/raw");
    if (res.ok) {
      const data: KeysResponse = await res.json();
      return data.keys || {};
    }
  } catch (err) {
    console.error("Failed to fetch raw keys:", err);
  }
  return {};
}

/**
 * Save user-entered keys to backend/data/api_keys.json (Priority 1).
 */
export async function saveKeys(keysMap: Record<string, string>): Promise<Record<string, KeyInfo>> {
  try {
    const res = await fetch("/api/keys", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys: keysMap }),
    });
    if (res.ok) {
      const data = await res.json();
      return data.keys || {};
    }
  } catch (err) {
    console.error("Failed to save keys to backend:", err);
  }
  return {};
}

/**
 * Delete a key from api_keys.json to let it fall back to .env.
 * Returns the fresh raw keys dictionary.
 */
export async function deleteKeyFromJson(keyName: string): Promise<Record<string, KeyInfo>> {
  try {
    const res = await fetch(`/api/keys/${encodeURIComponent(keyName)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      return await fetchRawKeys();
    }
  } catch (err) {
    console.error(`Failed to delete key ${keyName}:`, err);
  }
  return {};
}

export interface SquareKeysReadiness {
  is_ready: boolean;
  status_text: "Ready" | "Not Ready";
  has_square_key: boolean;
  has_creator_id: boolean;
  has_gemini: boolean;
  has_deepseek: boolean;
  has_llm: boolean;
  available_llms: string[];
  keys: Record<
    string,
    {
      is_configured: boolean;
      source: "json" | "env" | "none" | string;
      masked?: string;
      value?: string;
    }
  >;
  missing_keys: string[];
  message: string;
}

/**
 * Check readiness of keys specifically required for Square Studio:
 * 1. BINANCE_SQUARE_API_KEY
 * 2. BINANCE_CREATOR_ID
 * 3. LLM key (GEMINI or DEEPSEEK)
 * Resolves Priority 1 (api_keys.json) and Priority 2 (.env).
 */
export async function fetchSquareKeysStatus(): Promise<SquareKeysReadiness> {
  try {
    const res = await fetch("/api/square/keys-status");
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.error("Failed to fetch square keys readiness:", err);
  }
  return {
    is_ready: false,
    status_text: "Not Ready",
    has_square_key: false,
    has_creator_id: false,
    has_gemini: false,
    has_deepseek: false,
    has_llm: false,
    available_llms: [],
    keys: {},
    missing_keys: ["NETWORK_ERROR"],
    message: "Unable to connect to backend server",
  };
}
