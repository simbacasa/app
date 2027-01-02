"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { listingDetailCopy, type ListingLocale } from "@/lib/listing-detail-copy";

const roomForTwo = "(min-width: 640px)";
function subscribe(changed: () => void) {
  const query = matchMedia(roomForTwo);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

export function AvailabilityMonths({ months, locale }: { months: ReactNode[]; locale: ListingLocale }) {
  const two = useSyncExternalStore(subscribe, () => matchMedia(roomForTwo).matches, () => false) && months.length > 1;
  const [chosen, setChosen] = useState(0);
  const copy = listingDetailCopy[locale];
  const last = months.length - (two ? 2 : 1);
  const month = Math.min(chosen, last);
  return (
    <div className="relative">
      {last > 0 && (
        <div className="absolute right-0 top-0 flex gap-2">
          <button type="button" aria-label={copy.previousMonth} disabled={month === 0}
            className="btn btn-secondary min-h-11 min-w-11 px-2" onClick={() => setChosen(month - 1)}>‹</button>
          <button type="button" aria-label={copy.nextMonth} disabled={month === last}
            className="btn btn-secondary min-h-11 min-w-11 px-2" onClick={() => setChosen(month + 1)}>›</button>
        </div>
      )}
      <div className={two ? "grid grid-cols-2 gap-6" : undefined} aria-live="polite">
        <div className="min-w-0">{months[month]}</div>
        {two && <div className="min-w-0">{months[month + 1]}</div>}
      </div>
    </div>
  );
}
