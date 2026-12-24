"use client";

import { useState } from "react";
import { JOINING_CENTS, MAX_JOINING_CENTS, parseJoiningAmount } from "@/lib/community-activation-policy";
import { trackLaunchEvent } from "@/lib/launch-analytics";

export function JoiningCheckoutForm({ de, next, checkout = true }: { de: boolean; next?: string | null; checkout?: boolean }) {
  const [amount, setAmount] = useState(String(JOINING_CENTS / 100));
  const cents = parseJoiningAmount(amount);
  const freeLabel = de ? "Mein Profil aktivieren" : "Activate my profile";
  const formattedAmount = new Intl.NumberFormat(de ? "de-DE" : "en-IE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format((cents ?? JOINING_CENTS) / 100);
  const primaryLabel = cents === 0 ? freeLabel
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
        <span className="text-sm font-medium">{de ? "Dein einmaliger Beitrag" : "Your one-time contribution"}</span>
        <span className="flex items-center justify-center gap-2 font-serif text-3xl text-petrol">
          <span aria-hidden>€</span>
          <input name="amount" type="number" inputMode="numeric" min={0} max={MAX_JOINING_CENTS / 100}
            step={1} value={amount} onChange={(event) => setAmount(event.target.value)} required
            className="w-28 border border-petrol bg-paper px-2 py-1 text-center lining-nums" />
        </span>
        <span className="text-sm text-ink-muted">{de ? "Vorgeschlagener Beitrag: 5 €" : "Suggested contribution: €5"}</span>
      </label>
      <button className="btn btn-primary w-full" type="submit" name="intent" value={cents === 0 ? "free" : "pay"} disabled={cents === null}>
        {primaryLabel}
      </button>
    </form>}
    {(!checkout || cents !== 0) && <form method="post" action="/api/community/joining" className="text-center">
      {returnFields}
      <input type="hidden" name="amount" value="0" />
      <button className={checkout ? "v6-link underline" : "btn btn-primary w-full"} type="submit" name="intent" value="free">
        {freeLabel}
      </button>
    </form>}
  </div>;
}
