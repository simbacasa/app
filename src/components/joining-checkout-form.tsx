"use client";

import { trackLaunchEvent } from "@/lib/launch-analytics";

export function JoiningCheckoutForm({ de, next }: { de: boolean; next?: string | null }) {
  return <form method="post" action="/api/community/joining" onSubmit={() => trackLaunchEvent("joining_checkout_started")}>
    <input type="hidden" name="lang" value={de ? "de" : "en"} />
    {next && <input type="hidden" name="next" value={next} />}
    <button className="btn btn-primary" type="submit">{de ? "Weiter zur Zahlung von 5 €" : "Continue to €5 checkout"}</button>
  </form>;
}
