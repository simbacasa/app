"use client";

import Link from "next/link";
import { useState } from "react";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { RetroError } from "@/components/v6/retro-error";

/** The host decides here whether this one guest can read the house guide. */
export function ShareHouseGuide({ arrangement, listingId, name, written, initial }: {
  arrangement: string; listingId: number; name: string; written: boolean; initial: boolean;
}) {
  const [open, setOpen] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editor = <Link href={`/listing/${listingId}/guide`} className="v6-link inline-flex min-h-11 items-center">{written ? "See your house guide" : "Write a house guide"}</Link>;
  if (!written) return <div className="text-sm">
    <p>Would you like to leave {name} a few notes about your home?</p>{editor}
  </div>;

  async function change() {
    const next = !open;
    setOpen(next); setBusy(true); setError("");
    try {
      const response = await fetch(`/api/experiences/${arrangement}/guide`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ open: next }),
      });
      if (!response.ok) throw new Error();
    } catch { setOpen(!next); setError("That didn’t go through. Try again."); } finally { setBusy(false); }
  }
  return <div className="text-sm">
    <button type="button" role="switch" aria-checked={open} disabled={busy} onClick={() => void change()}
      className="flex min-h-12 w-full cursor-pointer items-center gap-2.5 border border-petrol bg-petrol-tint px-3 py-2 text-left text-petrol">
      <ListingInfoIcon name="home-type" className="size-6 shrink-0" />
      <span className="min-w-0 flex-1 font-display text-base leading-snug">House guide for {name}</span>
      <span aria-hidden="true" className="flex shrink-0 items-center gap-2 font-retro text-lg leading-none">{open ? "On" : "Off"}<span className="retro-switch-track"><span /></span></span>
    </button>
    <p role="status" className="mt-1 text-ink-muted">{open ? `${name} can read it until the last day of the stay.` : `${name} can’t see it.`}</p>
    {editor}
    {error && <RetroError>{error}</RetroError>}
  </div>;
}
