const memoryStore = new Map<string, string>();

function hasLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  } catch {
    return false;
  }
}

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = hasLocalStorage()
      ? window.localStorage.getItem(key)
      : memoryStore.get(key) ?? null;
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write<T>(key: string, value: T): void {
  try {
    const serialized = JSON.stringify(value);
    if (hasLocalStorage()) {
      window.localStorage.setItem(key, serialized);
    } else {
      memoryStore.set(key, serialized);
    }
  } catch {
    // Quota or private browsing fallback
    memoryStore.set(key, JSON.stringify(value));
  }
}

export function removeKey(key: string): void {
  try {
    if (hasLocalStorage()) {
      window.localStorage.removeItem(key);
    }
    memoryStore.delete(key);
  } catch {
    memoryStore.delete(key);
  }
}

/**
 * One-time purge of legacy browser-database keys. Everything those keys held
 * is served by the backend database now; PII (orders, session metadata) must
 * not linger in localStorage.
 */
const LEGACY_KEYS = [
  "mc_users_v2",
  "mc_session_v2",
  "mc_orders_v2",
  "mc_appointments_v1",
  "mc_bundles_v2",
  "mc_browser_db_hospitals_v1",
  "mc_browser_db_doctors_v1",
  "mc_browser_db_medicines_v1",
  "mc_browser_db_kb_v1",
  "mc_browser_db_costs_v1",
];

export function purgeLegacyBrowserDb(): void {
  for (const key of LEGACY_KEYS) {
    removeKey(key);
  }
}
