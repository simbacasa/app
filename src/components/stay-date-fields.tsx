"use client";

import { useRef } from "react";
import { RetroError } from "./v6/retro-error";

export type StayDates = { startsOn: string; endsOn: string };
export const datesReady = ({ startsOn, endsOn }: StayDates, endOptional = false) =>
  Boolean(startsOn && (endsOn ? startsOn < endsOn : endOptional));

export function StayDateFields({ value, onChange, endOptional = false, className = "" }: {
  value: StayDates; onChange: (dates: StayDates) => void; endOptional?: boolean; className?: string;
}) {
  return <div className={`grid gap-3 grid-cols-2 ${className}`}>
    <label className="min-w-0"><span className="label">Move-in day</span>
      <input suppressHydrationWarning type="date" max="9999-12-31" className="field" value={value.startsOn}
        onChange={event => onChange({ ...value, startsOn: event.target.value })} />
    </label>
    <label className="min-w-0"><span className="label">Move-out day</span>
      <input suppressHydrationWarning type="date" min={value.startsOn} max="9999-12-31" className="field" value={value.endsOn}
        onChange={event => onChange({ ...value, endsOn: event.target.value })} />
    </label>
    {endOptional && !value.endsOn && <p className="col-span-2 -mt-1 text-sm text-ink-muted">Not sure yet? Add the move-out day later.</p>}
    {value.startsOn && value.endsOn && value.startsOn >= value.endsOn
      && <RetroError className="col-span-2">Choose a move-out day after the move-in day.</RetroError>}
  </div>;
}

export const NO_DATES: StayDates = { startsOn: "", endsOn: "" };

/** A stay in one go, or in several parts at the same home. They are confirmed together and count as one stay. */
export function StayPeriodFields({ value, onChange, endOptional, className = "" }: {
  value: StayDates[]; onChange: (periods: StayDates[]) => void; endOptional?: boolean; className?: string;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  return <div ref={wrapper} className={className}>
    {value.map((dates, index) => <div key={index} role={value.length > 1 ? "group" : undefined} aria-label={value.length > 1 ? `Dates ${index + 1}` : undefined}
      className={index ? "mt-3 border-t border-line pt-1" : ""}>
      {value.length > 1 && <div className="flex min-h-11 items-center justify-between">
        <p className="text-sm font-medium text-petrol">{index ? "Other dates" : "First dates"}</p>
        {index > 0 && <button type="button" className="v6-link action-text min-h-11 px-2 text-sm" aria-label={`Remove dates ${index + 1}`} onClick={() => {
          onChange(value.filter((_, position) => position !== index));
          wrapper.current?.querySelector<HTMLElement>("[data-add-dates]")?.focus({ preventScroll: true });
        }}>Remove</button>}
      </div>}
      <StayDateFields value={dates} endOptional={endOptional} onChange={next => onChange(value.map((old, position) => position === index ? next : old))} />
    </div>)}
    <button type="button" data-add-dates className="v6-link action-text mt-1 min-h-11 text-sm" onClick={() => onChange([...value, NO_DATES])}>+ Add other dates</button>
    <p className="text-sm text-ink-muted">{value.length > 1 ? "All dates are confirmed together. You each write one review after the last dates."
      : "Optional. For a stay with a break in between."}</p>
  </div>;
}
