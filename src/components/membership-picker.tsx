"use client";

import { useId, useState, type ReactNode } from "react";
import { contribution, type MembershipLocale } from "@/lib/membership-contract";
import { MINIMUM_CONTRIBUTION_EUROS, recurringContributionCents, type MembershipInterval } from "@/lib/membership-contribution";

export function MembershipPicker({ onContinue, locale = "en", initial, initialInterval = "month", fixedInterval, action, beforeAction, taxNote }: {
  onContinue?: (amount: number, interval: MembershipInterval) => void;
  locale?: MembershipLocale;
  initial?: number;
  initialInterval?: MembershipInterval;
  fixedInterval?: MembershipInterval;
  action?: string;
  beforeAction?: (amount: number, interval: MembershipInterval) => ReactNode;
  taxNote?: string | null;
}) {
  const de = locale === "de";
  const id = useId();
  const [interval, setInterval] = useState(fixedInterval ?? initialInterval);
  const minimum = MINIMUM_CONTRIBUTION_EUROS[interval];
  const [custom, setCustom] = useState(Boolean(initial && initial > minimum));
  const [value, setValue] = useState(initial && initial > minimum ? String(initial) : "");
  const cents = recurringContributionCents(custom ? value : minimum, interval);
  const period = (term: MembershipInterval) => term === "month" ? (de ? "Monat" : "month") : (de ? "Jahr" : "year");

  return <div className="space-y-4">
    {!fixedInterval && <fieldset className="grid gap-2 sm:grid-cols-2">
      <legend className="mb-2 v6-h2 text-petrol">{de ? "Eine Mitgliedschaft für alle." : "Different roars. One pride."}</legend>
      {(["month", "year"] as const).map(term => <label key={term} className={`cursor-pointer border border-petrol p-3 focus-within:outline-2 focus-within:outline-offset-2 ${term === interval ? "bg-petrol-tint" : "bg-paper"}`}>
        <input type="radio" name={id} checked={term === interval} onChange={() => { setInterval(term); setValue(""); }} className="mr-2 accent-petrol" />
        <span className="font-retro text-xl">{term === "month" ? (de ? "Flexibel bleiben" : "Stay flexible") : (de ? "Mach es dir gemütlich" : "Make yourself at home")}</span>
        <span className="mt-1 block font-semibold">{contribution(MINIMUM_CONTRIBUTION_EUROS[term] * 100, locale)} / {period(term)}</span>
        {term === "year" && !custom && <span className="block text-sm">{de ? "50 % weniger als zwölf reguläre Monatsbeiträge." : "Save 50% compared with twelve standard monthly payments."}</span>}
      </label>)}
    </fieldset>}
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={custom} onChange={event => setCustom(event.target.checked)} className="accent-petrol" />
      {de ? "Ich möchte etwas mehr beitragen." : "I’d love to contribute a little more."}
    </label>
    {custom && <div>
      <label htmlFor={`${id}-amount`} className="block text-sm">{de ? "Gesamtbeitrag pro" : "Total contribution per"} {period(interval)}</label>
      <input id={`${id}-amount`} className="field mt-1 w-32" inputMode="numeric" value={value}
        onChange={event => setValue(event.target.value)} aria-invalid={Boolean(value && cents === null)} />
      <p className="mt-1 text-sm text-ink-muted">{de ? "Ganze Euro ab" : "Whole euros from"} {contribution(minimum * 100, locale)}.</p>
    </div>}
    {!fixedInterval && <p className="text-sm">{de ? "Eine Community. Eine Mitgliedschaft. Dieselben Möglichkeiten." : "One community. One membership. Same possibilities."}</p>}
    {taxNote && <p className="text-sm text-ink-muted">{taxNote}</p>}
    {cents !== null && beforeAction?.(cents / 100, interval)}
    <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={cents === null || !onContinue}
      onClick={() => cents !== null && onContinue?.(cents / 100, interval)}>
      {action ?? (cents === null ? (de ? "Weiter" : "Continue") : `${de ? "Weiter" : "Continue"} · ${contribution(cents, locale)} / ${period(interval)}`)}
    </button>
  </div>;
}
