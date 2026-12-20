/** Storage adapter for Supabase Auth. On normal hosted sites this uses browser localStorage. */
export interface SupabaseAuthStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

/** Return localStorage when available; some privacy modes disable it. */
export function safeAuthStorage(): SupabaseAuthStorage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const storage = window.localStorage;
    storage.getItem("__context_war_storage_probe__");
    return storage;
  } catch {
    return undefined;
  }
}
