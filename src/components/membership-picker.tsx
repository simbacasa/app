"use client";

import { useId, useState, type ReactNode } from "react";
import { contribution, type MembershipLocale } from "@/lib/membership-contract";
import {
  ANNUAL_CONTRIBUTION_EUROS, annualContributionOption, MINIMUM_CONTRIBUTION_EUROS, recurringContributionCents,
  type AnnualContributionOption, type MembershipInterval,
} from "@/lib/membership-contribution";

export function MembershipPicker({ onContinue, locale = "en", initial, initialOption, fixedInterval = "year", action, beforeAction, taxNote }: {
  onContinue?: (amount: number, interval: MembershipInterval, option?: AnnualContributionOption) => void;
  locale?: MembershipLocale;
  initial?: number;
  initialOption?: AnnualContributionOption;
  fixedInterval?: MembershipInterval;
  action?: string;
  beforeAction?: (amount: number, interval: MembershipInterval) => ReactNode;
  taxNote?: string | null;
}) {
  const de = locale === "de";
  const id = useId();
  const interval = fixedInterval;
  const annual = interval === "year";
  const [option, setOption] = useState(() => initial === undefined ? "happy" : annualContributionOption(initial * 100, initialOption));
  const [value, setValue] = useState(() => initial === undefined ? "" : String(initial));
  const custom = !annual || option === "custom";
  const cents = recurringContributionCents(custom ? value : ANNUAL_CONTRIBUTION_EUROS[option], interval);
  const period = annual ? (de ? "Jahr" : "year") : (de ? "Monat" : "month");
  const minimum = MINIMUM_CONTRIBUTION_EUROS[interval];
  const options = [["happy", "Happy Roar"], ["mighty", "Mighty Roar"], ["custom", "Custom Roar"]] as const;

  const amountField = <div>
    <label htmlFor={`${id}-amount`} className="block text-sm">{de ? "Gesamtbeitrag pro" : "Total contribution per"} {period}</label>
    <input id={`${id}-amount`} className="field mt-1 w-full max-w-36" inputMode="numeric" value={value}
      onChange={event => setValue(event.target.value)} aria-invalid={Boolean(value && cents === null)} aria-describedby={`${id}-minimum`} />
    <p id={`${id}-minimum`} className="mt-1 text-sm text-ink-muted">{de ? "Ganze Euro ab" : "Whole euros from"} {contribution(minimum * 100, locale)}.</p>
  </div>;

  return <div className="space-y-4">
    {annual && <fieldset className="grid min-w-0 gap-3 sm:grid-cols-3 sm:gap-y-0">
      <legend className="sr-only">{de ? "Jahresbeitrag auswählen" : "Choose an annual contribution"}</legend>
      {options.map(([key, label]) => {
        const selected = key === option;
        const showAmount = selected && key === "custom";
        const background = selected ? "bg-[color-mix(in_srgb,var(--pastel-seafoam,#a8cdc0)_58%,#f4eed8)]" : "bg-paper";
        return <div key={key} className="min-w-0 sm:contents">
          <label className={`relative block min-w-0 cursor-pointer border border-petrol p-4 focus-within:z-10 focus-within:outline-2 focus-within:outline-offset-2 ${background} ${showAmount ? "border-b-0 sm:border-b" : ""}`}>
            <input type="radio" name={id} checked={selected} onChange={() => setOption(key)} className="mr-2 accent-petrol" />
            <span className="font-retro text-xl">{label}</span>
            <span className="mt-2 block text-petrol">
              {key === "custom" && <span className="mr-1 text-sm">{de ? "Ab" : "From"}</span>}
              <span className="display text-3xl">{contribution((key === "custom" ? minimum : ANNUAL_CONTRIBUTION_EUROS[key]) * 100, locale)}</span>
              <span className="ml-1 text-sm">/ {period}</span>
            </span>
          </label>
          {showAmount && <div className={`border border-t-0 border-petrol px-4 pb-4 sm:col-start-3 sm:row-start-2 sm:pt-3 ${background}`}>{amountField}</div>}
        </div>;
      })}
    </fieldset>}
    {!annual && amountField}
    {annual && <p className="text-sm">{de ? "Egal, wie viel du beiträgst, deine Mitgliedschaft bleibt gleich." : "No matter what you contribute, your membership stays the same."}</p>}
    {taxNote && <p className="text-sm text-ink-muted">{taxNote}</p>}
    {cents !== null && beforeAction?.(cents / 100, interval)}
    <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={cents === null || !onContinue}
      onClick={() => cents !== null && onContinue?.(cents / 100, interval, annual ? option : undefined)}>
      {action ?? (cents === null ? (de ? "Weiter" : "Continue") : `${de ? "Weiter" : "Continue"} · ${contribution(cents, locale)} / ${period}`)}
    </button>
  </div>;
}
