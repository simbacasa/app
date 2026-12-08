"use client";

import { RetroError } from "@/components/v6/retro-error";
import { useId, useState } from "react";

/**
 * Pay-what-you-want annual membership: €10 minimum, €25 suggested, €50 extra support,
 * or any amount above the minimum. Everyone gets the same membership: the
 * amount never shows anywhere on a profile.
 *
 * PREVIEW ONLY. There is no payment provider or membership table in the app
 * yet, so the button doesn't submit anything. Wire `onContinue` to the real
 * payment flow once it exists; don't change the amounts' meaning.
 */
const MIN = 10;
const OPTIONS = [
  { amount: 10, label: "Minimum contribution", note: "Absolutely fine. Same membership." },
  { amount: 25, label: "Suggested contribution", note: "Helps keep SimbaCasa independent." },
  { amount: 50, label: "Extra support", note: "For when you can give a little more." },
] as const;

export function MembershipPicker({ onContinue }: { onContinue?: (amount: number) => void }) {
  const id = useId();
  const [choice, setChoice] = useState<number | "custom">(25);
  const [custom, setCustom] = useState("");
  const customValue = Number(custom.replace(",", "."));
  const amount = choice === "custom" ? customValue : choice;
  const valid = Number.isFinite(amount) && amount >= MIN;

  return (
    <div>
      <fieldset>
        <legend className="sr-only">Choose your yearly contribution</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {OPTIONS.map((o) => (
            <label key={o.amount}
                   className={`relative flex cursor-pointer flex-col gap-1 rounded-md border bg-surface p-4 transition-colors ${
                     choice === o.amount ? "border-petrol ring-1 ring-petrol" : "border-line-strong hover:border-ink-muted"}`}>
              <input type="radio" name={`${id}-amount`} className="sr-only" checked={choice === o.amount}
                     onChange={() => setChoice(o.amount)} />
              <span className="flex items-baseline justify-between gap-3">
                <span className="display text-[2rem] leading-none tabular-nums">€{o.amount}</span>
                <Check on={choice === o.amount} />
              </span>
              <span className="text-sm font-medium">{o.label}</span>
              <span className="text-xs text-ink-muted">{o.note}</span>
            </label>
          ))}
          <label className={`relative flex cursor-pointer flex-col gap-1 rounded-md border bg-surface p-4 transition-colors ${
                   choice === "custom" ? "border-petrol ring-1 ring-petrol" : "border-line-strong hover:border-ink-muted"}`}>
            <input type="radio" name={`${id}-amount`} className="sr-only" checked={choice === "custom"}
                   onChange={() => setChoice("custom")} />
            <span className="flex items-baseline justify-between gap-3">
              <span className="flex items-baseline gap-1">
                <span className="display text-[2rem] leading-none">€</span>
                <input inputMode="decimal" aria-label="Your own amount in euros" placeholder={`${MIN}+`}
                       value={custom} onFocus={() => setChoice("custom")}
                       onChange={(e) => { setCustom(e.target.value); setChoice("custom"); }}
                       className="display w-[4ch] min-w-0 bg-transparent text-[2rem] leading-none outline-none placeholder:text-ink-muted/70 tabular-nums" />
              </span>
              <Check on={choice === "custom"} />
            </span>
            <span className="text-sm font-medium">Your own amount</span>
            <span className="text-xs text-ink-muted">Anything from €{MIN}.</span>
          </label>
        </div>
      </fieldset>

      {choice === "custom" && custom !== "" && !valid ? (
        <RetroError title="Check the amount" className="mt-3">The minimum is €{MIN} a year.</RetroError>
      ) : (
        <p className="mt-3 min-h-5 text-sm text-ink-muted">Same membership whatever you choose. Nobody else sees the amount.</p>
      )}

      <button type="button" className="btn btn-primary mt-3 w-full sm:w-auto" disabled={!valid || !onContinue}
              onClick={() => valid && onContinue?.(amount)}>
        {valid ? `Contribute €${amount} for a year` : "Contribute"}
      </button>
    </div>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`grid size-5 place-items-center rounded-full border ${on ? "border-petrol bg-petrol text-white" : "border-line-strong"}`}>
      {on && (
        <svg viewBox="0 0 12 12" width={10} height={10}>
          <path d="M2.5 6.2l2.3 2.2 4.7-4.8" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}
