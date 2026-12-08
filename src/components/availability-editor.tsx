"use client";

import { useMemo, useState } from "react";
import { DateRangeCalendar } from "./date-range-calendar";
import { fromDayNumber, toDayNumber } from "@/lib/dates";

const MONTHS_AVAILABLE = 6;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The single selected range, inclusive at both ends. */
export function availabilityRange(from: number, to: number): number[] {
  const start = Math.min(from, to);
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => start + index);
}

export function AvailabilityEditor({ days, onChange }: {
  days: number[];
  onChange: (days: number[]) => void;
}) {
  const [draft, setDraft] = useState({ start: "", end: "" });

  const today = useMemo(() => {
    const now = new Date();
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86_400_000;
  }, []);

  const currentDate = new Date(today * 86_400_000);
  const firstAllowed = fromDayNumber(today);
  const lastAllowed = new Date(Date.UTC(
    currentDate.getUTCFullYear(), currentDate.getUTCMonth() + MONTHS_AVAILABLE, 0,
  )).toISOString().slice(0, 10);
  const start = days.length ? fromDayNumber(Math.min(...days)) : draft.start;
  const end = days.length ? fromDayNumber(Math.max(...days)) : draft.end;

  function commitRange(from: number, to: number) {
    onChange(availabilityRange(from, to));
    setDraft({ start: "", end: "" });
  }

  function editDates(nextStart: string, nextEnd: string) {
    if (ISO_DAY.test(nextStart) && ISO_DAY.test(nextEnd) &&
        nextStart >= firstAllowed && nextEnd <= lastAllowed && nextStart <= nextEnd) {
      commitRange(toDayNumber(nextStart), toDayNumber(nextEnd));
    } else {
      setDraft({ start: nextStart, end: nextEnd });
      onChange([]);
    }
  }

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="min-w-0">
          <span className="label">First available day</span>
          <input suppressHydrationWarning type="date" className="field" required
                 min={firstAllowed} max={lastAllowed} value={start}
                 onInput={(event) => editDates(event.currentTarget.value, end)} />
        </label>
        <label className="min-w-0">
          <span className="label">Last available day</span>
          <input suppressHydrationWarning type="date" className="field" required
                 min={start || firstAllowed} max={lastAllowed} value={end}
                 onInput={(event) => editDates(start, event.currentTarget.value)} />
        </label>
      </div>
      <DateRangeCalendar firstDay={today} lastDay={toDayNumber(lastAllowed)}
                         startDay={days.length ? Math.min(...days) : null}
                         endDay={days.length ? Math.max(...days) : null} onSelect={commitRange} />

    </div>
  );
}
