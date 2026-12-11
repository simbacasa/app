"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { pageScrollRegion } from "@/lib/app-scroll";

function locationKey() {
  const { pathname, search } = window.location;
  return `${pathname}?${new URLSearchParams(search)}`;
}

/** Next handles forward navigation and fragment links. Save the shell's
 * scroll offset on each history entry for browser Back and Forward. */
export function AppScrollRestoration() {
  const pathname = usePathname();
  const search = useSearchParams();
  const key = `${pathname}?${search}`;
  const committedKey = useRef(key);
  const pending = useRef<{ key: string; top: number } | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const settle = useRef(0);
  const positions = useRef(new Map<string, number>());

  function cancelRestore() {
    cancelAnimationFrame(settle.current);
    settle.current = 0;
    pending.current = null;
    observer.current?.disconnect();
    observer.current = null;
  }

  function restore() {
    if (!pending.current || pending.current.key !== committedKey.current) return;
    const region = pageScrollRegion();
    if (region === document.documentElement) return cancelRestore();

    const { top } = pending.current;
    region.scrollTop = top;
    if (Math.abs(region.scrollTop - top) <= 1) {
      // Hydrated components (such as the responsive Noticeboard pager) can
      // still reflow the restored page and trigger browser scroll anchoring.
      if (!settle.current) {
        settle.current = requestAnimationFrame(() => {
          settle.current = requestAnimationFrame(() => {
            settle.current = 0;
            region.scrollTop = top;
            if (Math.abs(region.scrollTop - top) <= 1) cancelRestore();
            else restore();
          });
        });
      }
      return;
    }

    // A streaming page may still be shorter than its saved position.
    const main = region.querySelector("main");
    if (main && !observer.current) {
      observer.current = new ResizeObserver(restore);
      observer.current.observe(main);
    }
  }

  useLayoutEffect(() => {
    committedKey.current = key;
    if (pending.current && pending.current.key !== key && pending.current.key !== locationKey()) cancelRestore();
    // Let the browser and the router finish their own history scroll first.
    const frame = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(frame);
  }, [key]);

  useEffect(() => {
    const scroller = document.getElementById("app-scroll");
    if (!scroller) return;
    let frame = 0;
    let popFrame = 0;

    function save() {
      if (!scroller || pending.current || pageScrollRegion() !== scroller) return;
      const href = location.href;
      const top = scroller.scrollTop;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (href !== location.href || pending.current) return;
        const state = window.history.state;
        const id: string = typeof state?.simbaScrollEntry === "string" ? state.simbaScrollEntry : String(performance.now());
        if (id !== state?.simbaScrollEntry) {
          window.history.replaceState({ ...state, simbaScrollEntry: id }, "");
        }
        // Keep scroll events in memory. Browsers throttle frequent history writes.
        positions.current.set(id, top);
      });
    }

    function onPop(event: PopStateEvent) {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(popFrame);
      cancelRestore();
      const id: unknown = event.state?.simbaScrollEntry;
      const top = typeof id === "string" ? positions.current.get(id) : undefined;
      if (typeof top !== "number") return;
      pending.current = { key: locationKey(), top };
      popFrame = requestAnimationFrame(restore);
    }

    scroller.addEventListener("scroll", save, { passive: true });
    scroller.addEventListener("wheel", cancelRestore, { passive: true });
    scroller.addEventListener("touchstart", cancelRestore, { passive: true });
    scroller.addEventListener("keydown", cancelRestore);
    window.addEventListener("popstate", onPop);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(popFrame);
      cancelRestore();
      scroller.removeEventListener("scroll", save);
      scroller.removeEventListener("wheel", cancelRestore);
      scroller.removeEventListener("touchstart", cancelRestore);
      scroller.removeEventListener("keydown", cancelRestore);
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  return null;
}
