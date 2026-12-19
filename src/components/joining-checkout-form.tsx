"use client";

import { JOINING_CENTS, MAX_JOINING_CENTS } from "@/lib/community-activation-policy";
import { trackLaunchEvent } from "@/lib/launch-analytics";

export function JoiningCheckoutForm({ de, next, checkout = true }: { de: boolean; next?: string | null; checkout?: boolean }) {
  const returnFields = <>
    <input type="hidden" name="lang" value={de ? "de" : "en"} />
    {next && <input type="hidden" name="next" value={next} />}
  </>;

  return <div className="space-y-4">
    <form method="post" action="/api/community/joining">
      {returnFields}
      <input type="hidden" name="amount" value="0" />
      <button className="btn btn-primary" type="submit" name="intent" value="free">
        {de ? "Kostenlos beitreten" : "Join for free"}
      </button>
    </form>
    {checkout && <form method="post" action="/api/community/joining" className="flex flex-col gap-3"
      onSubmit={() => trackLaunchEvent("joining_checkout_started")}>
      {returnFields}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{de ? "Dein freiwilliger Beitrag" : "Your optional contribution"}</span>
        <span className="flex items-center gap-2">
          <span className="font-serif text-3xl text-petrol" aria-hidden>€</span>
          <input name="amount" type="number" inputMode="numeric" min={1} max={MAX_JOINING_CENTS / 100} step={1} defaultValue={JOINING_CENTS / 100} required
            className="w-28 border border-petrol bg-paper px-3 py-2 font-serif text-2xl text-petrol" />
        </span>
        <span className="text-sm text-ink-muted">{de ? "Vorgeschlagen: 5 €. Wähle einen ganzen Eurobetrag von 1 € bis 1.000 €."
          : "Suggested: €5. Choose a whole-euro amount from €1 to €1,000."}</span>
      </label>
      <button className="btn btn-primary self-start" type="submit" name="intent" value="pay">
        {de ? "Weiter zur Zahlung" : "Continue to payment"}
      </button>
    </form>}
  </div>;
}
