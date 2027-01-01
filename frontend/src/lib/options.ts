export interface ExpiryCurve { strike: number; pnl: number; }
export interface OptionsGreeks { delta: number; gamma: number; theta: number; vega: number; rho: number; }
export interface ScenarioGrid { strikes: number[]; spotPrices: number[]; values: number[][]; }
export function downsampleIndices(len: number, _max?: number): number[] { return Array.from({length: len}, (_, i) => i); }
export function ivLabel(iv: number): string { return `${(iv * 100).toFixed(1)}%`; }
