"use client";

import { RetroError } from "@/components/v6/retro-error";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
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
 * One small early-desktop window, in the same vocabulary as RetroDialog and
 * RetroError: petrol title bar, off-white body, a hard offset shadow. The
 * amounts are bevelled buttons; the chosen one is pressed in and filled
 * petrol. Underneath it's a plain radio group, so arrows, Tab and screen
 * readers work as usual.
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
    <div className="border border-petrol-deep bg-background shadow-[4px_4px_0_var(--color-petrol-deep)]">
      <div className="border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong">
        <WindowTitleBar label={<span className="py-1">Choose an amount</span>} />
        <div className="px-3 py-4 sm:px-5">
          <fieldset>
            <legend className="sr-only">Choose your yearly contribution</legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {OPTIONS.map((o) => (
                <AmountButton key={o.amount} on={choice === o.amount} label={o.tag}>
                  <input type="radio" name={`${id}-amount`} className="sr-only" checked={choice === o.amount}
                         aria-label={`€${o.amount}, ${o.tag}`} onChange={() => setChoice(o.amount)} />
                  <span className="display text-[1.75rem] leading-none tabular-nums">€{o.amount}</span>
                </AmountButton>
              ))}
              <AmountButton on={choice === "custom"} label="your amount">
                <input type="radio" name={`${id}-amount`} className="sr-only" checked={choice === "custom"}
                       aria-label="Your own amount" onChange={() => setChoice("custom")} />
                {/* A sunken field inside the button, like an old dialog's text box. */}
                <span className="flex items-baseline bg-surface px-1.5 py-0.5 text-ink shadow-[inset_1px_1px_0_var(--color-line-strong),inset_-1px_-1px_0_#fff] border border-t-ink-muted border-l-ink-muted border-r-transparent border-b-transparent">
                  <span className="display text-[1.5rem] leading-none">€</span>
                  <input inputMode="decimal" aria-label="Your own amount in euros" placeholder={`${MIN}+`}
                         value={custom} onFocus={() => setChoice("custom")}
                         onChange={(e) => { setCustom(e.target.value); setChoice("custom"); }}
                         className="display h-[1.625rem] w-full min-w-0 bg-transparent p-0 text-[1.5rem] leading-none outline-none tabular-nums placeholder:text-ink-muted" />
                </span>
              </AmountButton>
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
      </div>
    </div>
  );
}

/**
 * A classic raised button: light top-left edge, dark bottom-right. Chosen, it
 * is pressed in and filled petrol. The focus ring sits on the whole button.
 */
function AmountButton({ on, label, children }: { on: boolean; label: string; children: ReactNode }) {
  return (
    <label className={`flex min-h-[4.75rem] cursor-pointer flex-col justify-center gap-1.5 border px-3 py-2.5 outline-offset-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-petrol ${
      on
        ? "border-petrol-deep bg-petrol text-background shadow-[inset_2px_2px_0_#002c3066,inset_-1px_-1px_0_#ffffff42]"
        : "border-line-strong bg-surface text-ink shadow-[inset_1px_1px_0_#fff,inset_-2px_-2px_0_#002c3026] hover:bg-petrol-tint"}`}>
      {children}
      <span className={`text-[0.8125rem] leading-none ${on ? "text-background/85" : "text-ink-muted"}`}>{label}</span>
    </label>
  );
}
