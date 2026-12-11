"use client";

import { orderDateInputs } from "@/lib/dates";
import { useMemo, useState } from "react";
import { DateRangeCalendar } from "./date-range-calendar";
import { blocksToDays, daysToBlocks } from "@/lib/availability";
import { listingDateLimit } from "@/lib/listing-rules";
import { formatRange, fromDayNumber, todayInBerlin, toDayNumber } from "@/lib/dates";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The single selected range, inclusive at both ends. */
export function availabilityRange(from: number, to: number): number[] {
  const start = Math.min(from, to);
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => start + index);
}

function AvailabilityRangeEditor({ days, onChange }: {
  days: number[];
  onChange: (days: number[]) => void;
}) {
  const [draft, setDraft] = useState({ start: "", end: "" });

  const now = useMemo(() => new Date(), []);
  const today = todayInBerlin(now);
  const firstAllowed = fromDayNumber(today);
  const lastAllowed = listingDateLimit(now);
  const start = days.length ? fromDayNumber(Math.min(...days)) : draft.start;
  const end = days.length ? fromDayNumber(Math.max(...days)) : draft.end;

  function commitRange(from: number, to: number) {
    onChange(availabilityRange(from, to));
    setDraft({ start: "", end: "" });
  }

  function editDates(nextStart: string, nextEnd: string) {
    [nextStart, nextEnd] = orderDateInputs(nextStart, nextEnd);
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
          <input suppressHydrationWarning type="date" className="field"
                 min={firstAllowed} max={lastAllowed} value={start}
                 onInput={(event) => editDates(event.currentTarget.value, end)} />
        </label>
        <label className="min-w-0">
          <span className="label">Last available day</span>
          <input suppressHydrationWarning type="date" className="field"
                 min={firstAllowed} max={lastAllowed} value={end}
                 onInput={(event) => editDates(start, event.currentTarget.value)} />
        </label>
      </div>
      <DateRangeCalendar firstDay={today} lastDay={toDayNumber(lastAllowed)}
                         startDay={days.length ? Math.min(...days) : null}
                         endDay={days.length ? Math.max(...days) : null} onSelect={commitRange} />

    </div>
  );
}

export function AvailabilityEditor({ days, onChange }: {
  days: number[];
  onChange: (days: number[]) => void;
}) {
  const ranges = daysToBlocks(days);
  const [editing, setEditing] = useState<number | null>(null);
  const [selection, setSelection] = useState<number[]>([]);
  const active = editing !== null || ranges.length === 0;

  function select(index: number) {
    const range = ranges[index];
    setSelection(range ? blocksToDays([{ startDay: toDayNumber(range.start), endDay: toDayNumber(range.end) }]) : []);
    setEditing(index);
  }

  function save() {
    const retained = ranges.filter((_, index) => index !== editing);
    const retainedDays = blocksToDays(retained.map(({ start, end }) => ({
      startDay: toDayNumber(start), endDay: toDayNumber(end),
    })));
    onChange([...new Set([...retainedDays, ...selection])].sort((a, b) => a - b));
    setEditing(null);
    setSelection([]);
  }

  return (
    <div className="space-y-3">
      {ranges.length > 0 && <ul className="space-y-2" aria-label="Availability periods">
        {ranges.map(({ start, end }, index) => (
          <li key={start} className="flex flex-wrap items-center justify-between gap-2">
            <span>{formatRange(toDayNumber(start), toDayNumber(end) - 1)}</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => select(index)}>Edit period</button>
              <button type="button" className="btn btn-secondary" onClick={() => {
                onChange(days.filter(day => day < toDayNumber(start) || day >= toDayNumber(end)));
                setEditing(null);
                setSelection([]);
              }}>Remove period</button>
            </div>
          </li>
        ))}
      </ul>}
      {active ? <>
        <AvailabilityRangeEditor key={editing ?? "first"} days={selection} onChange={setSelection} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={!selection.length} onClick={save}>Save period</button>
          {ranges.length > 0 && <button type="button" className="btn btn-secondary" onClick={() => {
            setEditing(null);
            setSelection([]);
          }}>Cancel</button>}
        </div>
      </> : <button type="button" className="btn btn-secondary" onClick={() => select(ranges.length)}>+ Add another period</button>}
    </div>
  );
}
