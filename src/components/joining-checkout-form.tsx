"use client";

import { useState } from "react";
import { JOINING_CENTS, MAX_JOINING_CENTS, parseJoiningAmount } from "@/lib/community-activation-policy";
import { trackLaunchEvent } from "@/lib/launch-analytics";

export function JoiningCheckoutForm({ de, next, checkout = true }: { de: boolean; next?: string | null; checkout?: boolean }) {
  const [amount, setAmount] = useState(String(JOINING_CENTS / 100));
  const cents = parseJoiningAmount(amount);
  const freeLabel = de ? "Ohne Beitrag beitreten" : "Join without contributing";
  const formattedAmount = new Intl.NumberFormat(de ? "de-DE" : "en-IE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format((cents ?? 0) / 100);
  const primaryLabel = cents === 0 ? freeLabel
    : cents === null ? (de ? "Beitreten und beitragen" : "Join and contribute")
    : de ? `Beitreten und ${formattedAmount} beitragen` : `Join and contribute ${formattedAmount}`;
  const returnFields = <>
    <input type="hidden" name="lang" value={de ? "de" : "en"} />
    {next && <input type="hidden" name="next" value={next} />}
  </>;

  return <div className="space-y-2 sm:space-y-3">
    {checkout && <form method="post" action="/api/community/joining" className="space-y-3 sm:space-y-4"
      onSubmit={(event) => {
        if (cents === null) event.preventDefault();
        else if (cents > 0) trackLaunchEvent("joining_checkout_started");
      }}>
      {returnFields}
      <label className="flex flex-col items-center gap-2 text-center">
        <span className="text-sm font-medium">{de ? "Wähle deinen Betrag" : "Choose your amount"}</span>
        <span className="flex items-center justify-center gap-2 font-display text-3xl text-petrol">
          <span aria-hidden>€</span>
          <input name="amount" type="number" inputMode="numeric" min={0} max={MAX_JOINING_CENTS / 100}
            step={1} value={amount} onChange={(event) => setAmount(event.target.value)} required
            aria-invalid={cents === null || undefined} aria-describedby={cents === null ? "joining-amount-hint" : undefined}
            className="w-28 border border-petrol bg-paper px-2 py-1 text-center lining-nums" />
        </span>
        <span className="text-sm text-ink-muted">{de ? "Vorgeschlagener Betrag: 5 €" : "Suggested amount: €5"}</span>
      </label>
      {cents === null && <p id="joining-amount-hint" role="status" className="text-center text-sm text-petrol">
        {de ? "Wähle 0 € oder einen ganzen Eurobetrag von 1 € bis 1.000 €."
          : "Please choose €0 or a whole-euro amount from €1 to €1,000."}
      </p>}
      <button className="btn btn-primary w-full" type="submit" name="intent" value={cents === 0 ? "free" : "pay"} disabled={cents === null}>
        {primaryLabel}
      </button>
    </form>}
    {(!checkout || cents !== 0) && <form method="post" action="/api/community/joining" className="text-center">
      {returnFields}
      <input type="hidden" name="amount" value="0" />
      <button className={checkout ? "btn btn-secondary w-full" : "btn btn-primary w-full"} type="submit" name="intent" value="free">
        {freeLabel}
      </button>
    </form>}
  </div>;
}

export function JoiningContributionIntro({ de }: { de: boolean }) {
  return <div className="space-y-2 text-center">
    <p>{de ? "Du entscheidest selbst, wie viel du beim Beitritt zu SimbaCasa beitragen möchtest."
      : "You decide how much you'd like to contribute when joining SimbaCasa."}</p>
    <p>{de ? "Diese einmalige Zahlung hilft uns, unsere laufenden Kosten zu decken, etwa für die Verifizierung von Mitgliedern."
      : "This one-time payment helps cover our running costs, including member verification."}</p>
  </div>;
}
