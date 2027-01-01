/**
 * Macro Calendar REST API client service.
 */

import { api } from "@/lib/api";
import type {
  MacroCalendarEvent,
  MacroCalendarListResponse,
} from "../types/macroCalendar.types";

export interface GetEventsParams {
  startDate?: string;
  endDate?: string;
  category?: string;
  impactLevel?: string;
  country?: string;
}

export const calendarApi = {
  async getEvents(params?: GetEventsParams): Promise<MacroCalendarListResponse> {
    const searchParams = new URLSearchParams();
    if (params?.startDate) searchParams.append("start_date", params.startDate);
    if (params?.endDate) searchParams.append("end_date", params.endDate);
    if (params?.category && params.category !== "all") searchParams.append("category", params.category);
    if (params?.impactLevel && params.impactLevel !== "all") searchParams.append("impact_level", params.impactLevel);
    if (params?.country && params.country !== "all") searchParams.append("country", params.country);

    const qs = searchParams.toString();
    const url = `/api/calendar/events${qs ? `?${qs}` : ""}`;
    return api.get<MacroCalendarListResponse>(url);
  },

  async getEventDetail(eventId: string): Promise<MacroCalendarEvent> {
    return api.get<MacroCalendarEvent>(`/api/calendar/events/${encodeURIComponent(eventId)}`);
  },
};
