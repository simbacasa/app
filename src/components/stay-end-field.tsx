"use client";

import { useId, useState, type ReactNode } from "react";
import { stayEnd, stayUnits, type DatedPeriod, type StayUnit } from "@/lib/availability";

const germanUnits = { days: "Tage", weeks: "Wochen", months: "Monate", years: "Jahre" };

export function AvailabilityPeriod({ period, onChange, startId, endId, min, de = false, startHint, endHint, specificOnly = false }: {
  period: DatedPeriod;
  onChange: (period: DatedPeriod) => void;
  startId?: string;
  endId?: string;
  min?: string;
  de?: boolean;
  startHint?: ReactNode;
  endHint?: ReactNode;
  specificOnly?: boolean;
}) {
  const name = useId();
  const [length, setLength] = useState<{ count: string; unit: StayUnit; start: string; end: string } | null>(null);
  const byLength = !specificOnly && length !== null && period.start === length.start && period.end === length.end;

  function applyLength(start: string, count: string, unit: StayUnit) {
    const end = stayEnd(start, Number(count), unit);
    setLength({ count, unit, start, end });
    onChange({ start, end });
  }

  return <div className="space-y-3">
    {!specificOnly && <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
      <legend className="sr-only">{de ? "Art der Verfügbarkeit" : "Availability type"}</legend>
      <label className="inline-flex min-h-8 items-center gap-2 text-sm">
        <input type="radio" name={name} checked={!byLength} onChange={() => setLength(null)} />
        {de ? "Feste Daten" : "Specific dates"}
      </label>
      <label className="inline-flex min-h-8 items-center gap-2 text-sm">
        <input type="radio" name={name} checked={byLength} onChange={() => {
          const count = period.start && period.end
            ? String(Math.round((Date.parse(period.end) - Date.parse(period.start)) / 86_400_000)) : "";
          applyLength(period.start, count, count ? "days" : "weeks");
        }} />
        {de ? "Bestimmte Dauer" : "A certain length of time"}
      </label>
    </fieldset>}
    <div className={`grid gap-3 ${byLength ? "min-[480px]:grid-cols-2" : "min-[380px]:grid-cols-2"}`}>
      <div className="min-w-0">
        <label className="label" htmlFor={startId ?? `${name}-start`}>{de ? "Einzug" : "Move in"}</label>
        {startHint}
        <input id={startId ?? `${name}-start`} type="date" className="field min-w-0" min={min} max="9999-12-31" required
          value={period.start} onInput={event => {
            const start = event.currentTarget.value;
            if (byLength) applyLength(start, length.count, length.unit);
            else onChange({ ...period, start });
          }} />
      </div>
      <div className="min-w-0">
        <label className="label" htmlFor={endId ?? `${name}-end`}>
          {byLength ? (de ? "Aufenthaltsdauer" : "Length of stay") : (de ? "Auszug" : "Move out")}
        </label>
        {endHint}
        {byLength ? <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-1">
          <input id={endId ?? `${name}-end`} type="number" min={1} step={1} required inputMode="numeric"
            className="field min-w-0" value={length.count}
            onChange={event => applyLength(period.start, event.target.value, length.unit)} />
          <select className="field min-w-0" aria-label={de ? "Zeiteinheit" : "Duration unit"} value={length.unit}
            onChange={event => applyLength(period.start, length.count, event.target.value as StayUnit)}>
            {stayUnits.map(unit => <option value={unit} key={unit}>{de ? germanUnits[unit] : unit}</option>)}
          </select>
        </div> : <input id={endId ?? `${name}-end`} type="date" className="field min-w-0" required
          min={period.start || min} max="9999-12-31" value={period.end}
          onInput={event => onChange({ ...period, end: event.currentTarget.value })} />}
      </div>
    </div>
  </div>;
}
