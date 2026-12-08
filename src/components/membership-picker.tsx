"use client";

import { RetroError } from "@/components/v6/retro-error";
import { useId, useState, type ReactNode } from "react";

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
  { amount: 10, tag: "minimum", line: "the minimum. Absolutely fine, same membership." },
  { amount: 25, tag: "suggested", line: "the suggested amount. Helps keep SimbaCasa independent." },
  { amount: 50, tag: "extra support", line: "extra support, for when you can give a little more." },
] as const;

/**
 * The amounts are price tags on a noticeboard, not pricing tiers: a notched
 * end with a punched hole, the number in Fraunces, a one-word label. The
 * chosen tag is filled petrol. One shared line below says what it means.
 * Underneath it's a plain radio group, so arrows, Tab and screen readers work.
 */
export function MembershipPicker({ onContinue }: { onContinue?: (amount: number) => void }) {
  const id = useId();
  const [choice, setChoice] = useState<number | "custom">(25);
  const [custom, setCustom] = useState("");
  const customValue = Number(custom.replace(",", "."));
  const amount = choice === "custom" ? customValue : choice;
  const valid = Number.isFinite(amount) && amount >= MIN;
  const chosen = OPTIONS.find((o) => o.amount === choice);

  return (
    <div>
      <fieldset>
        <legend className="sr-only">Choose your yearly contribution</legend>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-4">
          {OPTIONS.map((o) => (
            <PriceTag key={o.amount} on={choice === o.amount} label={o.tag}>
              <input type="radio" name={`${id}-amount`} className="sr-only" checked={choice === o.amount}
                     aria-label={`€${o.amount}, ${o.tag}`}
                     onChange={() => setChoice(o.amount)} />
              <span className="display text-[1.875rem] leading-none tabular-nums">€{o.amount}</span>
            </PriceTag>
          ))}
          <PriceTag on={choice === "custom"} label="your amount">
            <input type="radio" name={`${id}-amount`} className="sr-only" checked={choice === "custom"}
                   aria-label="Your own amount" onChange={() => setChoice("custom")} />
            <span className="flex items-baseline">
              <span className="display text-[1.875rem] leading-none">€</span>
              <input inputMode="decimal" aria-label="Your own amount in euros" placeholder={`${MIN}+`}
                     value={custom} onFocus={() => setChoice("custom")}
                     onChange={(e) => { setCustom(e.target.value); setChoice("custom"); }}
                     className={`display h-[1.875rem] w-[3.5ch] min-w-0 bg-transparent p-0 text-[1.875rem] leading-none outline-none tabular-nums ${
                       choice === "custom" ? "placeholder:text-background/70" : "placeholder:text-ink-muted"}`} />
            </span>
          </PriceTag>
        </div>
      </fieldset>

      {choice === "custom" && custom !== "" && !valid ? (
        <RetroError title="Check the amount" className="mt-4">The minimum is €{MIN} a year.</RetroError>
      ) : (
        <p className="mt-4 min-h-12 text-[0.9375rem] leading-relaxed text-ink" aria-live="polite">
          {chosen ? <><span className="font-medium">€{chosen.amount}</span>, {chosen.line}</>
            : valid ? <><span className="font-medium">€{amount}</span>, your own amount. Thank you.</>
            : <>Anything from €{MIN} a year.</>}
          <span className="block text-sm text-ink-muted">Same membership whatever you choose. Nobody else sees the amount.</span>
        </p>
      )}

      <button type="button" className="btn btn-primary mt-4 w-full sm:w-auto" disabled={!valid || !onContinue}
              onClick={() => valid && onContinue?.(amount)}>
        {valid ? `Contribute €${amount} for a year` : "Contribute"}
      </button>
    </div>
  );
}

/**
 * A price tag pointing left, with a punched hole. The clipped shape can't
 * carry an outline, so the focus ring sits on the label around it.
 */
function PriceTag({ on, label, children }: { on: boolean; label: string; children: ReactNode }) {
  return (
    <label className="block cursor-pointer rounded-[3px] outline-offset-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-petrol has-[:focus-visible]:outline">
      <span className={`relative flex min-h-[4.75rem] flex-col justify-center gap-1.5 py-3 pl-9 pr-3 transition-colors [clip-path:polygon(18px_0,100%_0,100%_100%,18px_100%,0_50%)] ${
              on ? "bg-petrol text-background" : "bg-petrol-tint text-ink hover:bg-[#d9e7e5]"}`}>
        <span aria-hidden className="absolute left-[14px] top-1/2 size-[7px] -translate-y-1/2 rounded-full bg-background" />
        {children}
        <span className={`text-[0.8125rem] leading-none ${on ? "text-background/85" : "text-ink-muted"}`}>{label}</span>
      </span>
    </label>
  );
}
