"use client";

import { useEffect, useRef, useState } from "react";
import { fromDayNumber, toDayNumber } from "@/lib/dates";

export function DateRangeCalendar({
  firstDay, lastDay, startDay, endDay, onSelect,
}: {
  firstDay: number;
  lastDay: number;
  startDay: number | null;
  endDay: number | null;
  onSelect: (start: number, end: number) => void;
}) {
  // The first day of a range in progress (from a click, or a drag's start).
  const [anchor, setAnchor] = useState<number | null>(null);
  // The day under the pointer, to preview the range before it's committed.
  const [hover, setHover] = useState<number | null>(null);
  const firstMonth = new Date(firstDay * 86_400_000);
  const lastMonth = new Date(lastDay * 86_400_000);
  const offsetOf = (date: Date) => (date.getUTCFullYear() - firstMonth.getUTCFullYear()) * 12
    + date.getUTCMonth() - firstMonth.getUTCMonth();
  const lastMonthOffset = offsetOf(lastMonth);
  const [monthOffset, setMonthOffset] = useState(() =>
    Math.min(lastMonthOffset, Math.max(0, offsetOf(new Date((startDay ?? firstDay) * 86_400_000)))),
  );
  const drag = useRef<{ start: number; moved: boolean } | null>(null);
  // A drag released on a day also fires that day's click: swallow it.
  const justDragged = useRef(false);

  const month = monthGrid(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + monthOffset);

  function commitRange(from: number, to: number) {
    onSelect(Math.min(from, to), Math.max(from, to));
    setAnchor(null);
  }

  function changeMonth(offset: number) {
    setMonthOffset(offset);
    setHover(anchor);
  }

  // Latest values for the window listener below.
  const latest = useRef({ commitRange, hover });
  latest.current = { commitRange, hover };

  // A drag can end anywhere, even outside the calendar.
  useEffect(() => {
    function end() {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      if (!d.moved) return; // a plain click: handled as click-then-click
      justDragged.current = true;
      setTimeout(() => { justDragged.current = false; }, 0);
      const { commitRange, hover } = latest.current;
      commitRange(d.start, hover ?? d.start);
    }
    window.addEventListener("pointerup", end);
    return () => window.removeEventListener("pointerup", end);
  }, []);

  function pointerDown(e: React.PointerEvent, day: number) {
    if (day < firstDay || day > lastDay || e.pointerType === "touch" || e.button !== 0) return;
    e.preventDefault(); // no text selection while dragging
    drag.current = { start: day, moved: false };
    setHover(day);
  }

  function pointerEnter(day: number) {
    if (day < firstDay || day > lastDay) return;
    setHover(day);
    const d = drag.current;
    if (d && day !== d.start && !d.moved) {
      d.moved = true;
      setAnchor(d.start);
    }
  }

  function click(day: number) {
    if (day < firstDay || day > lastDay) return;
    if (anchor === null) {
      setAnchor(day);
      setHover(day);
      return;
    }
    commitRange(anchor, day);
  }

  const preview = anchor !== null && hover !== null
    ? [Math.min(anchor, hover), Math.max(anchor, hover)] as const
    : null;

  return (
    <details className="mt-3">
      <summary className="v6-link cursor-pointer py-2 text-sm">Choose dates on the calendar</summary>
      <p className="mb-3 text-xs text-ink-faint">
        {anchor === null
          ? "Select the first and last day or drag across the dates."
          : `From ${fromDayNumber(anchor)}. Now ${drag.current ? "let go on" : "select"} the last day.`}
      </p>
      <div className="mb-3 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        <button type="button" className="btn btn-secondary !px-3" aria-label="Previous month"
                disabled={monthOffset === 0} onClick={() => changeMonth(monthOffset - 1)}>
          <span aria-hidden>←</span>
        </button>
        <p aria-live="polite" className="text-center text-sm font-medium">{month.label}</p>
        <button type="button" className="btn btn-secondary !px-3" aria-label="Next month"
                disabled={monthOffset === lastMonthOffset} onClick={() => changeMonth(monthOffset + 1)}>
          <span aria-hidden>→</span>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center select-none"
           onPointerLeave={() => { if (!drag.current && anchor === null) setHover(null); }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="text-[10px] text-ink-faint pb-1">{d}</span>
        ))}
        {month.days.map((day, i) => {
          if (day === null) return <span key={i} />;
          const past = day < firstDay || day > lastDay;
          const isAvailable = startDay !== null && endDay !== null && day >= startDay && day <= endDay;
          const inPreview = preview !== null && day >= preview[0] && day <= preview[1];
          return (
            <button
              key={i}
              type="button"
              disabled={past}
              onPointerDown={(e) => pointerDown(e, day)}
              onPointerEnter={() => pointerEnter(day)}
              onClick={() => { if (!drag.current && !justDragged.current) click(day); }}
              aria-pressed={isAvailable}
              aria-label={`${fromDayNumber(day)}${isAvailable ? ", available" : ""}`}
              className={[
                "text-xs py-1 rounded transition-colors",
                past ? "text-ink-faint/40 cursor-not-allowed"
                : inPreview ? "bg-accent text-white font-medium"
                : isAvailable ? "bg-accent-soft text-accent-ink font-medium hover:brightness-95"
                : "hover:bg-paper text-ink-soft",
              ].join(" ")}
            >
              {new Date(fromDayNumber(day) + "T00:00:00Z").getUTCDate()}
            </button>
        );
      })}
    </div>

  </details>
  );
}

export function StayDateCalendar({ today, checkIn, checkOut, onSelect }: {
  today: string;
  checkIn: string;
  checkOut: string;
  onSelect: (checkIn: string, checkOut: string) => void;
}) {
  function dayOrNull(date: string) {
    try { return toDayNumber(date); } catch { return null; }
  }

  return (
    <DateRangeCalendar firstDay={toDayNumber(today)} lastDay={toDayNumber("9999-12-31")}
                       startDay={dayOrNull(checkIn)} endDay={dayOrNull(checkOut)}
                       onSelect={(start, end) => onSelect(fromDayNumber(start), fromDayNumber(end))} />
  );
}

function monthGrid(year: number, monthIndex: number) {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const label = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", month: "long", year: "numeric",
  }).format(first);
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const leading = (first.getUTCDay() + 6) % 7;

  const days: (number | null)[] = Array(leading).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(Date.UTC(year, monthIndex, d) / 86_400_000);
  }
  return { label, days };
}
