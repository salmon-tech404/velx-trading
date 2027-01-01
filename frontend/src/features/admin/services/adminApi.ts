/**
 * Admin REST API Client.
 */

function getAuthHeaders(token: string | null): HeadersInit {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchUsersApi(token: string | null, search?: string, limit = 50, offset = 0) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (search) params.append("search", search);

  const res = await fetch(`/api/admin/users?${params.toString()}`, {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load user list.");
  return res.json();
}

export async function fetchUserDetailApi(token: string | null, userId: string) {
  const res = await fetch(`/api/admin/users/${userId}`, {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load user details.");
  return res.json();
}

export async function updateUserStatusApi(token: string | null, userId: string, isActive: boolean) {
  const res = await fetch(`/api/admin/users/${userId}/status`, {
    method: "PUT",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ is_active: isActive }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to update user status.");
  return data;
}

export async function updateUserRoleApi(token: string | null, userId: string, role: string) {
  const res = await fetch(`/api/admin/users/${userId}/role`, {
    method: "PUT",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ role }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to update user role.");
  return data;
}

export async function forceLogoutApi(token: string | null, userId: string) {
  const res = await fetch(`/api/admin/users/${userId}/force-logout`, {
    method: "POST",
    headers: getAuthHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to force logout.");
  return data;
}

export async function addUserNoteApi(token: string | null, userId: string, note: string) {
  const res = await fetch(`/api/admin/users/${userId}/notes`, {
    method: "POST",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ note }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to save advisor note.");
  return data;
}

export async function fetchSystemConfigsApi(token: string | null) {
  const res = await fetch("/api/admin/configs", {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load system configs.");
  return res.json();
}

export async function updateSystemConfigsApi(token: string | null, category: string, configs: Record<string, any>, reason: string) {
  const res = await fetch("/api/admin/configs", {
    method: "PUT",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ category, configs, reason }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to update system configs.");
  return data;
}

export async function fetchConfigHistoryApi(token: string | null, category?: string) {
  const url = category ? `/api/admin/configs/history?category=${category}` : "/api/admin/configs/history";
  const res = await fetch(url, {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load config history.");
  return res.json();
}

export async function fetchOverviewAnalyticsApi(token: string | null) {
  const res = await fetch("/api/admin/analytics/overview", {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load overview analytics.");
  return res.json();
}

export async function fetchUserAnalyticsApi(token: string | null, userId: string) {
  const res = await fetch(`/api/admin/analytics/users/${userId}`, {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load user analytics.");
  return res.json();
}

export async function fetchLeaderboardApi(token: string | null) {
  const res = await fetch("/api/admin/analytics/leaderboard", {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load leaderboard.");
  return res.json();
}

export async function fetchAuditLogsApi(token: string | null, email?: string, eventType?: string, limit = 50, offset = 0) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (email) params.append("email", email);
  if (eventType) params.append("event_type", eventType);

  const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load audit logs.");
  return res.json();
}

export async function fetchOtpsApi(token: string | null, limit = 50) {
  const res = await fetch(`/api/admin/otps?limit=${limit}`, {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load OTP list.");
  return res.json();
}

export async function adminVerifyDirectApi(token: string | null, emailOrUserId: string) {
  const res = await fetch("/api/admin/otps/verify-direct", {
    method: "POST",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ email_or_user_id: emailOrUserId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to direct-verify user.");
  return data;
}

export async function adminRegenerateOtpApi(token: string | null, email: string) {
  const res = await fetch("/api/admin/otps/regenerate", {
    method: "POST",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to regenerate OTP.");
  return data;
}

// ---------------------------------------------------------------------------
// Knowledge Base (RAG)
// ---------------------------------------------------------------------------
export async function fetchKnowledgeDocumentsApi(token: string | null) {
  const res = await fetch("/api/admin/knowledge/documents", {
    headers: getAuthHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to load knowledge documents.");
  return res.json();
}

export async function uploadKnowledgeDocumentApi(
  token: string | null,
  file: File,
  title?: string
) {
  const formData = new FormData();
  formData.append("file", file);
  if (title) formData.append("title", title);

  const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch("/api/admin/knowledge/upload", {
    method: "POST",
    headers,
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to upload and embed document.");
  return data;
}

export async function deleteKnowledgeDocumentApi(token: string | null, documentId: string) {
  const res = await fetch(`/api/admin/knowledge/documents/${documentId}`, {
    method: "DELETE",
    headers: getAuthHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to delete document.");
  return data;
}

export async function testKnowledgeSearchApi(
  token: string | null,
  query: string,
  top_k = 4,
  min_similarity = 0.2
) {
  const res = await fetch("/api/admin/knowledge/search", {
    method: "POST",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ query, top_k, min_similarity }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Failed to query vector search.");
  return data;
}

// --- Telegram bot whitelist ---

export interface TelegramWhitelistEntry {
  telegramUserId: string;
  label?: string;
  updatedAt?: string;
  source: "admin" | "env";
}

export async function fetchTelegramWhitelistApi(token: string | null) {
  const res = await fetch("/api/admin/telegram/whitelist", { headers: getAuthHeaders(token) });
  if (!res.ok) throw new Error("Failed to load Telegram whitelist.");
  return res.json() as Promise<{ success: boolean; entries: TelegramWhitelistEntry[] }>;
}

export async function addTelegramWhitelistApi(token: string | null, telegramUserId: string, label?: string) {
  const res = await fetch("/api/admin/telegram/whitelist", {
    method: "POST",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ telegramUserId, label }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail || "Failed to grant Telegram access.");
  return data;
}

export async function removeTelegramWhitelistApi(token: string | null, telegramUserId: string) {
  const res = await fetch(`/api/admin/telegram/whitelist/${encodeURIComponent(telegramUserId)}`, {
    method: "DELETE",
    headers: getAuthHeaders(token),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail || "Failed to revoke Telegram access.");
  return data;
}
