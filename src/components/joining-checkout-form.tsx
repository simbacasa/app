"use client";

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
          <input name="amount" type="number" inputMode="decimal" min={0} max={5} step={0.01} defaultValue={5} required
            className="w-28 border border-petrol bg-paper px-3 py-2 font-serif text-2xl text-petrol" />
        </span>
        <span className="text-sm text-ink-muted">{de ? "Vorgeschlagen: 5 €. Jeder Betrag bis 0 € ist in Ordnung."
          : "We suggest €5. Any amount down to €0 is fine."}</span>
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
