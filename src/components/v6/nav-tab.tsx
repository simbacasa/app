"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Lets a page say which bottom-nav tab it belongs to when the path alone
 * can't tell, e.g. a listing is "Explore" for a visitor but "My Posts" for
 * its owner. The page renders <NavTab tab="…" />; the nav reads it.
 */
export type Tab = "explore" | "post" | "my-posts" | "profile";

const EVENT = "simba:navtab";
let current: Tab | null = null;

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function useNavTabOverride(): Tab | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

export function NavTab({ tab }: { tab: Tab }) {
  useEffect(() => {
    current = tab;
    window.dispatchEvent(new Event(EVENT));
    return () => {
      current = null;
      window.dispatchEvent(new Event(EVENT));
    };
  }, [tab]);
  return null;
}
