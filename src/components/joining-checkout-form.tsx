"use client";

import { trackLaunchEvent } from "@/lib/launch-analytics";

export function JoiningCheckoutForm({ de }: { de: boolean }) {
  return <form method="post" action="/api/community/joining" onSubmit={() => trackLaunchEvent("joining_checkout_started")}>
    <input type="hidden" name="lang" value={de ? "de" : "en"} />
    <button className="btn btn-primary" type="submit">{de ? "Weiter zur Zahlung von 7 €" : "Continue to €7 checkout"}</button>
  </form>;
}
