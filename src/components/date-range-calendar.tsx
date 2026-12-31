"use client";

import type { Block } from "@/lib/matching";
import { useEffect, useRef, useState } from "react";
import { calendarMonth, formatDay, fromDayNumber, nightsBetween, toDayNumber } from "@/lib/dates";

const arrowOffsets: Partial<Record<string, number>> = {
  ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
};

export function DateRangeCalendar({
  firstDay, lastDay, startDay, endDay, onSelect, locale = "en", openPeriods, inline = false, onStart,
}: {
  firstDay: number;
  lastDay: number;
  startDay: number | null;
  endDay: number | null;
  locale?: "en" | "de";
  openPeriods?: readonly Block[];
  inline?: boolean;
  onSelect: (start: number, end: number) => void;
  /** The first day alone already counts, for a stay without an end date. */
  onStart?: (day: number) => void;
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

  const month = calendarMonth(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + monthOffset, locale);
  const de = locale === "de";
  const duration = startDay !== null && endDay !== null ? nightsBetween(startDay, endDay) : 0;

  function commitRange(from: number, to: number) {
    if (from === to) return;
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
    function cancel() {
      if (!drag.current) return;
      drag.current = null;
      setAnchor(null);
      setHover(null);
    }
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", cancel);
    };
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
      onStart?.(day);
      return;
    }
    commitRange(anchor, day);
  }

  const preview = anchor !== null && hover !== null
    ? [Math.min(anchor, hover), Math.max(anchor, hover)] as const
    : null;

  const calendar = (
    <>
      <p className="mb-3 text-xs text-ink-faint" aria-live="polite">
        {anchor === null
          ? de ? "Wähle zwei Tage oder ziehe über den Zeitraum." : "Select two dates or drag across the dates."
          : onStart ? de ? "Wähle den letzten Tag oder lass ihn offen." : "Now select the last day, or leave it open."
          : de ? "Wähle das andere Ende des Zeitraums." : "Select the other end of the range."}
        {duration > 0 && (
          <span className="mt-1 block font-medium">
            {duration} {de ? duration === 1 ? "Nacht" : "Nächte" : duration === 1 ? "night" : "nights"}
          </span>
        )}
      </p>
      <div className="mb-3 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        <button type="button" className="btn btn-secondary !px-3" aria-label={de ? "Vorheriger Monat" : "Previous month"}
                disabled={monthOffset === 0} onClick={() => changeMonth(monthOffset - 1)}>
          <span aria-hidden>←</span>
        </button>
        <p aria-live="polite" className="text-center text-sm font-medium">{month.label}</p>
        <button type="button" className="btn btn-secondary !px-3" aria-label={de ? "Nächster Monat" : "Next month"}
                disabled={monthOffset === lastMonthOffset} onClick={() => changeMonth(monthOffset + 1)}>
          <span aria-hidden>→</span>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center select-none"
           onPointerLeave={() => { if (!drag.current && anchor === null) setHover(null); }}>
        {month.weekdays.map((d, i) => (
          <span key={i} className="text-xs text-ink-faint pb-1">{d}</span>
        ))}
        {month.days.map((day, i) => {
          if (day === null) return <span key={i} />;
          const past = day < firstDay || day > lastDay;
          const isAvailable = startDay !== null && endDay !== null && day >= startDay && day <= endDay;
          const endpoint = day === startDay || day === endDay;
          const open = openPeriods?.some((block) => day >= block.startDay && day < block.endDay);
          const inPreview = preview !== null && day >= preview[0] && day <= preview[1];
          return (
            <button
              key={i}
              type="button"
              disabled={past}
              data-calendar-day={day}
              onKeyDown={(event) => {
                const offset = arrowOffsets[event.key];
                if (offset === undefined) return;
                event.preventDefault();
                const targetDay = day + offset;
                if (targetDay < firstDay || targetDay > lastDay) return;
                const grid = event.currentTarget.parentElement;
                grid?.querySelector<HTMLButtonElement>(`[data-calendar-day="${targetDay}"]`)?.focus();
                if (anchor !== null && month.days.includes(targetDay)) setHover(targetDay);
              }}
              onPointerDown={(e) => pointerDown(e, day)}
              onPointerEnter={() => pointerEnter(day)}
              onClick={() => { if (!drag.current && !justDragged.current) click(day); }}
              aria-pressed={isAvailable}
              aria-label={`${formatDay(day, locale)}${open ? de ? ", verfügbar" : ", available" : ""}`}
              className={[
                "min-h-11 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px]",
                past ? "text-ink-faint/40 cursor-not-allowed"
                : inPreview || endpoint ? "bg-accent text-white font-medium"
                : isAvailable ? "bg-accent-soft text-accent-ink font-medium hover:brightness-95"
                : open ? "border-b border-accent text-accent-ink hover:bg-accent-soft"
                : "hover:bg-paper text-ink-soft",
              ].join(" ")}
            >
              {new Date(fromDayNumber(day) + "T00:00:00Z").getUTCDate()}
            </button>
        );
      })}
      </div>
    </>
  );

  return inline ? calendar : (
    <details className="mt-3">
      <summary className="v6-link cursor-pointer py-2 text-sm">{de ? "Termine im Kalender auswählen" : "Choose dates on the calendar"}</summary>
      {calendar}
    </details>
  );
}

export function StayDateCalendar({ today, checkIn, checkOut, onSelect, onStart, locale, inline }: {
  inline?: boolean;
  today: string;
  checkIn: string;
  checkOut: string;
  locale?: "en" | "de";
  onSelect: (checkIn: string, checkOut: string) => void;
  onStart?: (checkIn: string) => void;
}) {
  function dayOrNull(date: string) {
    try { return toDayNumber(date); } catch { return null; }
  }

  return (
    <DateRangeCalendar firstDay={toDayNumber(today)} lastDay={toDayNumber("9999-12-31")}
                       startDay={dayOrNull(checkIn)} endDay={dayOrNull(checkOut)} locale={locale} inline={inline}
                       onStart={onStart && (day => onStart(fromDayNumber(day)))}
                       onSelect={(start, end) => onSelect(fromDayNumber(start), fromDayNumber(end))} />
  );
}
