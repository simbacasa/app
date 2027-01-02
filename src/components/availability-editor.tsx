"use client";

import { useState } from "react";
import { fromDayNumber, todayInBerlin } from "@/lib/dates";
import { periodsOverlap, type DatedPeriod } from "@/lib/availability";
import { AvailabilityPeriod } from "./stay-end-field";
import { RetroError } from "./v6/retro-error";

/** Retained for calendar consumers which work with enumerated days. */
export function availabilityRange(from: number, to: number): number[] {
  const start = Math.min(from, to);
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, index) => start + index);
}

export function AvailabilityEditor({ periods, onChange, existing, de = false }: {
  periods: DatedPeriod[];
  onChange: (periods: DatedPeriod[]) => void;
  existing?: boolean;
  de?: boolean;
}) {
  const [keys, setKeys] = useState<string[]>([]);
  const current = periods.length ? periods : [{ start: "", end: "" }];
  const today = fromDayNumber(todayInBerlin(new Date()));
  const complete = (period: DatedPeriod) => Boolean(period.start && period.end && period.start < period.end);
  function update(index: number, next: DatedPeriod) {
    onChange(current.map((period, i) => i === index ? next : period));
  }
  return <div className="space-y-3">
    {current.map((period, index) => <fieldset key={keys[index] ?? String(index)} className={index > 0 ? "space-y-2 border-t border-line pt-3" : "space-y-2"}>
      {current.length > 1 && <legend className="label">{de ? "Zeitraum" : "Period"} {index + 1}</legend>}
      <AvailabilityPeriod period={period} min={existing ? undefined : today} de={de}
        onChange={value => update(index, value)} />
      {current.length > 1 && <button type="button" className="v6-link action-text min-h-11"
        onClick={() => {
          setKeys(current.map((_, i) => keys[i] ?? String(i)).filter((_, i) => i !== index));
          onChange(current.filter((_, i) => i !== index));
        }}>{de ? "Zeitraum entfernen" : "Remove period"}</button>}
    </fieldset>)}
    {periodsOverlap(periods.filter(complete)) && <RetroError>{de ? "Zeiträume dürfen sich nicht überschneiden." : "Availability periods can’t overlap."}</RetroError>}
    <button type="button" className="v6-link action-text min-h-11" disabled={!current.every(complete)}
      onClick={() => {
        setKeys([...current.map((_, i) => keys[i] ?? String(i)), crypto.randomUUID()]);
        onChange([...current, { start: "", end: "" }]);
      }}>{de ? "+ Weiteren Zeitraum hinzufügen" : "+ Add another period"}</button>
  </div>;
}
