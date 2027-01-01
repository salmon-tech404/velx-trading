import { useState, useEffect } from "react";
import { safeGet, safeSet } from "@/lib/storage";

type ThemeListener = (dark: boolean) => void;
const listeners = new Set<ThemeListener>();

export function publishThemeChange(dark?: boolean) {
  const isDark = dark ?? (safeGet("qa-theme") === "dark");
  safeSet("qa-theme", isDark ? "dark" : "light");
  listeners.forEach((fn) => fn(isDark));
}

export function useThemeDark(): boolean {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const stored = safeGet("qa-theme");
    if (stored) return stored === "dark";
    return document.documentElement.classList.contains("dark") || window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    const handler: ThemeListener = (newDark) => setDark(newDark);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  return dark;
}
