export function safeGet<T = string>(key: string, defaultValue?: T): T | null {
  if (typeof window === "undefined") return defaultValue ?? null;
  try {
    const item = localStorage.getItem(key);
    if (item === null) return defaultValue ?? null;
    try {
      return JSON.parse(item);
    } catch {
      return item as unknown as T;
    }
  } catch {
    return defaultValue ?? null;
  }
}

export function safeSet(key: string, value: any): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = typeof value === "string" ? value : JSON.stringify(value);
    localStorage.setItem(key, serialized);
  } catch (err) {
    console.warn(`[storage] Failed to set ${key}:`, err);
  }
}

export function safeRemove(key: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch (err) {
    console.warn(`[storage] Failed to remove ${key}:`, err);
  }
}

export function safeSessionGet<T = string>(key: string, defaultValue?: T): T | null {
  if (typeof window === "undefined") return defaultValue ?? null;
  try {
    const item = sessionStorage.getItem(key);
    if (item === null) return defaultValue ?? null;
    try {
      return JSON.parse(item);
    } catch {
      return item as unknown as T;
    }
  } catch {
    return defaultValue ?? null;
  }
}

export function safeSessionSet(key: string, value: any): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = typeof value === "string" ? value : JSON.stringify(value);
    sessionStorage.setItem(key, serialized);
  } catch (err) {
    console.warn(`[storage] Failed to set session ${key}:`, err);
  }
}
