"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const TICK_MS = 5_000;
const QUICK_TICKS = 12;
const SLOW_EVERY = 6;

/**
 * For pages waiting on something that happens elsewhere, such as an email confirmed in another tab.
 * Reloads the page's data when someone comes back to the tab, every 5 seconds for the first minute
 * and every 30 seconds after that. A hidden tab doesn't check.
 */
export function useKeepChecking(waiting: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!waiting) return;
    let ticks = 0;
    const timer = setInterval(() => {
      if (document.hidden) return;
      ticks += 1;
      if (ticks <= QUICK_TICKS || ticks % SLOW_EVERY === 0) router.refresh();
    }, TICK_MS);
    const returned = () => {
      if (document.hidden) return;
      ticks = 0;
      router.refresh();
    };
    document.addEventListener("visibilitychange", returned);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", returned);
    };
  }, [router, waiting]);
}
