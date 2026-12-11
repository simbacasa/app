"use client";

import { useState, type ReactNode } from "react";
import { listingDetailCopy, type ListingLocale } from "@/lib/listing-detail-copy";

export function AvailabilityMonths({ months, locale }: { months: ReactNode[]; locale: ListingLocale }) {
  const [month, setMonth] = useState(0);
  const copy = listingDetailCopy[locale];
  return (
    <>
      {months.length > 1 && (
        <div className="mb-2 flex justify-between gap-2">
          <button type="button" aria-label={copy.previousMonth} disabled={month === 0}
            className="btn btn-secondary min-h-11 min-w-11 px-2" onClick={() => setMonth(month - 1)}>‹</button>
          <button type="button" aria-label={copy.nextMonth} disabled={month >= months.length - 1}
            className="btn btn-secondary min-h-11 min-w-11 px-2" onClick={() => setMonth(month + 1)}>›</button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-live="polite">
        <div className="min-w-0">{months[month]}</div>
        {months[month + 1] && <div className="hidden min-w-0 sm:block">{months[month + 1]}</div>}
      </div>
    </>
  );
}
