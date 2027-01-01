export interface AnnualReturn { year: number; return: number; }
export interface MonthlyReturn { year: number; month: number; return: number; }
export interface DrawdownEpisode { peakDate: string; troughDate: string; recoveryDate: string; depth: number; durationDays: number; }
export interface DrawdownZone { startDate: string; endDate: string; depth: number; }
