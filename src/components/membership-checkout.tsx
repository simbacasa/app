"use client";

import { MembershipPicker } from "@/components/membership-picker";
import { RetroError } from "@/components/v6/retro-error";
import { useState } from "react";

/** The amount picker, wired to Stripe Checkout. Signed-out visitors are sent to sign in first. */
export function MembershipCheckout({ signedIn }: { signedIn: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pay(amount: number) {
    if (!signedIn) {
      window.location.href = "/sign-in?next=%2Fmembership";
      return;
    }
    setBusy(true);
    setError(null);
    const response = await fetch("/api/membership/checkout", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ amount }),
    }).catch(() => null);
    const body = (await response?.json().catch(() => ({}))) as { url?: string; error?: string } | undefined;
    if (body?.url) {
      window.location.href = body.url;
      return;
    }
    setBusy(false);
    setError(body?.error ?? "Couldn’t open the payment page. Try again in a moment.");
  }

  return (
    <div aria-busy={busy}>
      <MembershipPicker onContinue={busy ? undefined : pay} />
      {error && <RetroError title="Payment didn’t start" className="mt-4">{error}</RetroError>}
    </div>
  );
}
