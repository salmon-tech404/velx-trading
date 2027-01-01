/**
 * TypeScript types for Macro Calendar & Risk Radar.
 * Mirrors 1:1 the backend MacroCalendarEventModel in calendar_routes.py.
 */

export type EventCategory = "macro" | "crypto";
export type ImpactLevel = "high" | "medium" | "low";
export type EventStatus = "upcoming" | "released" | "delayed" | "cancelled";
export type DataStatus = "unreleased" | "verified" | "sync_error" | "stale";
export type CalendarViewMode = "month" | "week" | "day";
export type VerificationStatus = "single_source" | "cross_checked" | "official" | "time_mismatch";
export type DateBasis = "event" | "announcement";

export interface MacroCalendarEvent {
  id: string;
  name: string;
  category: EventCategory;
  group: string;
  country_or_org: string;
  scheduled_at: string; // ISO 8601 string in UTC
  impact_level: ImpactLevel;
  impact_label: string;
  status: EventStatus;
  data_status: DataStatus;
  period?: string | null;
  unit?: string | null;
  previous_original?: number | null;
  previous_revised?: number | null;
  consensus?: number | null;
  actual?: number | null;
  related_assets: string[];
  source_name: string;
  source_url?: string | null;
  last_synced_at: string;
  description: string;
  why_it_matters: string;
  name_vi?: string | null;
  impact_label_vi?: string | null;
  why_it_matters_vi?: string | null;
  description_vi?: string | null;
  canonical_key?: string | null;
  scale?: string | null;
  source_ticker?: string | null;
  verification?: VerificationStatus | null;
  sources_matched?: string[];
  date_basis?: DateBasis | null;
}

export interface ProviderSyncDetail {
  status: "ok" | "stale" | "error";
  last_synced_at?: string | null;
  message?: string | null;
}

export interface CalendarSyncState {
  macro?: ProviderSyncDetail;
  crypto?: ProviderSyncDetail;
}

export interface MacroCalendarListResponse {
  events: MacroCalendarEvent[];
  total: number;
  last_updated: string;
  sync?: CalendarSyncState;
}

export interface CalendarFilterState {
  category: EventCategory | "all";
  impact_level: ImpactLevel | "all";
  country: string | "all";
  searchQuery: string;
  onlyFollowed: boolean;
}
