/**
 * Zustand Store for Macro Calendar & Risk Radar.
 * Manages view mode, anchor date, timezone, followed events, focus mode, filters, and personal notes.
 */

import { create } from "zustand";
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  addDays,
  subDays,
  format,
} from "date-fns";
import type {
  CalendarFilterState,
  CalendarViewMode,
  MacroCalendarEvent,
  CalendarSyncState,
} from "../types/macroCalendar.types";
import { calendarApi } from "../services/calendarApi";
import { safeGet, safeSet } from "@/lib/storage";

const DEFAULT_FILTERS: CalendarFilterState = {
  category: "all",
  impact_level: "all",
  country: "all",
  searchQuery: "",
  onlyFollowed: false,
};

const TZ_STORAGE_KEY = "macro-calendar-tz";
const FOLLOW_STORAGE_KEY = "macro-calendar-followed";
const NOTES_STORAGE_KEY = "macro-calendar-notes";

export function calculateDateRange(anchorDateStr: string, viewMode: CalendarViewMode): { startDate: string; endDate: string } {
  const anchor = new Date(`${anchorDateStr}T12:00:00`);
  if (viewMode === "month") {
    const s = startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 });
    const e = endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 });
    return { startDate: format(s, "yyyy-MM-dd"), endDate: format(e, "yyyy-MM-dd") };
  }
  if (viewMode === "week") {
    const s = startOfWeek(anchor, { weekStartsOn: 1 });
    const e = endOfWeek(anchor, { weekStartsOn: 1 });
    return { startDate: format(s, "yyyy-MM-dd"), endDate: format(e, "yyyy-MM-dd") };
  }
  return { startDate: anchorDateStr, endDate: anchorDateStr };
}

interface CalendarStoreState {
  events: MacroCalendarEvent[];
  total: number;
  isLoading: boolean;
  error: string | null;
  lastUpdated: string | null;
  sync: CalendarSyncState | null;
  viewMode: CalendarViewMode;
  anchorDate: string; // YYYY-MM-DD
  timezone: string;
  selectedEvent: MacroCalendarEvent | null;
  filters: CalendarFilterState;
  followedEventIds: string[];
  focusMode: boolean; // Focus on high impact events only
  eventNotes: Record<string, string>; // eventId -> personal note

  // Actions
  setViewMode: (mode: CalendarViewMode) => void;
  setAnchorDate: (date: string) => void;
  setViewAndAnchor: (mode: CalendarViewMode, anchorDate: string) => void;
  setTimezone: (tz: string) => void;
  navigateAnchor: (direction: "prev" | "next" | "today") => void;
  setSelectedEvent: (event: MacroCalendarEvent | null) => void;
  setFilter: <K extends keyof CalendarFilterState>(key: K, value: CalendarFilterState[K]) => void;
  resetFilters: () => void;
  setFocusMode: (enabled: boolean) => void;
  toggleFollowEvent: (eventId: string) => void;
  setEventNote: (eventId: string, note: string) => void;
  fetchEvents: () => Promise<void>;
  getFilteredEvents: () => MacroCalendarEvent[];
}

let currentFetchSeq = 0;

export const useCalendarStore = create<CalendarStoreState>((set, get) => ({
  events: [],
  total: 0,
  isLoading: false,
  error: null,
  lastUpdated: null,
  sync: null,
  viewMode: "month",
  anchorDate: format(new Date(), "yyyy-MM-dd"),
  timezone: safeGet<string>(TZ_STORAGE_KEY) || "Asia/Ho_Chi_Minh",
  selectedEvent: null,
  filters: { ...DEFAULT_FILTERS },
  followedEventIds: safeGet<string[]>(FOLLOW_STORAGE_KEY) || [],
  focusMode: false,
  eventNotes: safeGet<Record<string, string>>(NOTES_STORAGE_KEY) || {},

  setViewMode: (viewMode) => {
    set({ viewMode });
    get().fetchEvents();
  },

  setAnchorDate: (anchorDate) => {
    set({ anchorDate });
    get().fetchEvents();
  },

  setViewAndAnchor: (viewMode, anchorDate) => {
    set({ viewMode, anchorDate });
    get().fetchEvents();
  },

  setTimezone: (timezone) => {
    safeSet(TZ_STORAGE_KEY, timezone);
    set({ timezone });
  },

  navigateAnchor: (direction) => {
    const { anchorDate, viewMode } = get();
    if (direction === "today") {
      set({ anchorDate: format(new Date(), "yyyy-MM-dd") });
      get().fetchEvents();
      return;
    }

    const current = new Date(`${anchorDate}T12:00:00`);
    let nextDate: Date;

    if (viewMode === "month") {
      nextDate = direction === "next" ? addMonths(current, 1) : subMonths(current, 1);
    } else if (viewMode === "week") {
      nextDate = direction === "next" ? addWeeks(current, 1) : subWeeks(current, 1);
    } else {
      nextDate = direction === "next" ? addDays(current, 1) : subDays(current, 1);
    }

    set({ anchorDate: format(nextDate, "yyyy-MM-dd") });
    get().fetchEvents();
  },

  setSelectedEvent: (selectedEvent) => set({ selectedEvent }),

  setFilter: (key, value) => {
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    }));
    // Only hit API if the filter is a backend query param (not client-side search or followed)
    if (key !== "searchQuery" && key !== "onlyFollowed") {
      get().fetchEvents();
    }
  },

  resetFilters: () => {
    set({ filters: { ...DEFAULT_FILTERS } });
    get().fetchEvents();
  },

  setFocusMode: (focusMode) => {
    set({ focusMode });
  },

  toggleFollowEvent: (eventId) => {
    const { followedEventIds } = get();
    const isFollowed = followedEventIds.includes(eventId);
    const updated = isFollowed
      ? followedEventIds.filter((id) => id !== eventId)
      : [...followedEventIds, eventId];

    safeSet(FOLLOW_STORAGE_KEY, updated);
    set({ followedEventIds: updated });
  },

  setEventNote: (eventId, note) => {
    const { eventNotes } = get();
    const updated = { ...eventNotes, [eventId]: note };
    safeSet(NOTES_STORAGE_KEY, updated);
    set({ eventNotes: updated });
  },

  fetchEvents: async () => {
    const seq = ++currentFetchSeq;
    set({ isLoading: true, error: null });
    try {
      const { filters, anchorDate, viewMode } = get();
      const { startDate, endDate } = calculateDateRange(anchorDate, viewMode);

      const res = await calendarApi.getEvents({
        startDate,
        endDate,
        category: filters.category !== "all" ? filters.category : undefined,
        impactLevel: filters.impact_level !== "all" ? filters.impact_level : undefined,
        country: filters.country !== "all" ? filters.country : undefined,
      });

      // Ignore if a newer request was dispatched while this was in-flight
      if (seq !== currentFetchSeq) {
        return;
      }

      set({
        events: res.events || [],
        total: res.total,
        lastUpdated: res.last_updated,
        sync: res.sync || null,
        isLoading: false,
      });
    } catch (err: any) {
      if (seq !== currentFetchSeq) {
        return;
      }
      set({
        error: err?.message || "Failed to fetch calendar events",
        isLoading: false,
      });
    }
  },

  getFilteredEvents: () => {
    const { events, focusMode, filters, followedEventIds } = get();
    return events.filter((e) => {
      if (focusMode && e.impact_level !== "high") return false;
      if (filters.onlyFollowed && !followedEventIds.includes(e.id)) return false;
      if (filters.searchQuery.trim()) {
        const q = filters.searchQuery.toLowerCase();
        const matchesName = e.name.toLowerCase().includes(q);
        const matchesOrg = e.country_or_org.toLowerCase().includes(q);
        const matchesAsset = e.related_assets.some((a) => a.toLowerCase().includes(q));
        if (!matchesName && !matchesOrg && !matchesAsset) return false;
      }
      return true;
    });
  },
}));
