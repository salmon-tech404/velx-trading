export interface BotLogEntry {
  id: string;
  timestamp: string;
  level: "INFO" | "WARN" | "ERROR" | "TRADE" | "SCAN" | "ORDER" | "CLOSE" | "TRAILING" | "AUTO_OPTIMIZE";
  category: string;
  message: string;
  metadata?: {
    symbol?: string;
    direction?: "LONG" | "SHORT";
    entryPrice?: number;
    exitPrice?: number;
    curPrice?: number;
    pnlUsd?: number;
    roiPct?: number;
    sl?: number;
    tp?: number;
    leverage?: number;
    marginUsd?: number;
    rsi?: number;
    er?: number;
    atr?: number;
    score?: number;
    trend?: string;
    exitReason?: string;
    [key: string]: any;
  };
}

type LogListener = (logs: BotLogEntry[]) => void;

class BotLogger {
  private logs: BotLogEntry[] = [];
  private listeners: Set<LogListener> = new Set();
  private maxLogs = 1000;
  private updateScheduled = false;

  public getLogs(): BotLogEntry[] {
    return [...this.logs];
  }

  public subscribe(fn: LogListener): () => void {
    this.listeners.add(fn);
    fn([...this.logs]);
    return () => this.listeners.delete(fn);
  }

  public clear(): void {
    this.logs = [];
    this.notifyListeners();
  }

  private notifyListeners() {
    if (this.updateScheduled) return;
    this.updateScheduled = true;
    setTimeout(() => {
      this.updateScheduled = false;
      const snapshot = [...this.logs];
      this.listeners.forEach((fn) => {
        try { fn(snapshot); } catch {}
      });
    }, 40);
  }

  public log(level: BotLogEntry["level"], category: string, message: string, metadata?: any) {
    const entry: BotLogEntry = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      level,
      category,
      message,
      metadata
    };
    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.length = this.maxLogs;
    }
    this.notifyListeners();
  }

  public info(category: string, msg: string, meta?: any) { this.log("INFO", category, msg, meta); }
  public warn(category: string, msg: string, meta?: any) { this.log("WARN", category, msg, meta); }
  public error(category: string, msg: string, meta?: any) { this.log("ERROR", category, msg, meta); }
  public trade(category: string, msg: string, meta?: any) { this.log("TRADE", category, msg, meta); }
  public scan(category: string, msg: string, meta?: any) { this.log("SCAN", category, msg, meta); }
  public order(category: string, msg: string, meta?: any) { this.log("ORDER", category, msg, meta); }
  public close(category: string, msg: string, meta?: any) { this.log("CLOSE", category, msg, meta); }
  public trailing(category: string, msg: string, meta?: any) { this.log("TRAILING", category, msg, meta); }
  public autoOptimize(category: string, msg: string, meta?: any) { this.log("AUTO_OPTIMIZE", category, msg, meta); }

  public exportAsText(): string {
    return this.logs
      .slice()
      .reverse()
      .map((l) => {
        const metaStr = l.metadata ? ` | META: ${JSON.stringify(l.metadata)}` : "";
        return `[${l.timestamp}] [${l.level.padEnd(8)}] [${l.category}] ${l.message}${metaStr}`;
      })
      .join("\n");
  }
}

export const botLogger = new BotLogger();

export function sendTerminalLog(category: string, message: string, level: string = "INFO") {
  if (typeof window === "undefined") return;
  fetch("/api/terminal-log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ level, category, message }),
  }).catch(() => {});
}
