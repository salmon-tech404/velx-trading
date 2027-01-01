import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  type User,
  loginApi,
  registerApi,
  verifyOtpApi,
  resendOtpApi,
  logoutApi,
  refreshApi,
  migrateGuestConfigApi,
} from "../services/authApi";
import { safeGet } from "@/lib/storage";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  isInitialized: boolean;
  migratedCount: number | null;
  error: string | null;
  isSessionTerminatedByAnotherDevice: boolean;

  initAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string) => Promise<any>;
  verifyOtp: (email: string, otp: string) => Promise<boolean>;
  resendOtp: (email: string) => Promise<any>;
  logout: () => Promise<void>;
  clearError: () => void;
  handleSessionTerminated: () => void;
  dismissSessionTermination: () => void;
  checkAndMigrateGuestData: (token: string) => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isLoading: false,
      isInitialized: false,
      migratedCount: null,
      error: null,
      isSessionTerminatedByAnotherDevice: false,

      clearError: () => set({ error: null }),

      handleSessionTerminated: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isSessionTerminatedByAnotherDevice: true,
        });
      },

      dismissSessionTermination: () => set({ isSessionTerminatedByAnotherDevice: false }),

      initAuth: async () => {
        try {
          set({ isLoading: true });
          const currentRefresh = get().refreshToken;
          const data = await refreshApi(currentRefresh);
          if (data && data.user && data.access_token) {
            set({
              user: data.user,
              accessToken: data.access_token,
              refreshToken: data.refresh_token || currentRefresh,
            });
          }
        } catch (err: any) {
          // If explicitly 401 Unauthorized (refresh token expired/revoked on server), clear session
          if (err?.status === 401) {
            set({ user: null, accessToken: null, refreshToken: null });
            if (err?.isSessionTerminatedByAnotherDevice || err?.message === "SESSION_TERMINATED_BY_ANOTHER_DEVICE") {
              set({ isSessionTerminatedByAnotherDevice: true });
            }
          }
          // If network error, preserve existing rehydrated session so user is not kicked out
        } finally {
          set({ isLoading: false, isInitialized: true });
        }
      },

      login: async (email, password) => {
        try {
          set({ isLoading: true, error: null });
          const data = await loginApi(email, password);
          set({
            user: data.user,
            accessToken: data.access_token,
            refreshToken: data.refresh_token || null,
            isLoading: false,
            isInitialized: true,
            isSessionTerminatedByAnotherDevice: false,
          });

          // Non-blocking guest data migration in background
          get().checkAndMigrateGuestData(data.access_token).catch(() => {});
          return true;
        } catch (err: any) {
          set({ error: err.message || "Sign in failed.", isLoading: false });
          return false;
        }
      },

      register: async (email, password) => {
        try {
          set({ isLoading: true, error: null });
          const res = await registerApi(email, password);
          set({ isLoading: false });
          return res;
        } catch (err: any) {
          set({ error: err.message || "Registration failed.", isLoading: false });
          throw err;
        }
      },

      verifyOtp: async (email, otp) => {
        try {
          set({ isLoading: true, error: null });
          const data = await verifyOtpApi(email, otp);
          set({
            user: data.user,
            accessToken: data.access_token,
            refreshToken: data.refresh_token || null,
            isLoading: false,
            isInitialized: true,
            isSessionTerminatedByAnotherDevice: false,
          });

          // Non-blocking guest data migration in background
          get().checkAndMigrateGuestData(data.access_token).catch(() => {});
          return true;
        } catch (err: any) {
          set({ error: err.message || "OTP verification failed.", isLoading: false });
          return false;
        }
      },

      resendOtp: async (email) => {
        try {
          set({ isLoading: true, error: null });
          const res = await resendOtpApi(email);
          set({ isLoading: false });
          return res;
        } catch (err: any) {
          set({ error: err.message || "Failed to resend OTP.", isLoading: false });
          throw err;
        }
      },

      logout: async () => {
        try {
          await logoutApi();
        } catch {
          // Ignore logout errors
        } finally {
          set({ user: null, accessToken: null, refreshToken: null, migratedCount: null });
        }
      },

      checkAndMigrateGuestData: async (token: string) => {
        try {
          const guestKeys = [
            "qa-margin-trade",
            "qa-max-positions",
            "qa-default-leverage",
            "qa-min-score",
            "qa-cooldown-seconds",
            "qa-max-consec-losses",
            "qa-watchlist",
            "qa-bot-strategy-mode",
          ];
          const guestData: Record<string, any> = {};
          let hasData = false;

          for (const k of guestKeys) {
            const val = safeGet(k);
            if (val !== null && val !== undefined) {
              guestData[k] = val;
              hasData = true;
            }
          }

          if (hasData) {
            const res = await migrateGuestConfigApi(guestData, token);
            if (res && res.migrated_count > 0) {
              set({ migratedCount: res.migrated_count });
            }
          }
        } catch (e) {
          console.warn("Guest data migration skipped:", e);
        }
      },
    }),
    {
      name: "veltrix_auth_session",
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isInitialized = true;
        }
      },
    }
  )
);
