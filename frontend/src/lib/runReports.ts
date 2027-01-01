export interface RunReport { id: string; title: string; metrics: Record<string, any>; }
export function isReportWorthyRun(run: any): boolean { return Boolean(run && run.id); }
