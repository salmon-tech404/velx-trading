import i18n from "@/i18n";
import { safeGet } from "./storage";

/** Persist key of the zustand auth store (see features/auth/stores/authStore.ts). */
const AUTH_SESSION_KEY = "veltrix_auth_session";

/** Header carrying the end-user JWT, kept separate from the shared-key Authorization header. */
export const USER_TOKEN_HEADER = "X-User-Token";

export function getApiAuthKey(): string {
  return safeGet("qa-api-key") || "";
}

/**
 * Read the logged-in user's access token straight from persisted storage.
 *
 * Deliberately does not import the auth store: authStore -> authApi -> ... would
 * make this module part of an import cycle that breaks app bootstrap.
 */
export function getUserAccessToken(): string {
  const session = safeGet<{ state?: { accessToken?: string | null } }>(AUTH_SESSION_KEY);
  return session?.state?.accessToken || "";
}

export function authHeaders(): Record<string, string> {
  const key = getApiAuthKey();
  const userToken = getUserAccessToken();
  const lang = i18n.language || "en";
  const headers: Record<string, string> = { "Accept-Language": lang };
  if (key) {
    headers["Authorization"] = `Bearer ${key}`;
  }
  if (userToken) {
    headers[USER_TOKEN_HEADER] = userToken;
  }
  return headers;
}

export async function withAuthTicket(url: string): Promise<string> {
  const key = getApiAuthKey();
  if (!key) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}api_key=${encodeURIComponent(key)}`;
}
