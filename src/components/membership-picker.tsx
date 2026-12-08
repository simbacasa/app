"use client";

import { RetroError } from "@/components/v6/retro-error";
import { useId, useState } from "react";

const MIN = 10;
const OPTIONS = [
  { amount: MIN, label: "Minimum" },
  { amount: 25, label: "Suggested" },
  { amount: 50, label: "Extra support" },
] as const;

const amountText = "display text-[1.75rem] leading-none tabular-nums";
const optionLabel = "font-retro text-lg leading-none";

function amountTile(selected: boolean) {
  return `relative flex min-h-23 min-w-0 flex-col items-start justify-between gap-2 border p-3
    focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-petrol ${
      selected
        ? "border-petrol-deep bg-petrol text-background shadow-[inset_1px_1px_0_var(--color-petrol-deep)]"
        : "border-line-strong bg-surface text-petrol shadow-[inset_1px_1px_0_white] hover:bg-petrol-tint"
    }`;
}

/** The contribution button becomes available when a checkout handler is connected. */
export function MembershipPicker({ onContinue }: { onContinue?: (amount: number) => void }) {
  const id = useId();
  const [choice, setChoice] = useState<number | "custom">(25);
  const [custom, setCustom] = useState("");
  const amount = choice === "custom" ? Number(custom.replace(",", ".")) : choice;
  const valid = Number.isFinite(amount) && amount >= MIN;
  const invalidCustom = choice === "custom" && custom !== "" && !valid;

  return (
    <div>
      <fieldset className="min-w-0">
        <legend className="mb-3 inline-flex items-center gap-2 font-retro text-xl leading-none text-petrol">
          <span aria-hidden="true" className="size-2 bg-gold" />
          Choose an amount
        </legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {OPTIONS.map(({ amount: option, label }) => (
            <label key={option} className={`${amountTile(choice === option)} cursor-pointer`}>
              <input type="radio" name={`${id}-amount`} className="sr-only" checked={choice === option}
                     aria-label={`€${option}, ${label.toLowerCase()}`} onChange={() => setChoice(option)} />
              <span className={amountText}>€{option}</span>
              <span className={optionLabel}>{label}</span>
            </label>
          ))}
          <div className={amountTile(choice === "custom")}>
            <input id={`${id}-custom`} type="radio" name={`${id}-amount`} className="sr-only"
                   checked={choice === "custom"} onChange={() => setChoice("custom")} />
            <label htmlFor={`${id}-custom`} className={`${optionLabel} flex grow items-end after:absolute after:inset-0 after:cursor-pointer`}>
              Your amount
            </label>
            <span className="relative z-10 order-first flex w-full items-baseline gap-1 border border-line-strong bg-surface px-1.5 py-0.5 text-ink shadow-[inset_1px_1px_0_var(--color-line)]">
              <span aria-hidden="true" className={amountText}>€</span>
              <input inputMode="decimal" aria-label="Your own amount in euros" placeholder={`${MIN}+`}
                     aria-invalid={invalidCustom} aria-describedby={invalidCustom ? `${id}-amount-error` : undefined}
                     value={custom} onFocus={() => setChoice("custom")}
                     onChange={(e) => { setCustom(e.target.value); setChoice("custom"); }}
                     className={`${amountText} w-full min-w-0 bg-transparent outline-none placeholder:text-ink-muted`} />
            </span>
          </div>
        </div>
      </fieldset>

      {invalidCustom && (
        <div id={`${id}-amount-error`}>
          <RetroError title="Check the amount" className="mt-4">The minimum is €{MIN} a year.</RetroError>
        </div>
      )}

      <button type="button" className="btn btn-primary mt-4 w-full sm:w-auto" disabled={!valid || !onContinue}
              onClick={() => valid && onContinue?.(amount)}>
        {valid ? `Contribute €${amount} for a year` : "Contribute"}
      </button>
    </div>
  );
}
