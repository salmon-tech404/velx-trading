export function getPnlColors(pnl: number, _dark?: boolean) {
  if (pnl > 0) {
    return { text: "text-emerald-500", bg: "bg-emerald-500/10", border: "border-emerald-500/20", color: "#10b981" };
  }
  if (pnl < 0) {
    return { text: "text-rose-500", bg: "bg-rose-500/10", border: "border-rose-500/20", color: "#ef4444" };
  }
  return { text: "text-muted-foreground", bg: "bg-muted", border: "border-border", color: "#94a3b8" };
}
