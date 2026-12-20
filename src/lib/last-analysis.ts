// Remembers the last analysed case in this browser tab so the
// Document Explorer can show it after you leave the Playground.
import { useSyncExternalStore } from "react";
import type { Analysis, CaseInput } from "@/lib/engine/types";

export interface LastAnalysis {
  input: CaseInput;
  analysis: Analysis;
  savedId: string | null;
}

const KEY = "context-war:last-analysis";
const listeners = new Set<() => void>();
let cached: LastAnalysis | null | undefined;

function read(): LastAnalysis | null {
  if (cached !== undefined) return cached;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    cached = raw ? (JSON.parse(raw) as LastAnalysis) : null;
  } catch {
    cached = null;
  }
  return cached;
}

export function setLastAnalysis(value: LastAnalysis | null): void {
  cached = value;
  try {
    if (value) window.sessionStorage.setItem(KEY, JSON.stringify(value));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Storage can be unavailable in private windows. The in-memory copy still works.
  }
  listeners.forEach((listener) => listener());
}

export function useLastAnalysis(): LastAnalysis | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => null,
  );
}
