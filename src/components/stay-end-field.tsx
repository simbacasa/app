"use client";

import { useId, type ReactNode } from "react";
import type { DatedPeriod } from "@/lib/availability";

export function AvailabilityPeriod({ period, onChange, startId, endId, min, de = false, startHint, endHint }: {
  period: DatedPeriod;
  onChange: (period: DatedPeriod) => void;
  startId?: string;
  endId?: string;
  min?: string;
  de?: boolean;
  startHint?: ReactNode;
  endHint?: ReactNode;
}) {
  const name = useId();
  return <div className="grid gap-3 min-[380px]:grid-cols-2">
    <div className="min-w-0">
      <label className="label" htmlFor={startId ?? `${name}-start`}>{de ? "Einzug" : "Move in"}</label>
      {startHint}
      <input id={startId ?? `${name}-start`} type="date" className="field min-w-0" min={min} max="9999-12-31" required
        value={period.start} onInput={event => onChange({ ...period, start: event.currentTarget.value })} />
    </div>
    <div className="min-w-0">
      <label className="label" htmlFor={endId ?? `${name}-end`}>{de ? "Auszug" : "Move out"}</label>
      {endHint}
      <input id={endId ?? `${name}-end`} type="date" className="field min-w-0" required
        min={period.start || min} max="9999-12-31" value={period.end}
        onInput={event => onChange({ ...period, end: event.currentTarget.value })} />
    </div>
  </div>;
}
