"use client";

import { JOINING_CENTS, MAX_JOINING_CENTS } from "@/lib/community-activation-policy";
import { trackLaunchEvent } from "@/lib/launch-analytics";

/** Suggested €5, editable down to €0. €0 joins straight away; anything else goes to Stripe. */
export function JoiningCheckoutForm({ de, next, checkout = true }: { de: boolean; next?: string | null; checkout?: boolean }) {
  return <form method="post" action="/api/community/joining" className="flex flex-col gap-3"
    onSubmit={event => {
      const amount = new FormData(event.currentTarget).get("amount");
      if (checkout && amount !== null && Number(String(amount).replace(",", ".")) > 0) trackLaunchEvent("joining_checkout_started");
    }}>
    <input type="hidden" name="lang" value={de ? "de" : "en"} />
    {next && <input type="hidden" name="next" value={next} />}
    {checkout ? <>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{de ? "Dein Beitrag" : "Your contribution"}</span>
        <span className="flex items-center gap-2">
          <span className="font-serif text-3xl text-petrol" aria-hidden>€</span>
          <input name="amount" type="number" inputMode="numeric" min={0} max={MAX_JOINING_CENTS / 100} step={1} defaultValue={JOINING_CENTS / 100} required
            className="w-28 border border-petrol bg-paper px-3 py-2 font-serif text-2xl text-petrol" />
        </span>
        <span className="text-sm text-ink-muted">{de ? "Vorgeschlagen: 5 €. Wähle 0 € oder einen ganzen Eurobetrag ab 1 €."
          : "We suggest €5. Choose €0 or a whole-euro amount of €1 or more."}</span>
      </label>
      <button className="btn btn-primary self-start" type="submit" name="intent" value="pay">
        {de ? "Beitreten" : "Join SimbaCasa"}
      </button>
    </> : <>
      <input type="hidden" name="amount" value="0" />
      <button className="btn btn-primary self-start" type="submit" name="intent" value="free">
        {de ? "Kostenlos beitreten" : "Join for free"}
      </button>
    </>}
  </form>;
}
