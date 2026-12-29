"use client";

import { useSyncExternalStore } from "react";

/** The invitation someone opened, so looking around doesn't lose it. Only the code, only until the tab closes. */
const KEY = "simbacasa:invitation";
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(listener => listener());

export function keptInvitation(): string | null {
  try { return sessionStorage.getItem(KEY); } catch { return null; }
}

export function keepInvitation(code: string) {
  if (keptInvitation() === code) return;
  try { sessionStorage.setItem(KEY, code); } catch { /* The invite link still works. */ }
  changed();
}

/** With a code, only that invitation is forgotten. */
export function dropInvitation(code?: string) {
  const kept = keptInvitation();
  if (!kept || (code && kept !== code)) return;
  try { sessionStorage.removeItem(KEY); } catch { /* Storage is optional. */ }
  changed();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useKeptInvitation() {
  return useSyncExternalStore(subscribe, keptInvitation, () => null);
}
