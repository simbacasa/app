"use client";

import { useState } from "react";
import { ListingInfoIcon } from "./listing-info-icon";

/** The host says with one tap that their home is still free. Nobody has to, and nothing happens without it. */
export function StillFreeButton({ id, confirmed }: { id: number; confirmed: string | null }) {
  const [when, setWhen] = useState(confirmed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function confirm() {
    setBusy(true); setError(false);
    try {
      const response = await fetch("/api/availability/confirm", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "offer", id }),
      });
      if (!response.ok) throw new Error();
      setWhen("today");
    } catch { setError(true); } finally { setBusy(false); }
  }
  const icon = <ListingInfoIcon name="dates" className="size-6" />;
  return <span role="status">
    {when === "today" ? <span className="inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-muted">{icon}Still free, confirmed today</span>
      : <button type="button" disabled={busy} onClick={() => void confirm()} className="v6-link inline-flex min-h-11 items-center gap-1.5 !font-retro text-lg">
        {icon}{error ? "Try again" : "Say it’s still free"}</button>}
  </span>;
}
