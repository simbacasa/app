"use client";

import { useRouter } from "next/navigation";
import { BackChevron, backLinkClass } from "./back-link";

/**
 * "Back" that goes where you came from: the previous page when it was on
 * SimbaCasa, otherwise `fallback`. A real link underneath, so it works
 * before JavaScript loads and opens in a new tab like any link.
 */
export function HistoryBack({ fallback = "/", children = "Back" }: { fallback?: string; children?: string }) {
  const router = useRouter();
  return (
    <a href={fallback} className={backLinkClass}
       onClick={(e) => {
         if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
         if (!previousIsOurs()) return;
         e.preventDefault();
         router.back();
       }}>
      <BackChevron />{children}
    </a>
  );
}

/** Was the page before this one on SimbaCasa? Navigation API where there is one, else the referrer. */
function previousIsOurs(): boolean {
  const nav = (window as unknown as { navigation?: {
    currentEntry?: { index: number } | null; entries(): { url: string | null }[];
  } }).navigation;
  if (nav?.currentEntry) {
    const prev = nav.entries()[nav.currentEntry.index - 1];
    return Boolean(prev?.url?.startsWith(window.location.origin));
  }
  return document.referrer.startsWith(window.location.origin) && window.history.length > 1;
}
