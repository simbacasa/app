"use client";

import { trackLaunchEvent } from "@/lib/launch-analytics";

export function JoiningCheckoutForm({ de, next, launch = false, checkout = true }: { de: boolean; next?: string | null; launch?: boolean; checkout?: boolean }) {
  return <form method="post" action="/api/community/joining" className="flex flex-wrap items-center gap-3"
    onSubmit={event => {
      if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "pay") {
        trackLaunchEvent("joining_checkout_started");
      }
    }}>
    <input type="hidden" name="lang" value={de ? "de" : "en"} />
    {next && <input type="hidden" name="next" value={next} />}
    {checkout && <button className="btn btn-primary" type="submit" name="intent" value="pay">
      {launch ? (de ? "Beitragen und beitreten" : "Contribute & join")
        : (de ? "Weiter zur Zahlung von 5 €" : "Continue to €5 checkout")}
    </button>}
    {launch && <button className="btn btn-secondary" type="submit" name="intent" value="free">
      {de ? "Kostenlos beitreten" : "Join for free"}
    </button>}
  </form>;
}
