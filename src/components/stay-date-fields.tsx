"use client";

import { RetroError } from "./v6/retro-error";

export type StayDates = { startsOn: string; endsOn: string };
export const datesReady = ({ startsOn, endsOn }: StayDates, endOptional = false) =>
  Boolean(startsOn && (endsOn ? startsOn < endsOn : endOptional));

export function StayDateFields({ value, onChange, endOptional = false, className = "" }: {
  value: StayDates; onChange: (dates: StayDates) => void; endOptional?: boolean; className?: string;
}) {
  return <div className={`grid gap-3 sm:grid-cols-2 ${className}`}>
    <label className="min-w-0"><span className="label">Move-in day</span>
      <input suppressHydrationWarning type="date" max="9999-12-31" className="field" value={value.startsOn}
        onChange={event => onChange({ ...value, startsOn: event.target.value })} />
    </label>
    <label className="min-w-0"><span className="label">Move-out day{endOptional && " (optional)"}</span>
      <input suppressHydrationWarning type="date" min={value.startsOn} max="9999-12-31" className="field" value={value.endsOn}
        onChange={event => onChange({ ...value, endsOn: event.target.value })} />
    </label>
    {value.startsOn && value.endsOn && value.startsOn >= value.endsOn
      && <RetroError className="sm:col-span-2">Choose a move-out day after the move-in day.</RetroError>}
  </div>;
}
