/**
 * Authentication and User API client.
 */

export interface User {
  id: string;
  email: string;
  role: "user" | "admin";
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
  last_login_at?: string;
}

export interface AuthResponse {
  success: boolean;
  user: User;
  access_token: string;
  refresh_token?: string;
  token_type: string;
  message?: string;
}

const DEFAULT_TIMEOUT_MS = 15000;

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: init.signal || controller.signal,
    });
    return res;
  } catch (err: any) {
    if (err.name === "AbortError") {
      throw new Error("Máy chủ phản hồi chậm hoặc đang khởi động. Vui lòng thử lại sau giây lát.");
    }
    throw err;
  } finally {
    clearTimeout(id);
  }
}

export async function loginApi(email: string, password: string): Promise<AuthResponse> {
  const res = await fetchWithTimeout("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Sign in failed.");
  }
  return data;
}

export async function registerApi(email: string, password: string): Promise<any> {
  const res = await fetchWithTimeout("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Registration failed.");
  }
  return data;
}

export async function refreshApi(refreshTokenFallback?: string | null): Promise<AuthResponse> {
  const headers: Record<string, string> = {};
  if (refreshTokenFallback) {
    headers["x-refresh-token"] = refreshTokenFallback;
  }
  const res = await fetchWithTimeout("/api/auth/refresh", {
    method: "POST",
    headers,
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) {
    const error: any = new Error(data.detail || "Session expired.");
    error.status = res.status;
    error.detail = data.detail;
    error.isSessionTerminatedByAnotherDevice = data.detail === "SESSION_TERMINATED_BY_ANOTHER_DEVICE";
    throw error;
  }
  return data;
}

export async function logoutApi(): Promise<void> {
  await fetchWithTimeout("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  });
}

export async function logoutAllApi(token: string): Promise<void> {
  await fetchWithTimeout("/api/auth/logout-all", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function forgotPasswordApi(email: string): Promise<any> {
  const res = await fetchWithTimeout("/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Password reset request failed.");
  }
  return data;
}

export async function resetPasswordApi(token: string, newPassword: string): Promise<any> {
  const res = await fetchWithTimeout("/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, new_password: newPassword }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Password reset failed.");
  }
  return data;
}

export async function resetPasswordOtpApi(email: string, otp: string, newPassword: string): Promise<any> {
  const res = await fetchWithTimeout("/api/auth/reset-password-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp, new_password: newPassword }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Password reset with OTP failed.");
  }
  return data;
}

export async function verifyEmailApi(token: string): Promise<any> {
  const res = await fetchWithTimeout("/api/auth/verify-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Email verification failed.");
  }
  return data;
}

export async function verifyOtpApi(email: string, otp: string): Promise<AuthResponse> {
  const res = await fetchWithTimeout("/api/auth/verify-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, otp }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "OTP verification failed.");
  }
  return data;
}

export async function resendOtpApi(email: string): Promise<any> {
  const res = await fetchWithTimeout("/api/auth/resend-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Failed to resend OTP.");
  }
  return data;
}

export async function migrateGuestConfigApi(guestData: Record<string, any>, token: string): Promise<any> {
  const res = await fetchWithTimeout("/api/user/migrate-guest", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ guest_data: guestData }),
  });
  return res.json();
}
