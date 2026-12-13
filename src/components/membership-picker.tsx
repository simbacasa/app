"use client";

import { RetroError } from "@/components/v6/retro-error";
import { contribution, type MembershipLocale } from "@/lib/membership-contract";
import { membershipCopy } from "@/lib/membership-copy";
import { useId, useState } from "react";
import { DEFAULT_MONTHLY_CENTS, MIN_MONTHLY_EUROS, monthlyContributionCents } from "@/lib/membership-contribution";

const OPTIONS = [
  { amount: MIN_MONTHLY_EUROS, label: "Happy Roar", en: "Happy to be part of it.", de: "Schön, dabei zu sein." },
  { amount: 10, label: "Mighty Roar", en: "A little extra for the community.", de: "Ein bisschen mehr für die Community." },
] as const;

const amountText = "text-2xl font-medium leading-none tabular-nums";
const amountRow = "grid w-24 content-start gap-1";
const optionLabel = "font-retro text-lg leading-none";

function amountTile(selected: boolean) {
  return `retro-choice contribution-option relative grid min-w-0 grid-cols-[minmax(0,1fr)_auto] content-start items-center gap-x-2 gap-y-1 border px-3.5 py-2.5 sm:row-span-3 sm:grid-cols-1 sm:grid-rows-subgrid sm:gap-y-2 sm:p-4
    focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-petrol ${
      selected
        ? "border-petrol-deep bg-petrol text-background shadow-[inset_1px_1px_0_var(--color-petrol-deep)]"
        : "border-line-strong bg-surface text-petrol shadow-[inset_1px_1px_0_white] hover:bg-petrol-tint"
    }`;
}

/** The contribution button becomes available when a checkout handler is connected. */
export function MembershipPicker({ onContinue, locale = "en", initial = DEFAULT_MONTHLY_CENTS / 100, action, beforeAction, taxNote }: {
  onContinue?: (amount: number) => void;
  locale?: MembershipLocale;
  initial?: number;
  action?: string;
  beforeAction?: (amount: number) => React.ReactNode;
  taxNote?: string | null;
}) {
  const copy = membershipCopy[locale];
  const id = useId();
  const [choice, setChoice] = useState<number | "custom">(OPTIONS.some((option) => option.amount === initial) ? initial : "custom");
  const [custom, setCustom] = useState(OPTIONS.some((option) => option.amount === initial) ? "" : String(initial));
  const cents = monthlyContributionCents(choice === "custom" ? custom : choice);
  const valid = cents !== null;
  const amount = (cents ?? 0) / 100;
  const period = locale === "de" ? "Monat" : "month";
  const periodLabel = locale === "de" ? "pro Monat" : "per month";
  const invalidCustom = choice === "custom" && custom !== "" && !valid;

  return (
    <div>
      <fieldset className="min-w-0">
        <legend className="mb-3 font-retro text-xl leading-none text-petrol">
          {copy.choose}
        </legend>
        <div className="grid auto-rows-fr gap-2.5 sm:auto-rows-auto sm:grid-cols-3 sm:gap-y-2">
          {OPTIONS.map(({ amount: option, label, en, de }) => (
            <label key={option} className={`${amountTile(choice === option)} cursor-pointer`}>
              <input type="radio" name={`${id}-amount`} className="sr-only" checked={choice === option}
                     onChange={() => setChoice(option)} />
              <span className={optionLabel}>{label}</span>
              <span className={amountRow}>
                <span className={`${amountText} flex min-h-11 items-center`}>{contribution(option * 100, locale)}</span>
                <span className="text-xs leading-none">{periodLabel}</span>
              </span>
              <span className="col-span-full self-start text-sm">{locale === "de" ? de : en}</span>
            </label>
          ))}
          <div className={amountTile(choice === "custom")}>
            <input id={`${id}-custom`} type="radio" name={`${id}-amount`} className="sr-only"
                   checked={choice === "custom"} onChange={() => setChoice("custom")} />
            <label htmlFor={`${id}-custom`} className={`${optionLabel} after:absolute after:inset-0 after:cursor-pointer`}>
              Roar Your Way
            </label>
            <span className={amountRow}>
              <span className={`${amountText} relative z-10 flex min-h-11 items-stretch gap-1 border border-line-strong bg-surface px-1.5 text-ink shadow-[inset_1px_1px_0_var(--color-line)]`}>
                <span aria-hidden="true" className="self-center">€</span>
                <input inputMode="numeric" aria-label={copy.amount} placeholder={`${MIN_MONTHLY_EUROS}+`}
                       aria-invalid={invalidCustom} aria-describedby={invalidCustom ? `${id}-amount-error` : `${id}-amount-minimum`}
                       value={custom} onFocus={() => setChoice("custom")}
                       onChange={(e) => { setCustom(e.target.value); setChoice("custom"); }}
                       className={`${amountText} w-full min-w-0 bg-transparent outline-none placeholder:text-ink-muted`} />
              </span>
              <span className="text-xs leading-none">{periodLabel}</span>
              <span id={`${id}-amount-minimum`} className="sr-only">{copy.minimum}</span>
            </span>
            <span className="col-span-full self-start text-sm">{locale === "de" ? "Wähle deinen eigenen Beitrag." : "Choose what feels right for you."}</span>
          </div>
        </div>
      </fieldset>
      {taxNote && <p className="mt-2 text-sm text-ink-muted">{taxNote}</p>}

      {invalidCustom && (
        <div id={`${id}-amount-error`}>
          <RetroError title={locale === "de" ? "Prüfe den Betrag" : "Check the amount"} className="mt-4">{copy.minimum}</RetroError>
        </div>
      )}

      {valid && beforeAction?.(amount)}
      <button type="button" className="btn btn-primary mt-4 w-full sm:w-auto" disabled={!valid || !onContinue}
              onClick={() => valid && onContinue?.(amount)}>
        {action ?? (valid ? `${copy.contribute} · ${contribution(cents, locale)}/${period}` : copy.contribute)}
      </button>
    </div>
  );
}
