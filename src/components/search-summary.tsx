"use client";

import { useId, useState } from "react";
import { RetroDialog } from "./v6/retro-dialog";
import { SearchForm } from "./search-form";
import { fromDayNumber } from "@/lib/dates";

/**
 * The search, as one line above the results: where, when, who, budget and
 * type, with Edit search opening the Find a home pop-up, filled in. The
 * whole form stretched across a wide screen read as a wall of boxes, and on
 * a phone it pushed the homes below the fold.
 */
export function SearchSummary({
  checkIn, checkOut, guests, place, canFilterSwaps, budget = null, type = null,
}: {
  checkIn: number;
  checkOut: number;
  guests: number;
  /** The city searched, or null for everywhere. */
  place: string | null;
  canFilterSwaps: boolean;
  /** "€1,100/month", or null for any budget. */
  budget?: string | null;
  /** "Entire home", or null for any type. */
  type?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const formId = useId();
  const nights = checkOut - checkIn;

  const short = (day: number) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" })
      .format(new Date(fromDayNumber(day) + "T00:00:00Z"));

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex w-full max-w-3xl items-center gap-3 border border-petrol bg-surface px-4 py-3 text-left shadow-[3px_3px_0_var(--color-line-strong)] hover:border-petrol-deep"
      >
        <SearchIcon />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9375rem] font-medium">
            {place ?? "Everywhere"} · {short(checkIn)} to {short(checkOut)}
          </span>
          <span className="block truncate text-sm text-ink-muted">
            {nights} {nights === 1 ? "night" : "nights"} · {guests} {guests === 1 ? "person" : "people"}
            {" · "}{budget ? `up to ${budget}` : "any budget"}{" · "}{type ?? "any type"}
          </span>
        </span>
        <span className="btn btn-secondary !min-h-10 shrink-0 text-sm">Edit search</span>
      </button>

      {open && (
        <RetroDialog title="Find a home" onClose={() => setOpen(false)} framed compactFrame lockScroll bodyClassName="px-0 text-left"
          footer={<div className="flex justify-end"><button type="submit" form={formId} className="btn btn-primary">Search homes</button></div>}>
          <SearchForm formId={formId} mode="homes" canFilterSwaps={canFilterSwaps} onSearch={() => setOpen(false)} />
        </RetroDialog>
      )}
    </>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
         className="size-4 shrink-0 text-ink-faint" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}

/** The host's filters on Who's looking, as one line; Edit filters opens them in a pop-up. */
export function PeopleSummary({ line1, line2 }: { line1: string; line2: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 border border-petrol bg-surface px-4 py-3 text-left shadow-[3px_3px_0_var(--color-line-strong)] hover:border-petrol-deep"
      >
        <SearchIcon />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9375rem] font-medium">{line1}</span>
          <span className="block truncate text-sm text-ink-muted">{line2}</span>
        </span>
        <span className="btn btn-secondary !min-h-10 shrink-0 text-sm">Edit filters</span>
      </button>
      {open && (
        <RetroDialog title="Who's looking" onClose={() => setOpen(false)} sheet bodyClassName="px-0 pt-2 pb-2 text-left">
          <SearchForm mode="people" onSearch={() => setOpen(false)} />
        </RetroDialog>
      )}
    </>
  );
}
