import { create } from "zustand";
import { safeGet, safeSet } from "@/lib/storage";
import { api } from "@/lib/api";
import { useAuthStore } from "@/features/auth/stores/authStore";

export interface WatchlistState {
  symbols: string[];
  isSynced: boolean;
  addSymbol: (sym: string) => Promise<void>;
  removeSymbol: (sym: string) => Promise<void>;
  hasSymbol: (sym: string) => boolean;
  syncFromServer: (userIdOverride?: string | null) => Promise<void>;
  clearWatchlist: () => void;
}

export const getWatchlistStorageKey = (userId?: string | null): string => {
  return userId ? `qa-watchlist-${userId}` : "qa-watchlist-guest";
};

const getInitialSymbols = (): string[] => {
  try {
    const user = useAuthStore.getState().user;
    const key = getWatchlistStorageKey(user?.id);
    return safeGet<string[]>(key, []) || [];
  } catch {
    return [];
  }
};

/**
 * Per-user Persistent Watchlist Store.
 * Watchlist is bound to account user_id in PostgreSQL / SQLite,
 * with per-user localStorage caching. Defaults strictly to empty array.
 */
export const useWatchlistStore = create<WatchlistState>((set, get) => ({
  symbols: getInitialSymbols(),
  isSynced: false,

  addSymbol: async (sym: string) => {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    const cur = get().symbols;
    if (cur.includes(clean)) return;

    const next = [...cur, clean];
    const user = useAuthStore.getState().user;
    const key = getWatchlistStorageKey(user?.id);
    safeSet(key, next);
    set({ symbols: next });

    if (user) {
      try {
        const res = await api.post<{ symbols?: string[] }>("/api/watchlist", { symbol: clean });
        if (Array.isArray(res?.symbols)) {
          safeSet(key, res.symbols);
          set({ symbols: res.symbols });
        }
      } catch {
        // Keep optimistic update
      }
    }
  },

  removeSymbol: async (sym: string) => {
    const clean = sym.trim().toUpperCase();
    const cur = get().symbols;
    if (!cur.includes(clean)) return;

    const next = cur.filter((s) => s !== clean);
    const user = useAuthStore.getState().user;
    const key = getWatchlistStorageKey(user?.id);
    safeSet(key, next);
    set({ symbols: next });

    if (user) {
      try {
        const res = await api.delete<{ symbols?: string[] }>(`/api/watchlist/${encodeURIComponent(clean)}`);
        if (Array.isArray(res?.symbols)) {
          safeSet(key, res.symbols);
          set({ symbols: res.symbols });
        }
      } catch {
        // Keep optimistic update
      }
    }
  },

  hasSymbol: (sym: string) => get().symbols.includes(sym.trim().toUpperCase()),

  syncFromServer: async (userIdOverride?: string | null) => {
    const user =
      userIdOverride !== undefined
        ? userIdOverride
          ? { id: userIdOverride }
          : null
        : useAuthStore.getState().user;
    const key = getWatchlistStorageKey(user?.id);

    // Guest fallback: load strictly from guest storage
    if (!user) {
      const local = safeGet<string[]>(key, []) || [];
      set({ symbols: local, isSynced: true });
      return;
    }

    try {
      const res = await api.get<{ symbols?: string[] }>("/api/watchlist");
      const serverSymbols = Array.isArray(res?.symbols) ? res.symbols : null;
      if (serverSymbols !== null) {
        safeSet(key, serverSymbols);
        set({ symbols: serverSymbols, isSynced: true });
      }
    } catch {
      // Offline fallback: load cached account list
      const cached = safeGet<string[]>(key, []) || [];
      set({ symbols: cached, isSynced: true });
    }
  },

  clearWatchlist: () => {
    const user = useAuthStore.getState().user;
    const key = getWatchlistStorageKey(user?.id);
    safeSet(key, []);
    set({ symbols: [] });
  },
}));

// Automatic reactivity: Sync watchlist whenever user session changes
if (typeof window !== "undefined") {
  let prevUserId: string | undefined = undefined;
  try {
    prevUserId = useAuthStore.getState().user?.id;
  } catch {
    // Ignore during test initialization
  }

  useAuthStore.subscribe((state) => {
    const currentUserId = state.user?.id;
    if (currentUserId !== prevUserId) {
      prevUserId = currentUserId;
      useWatchlistStore.getState().syncFromServer(currentUserId);
    }
  });
}
