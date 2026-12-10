"use client";

import { useState } from "react";
import Link from "next/link";
import { MembershipPicker } from "./membership-picker";
import { RetroError } from "./v6/retro-error";
import { MEMBERSHIP_TERMS_VERSION, type MembershipLocale } from "@/lib/membership-contract";
import { membershipCopy } from "@/lib/membership-copy";

export function RecurringMembershipCheckout({ state, amount, locale }: {
  state: "visitor" | "joining" | "ready";
  amount: number;
  locale: MembershipLocale;
}) {
  const copy = membershipCopy[locale];
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function checkout(value: number) {
    const target = `/membership?amount=${value}&lang=${locale}`;
    if (state !== "ready") {
      window.location.assign(`/${state === "visitor" ? "sign-in" : "join"}?next=${encodeURIComponent(target)}`);
      return;
    }
    if (!consent) return setError(copy.consentError);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(copy.email);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/membership/checkout", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount: value, email, locale, consent: MEMBERSHIP_TERMS_VERSION }),
      });
      const result = await response.json() as { url?: string; code?: keyof typeof copy };
      if (result.url) return window.location.assign(result.url);
      setError((result.code && copy[result.code]) || copy.unavailable);
    } catch {
      setError(copy.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div aria-busy={busy}>
      <MembershipPicker locale={locale} initial={amount} onContinue={busy ? undefined : checkout}
        beforeAction={state === "ready" ? (value) => (
          <div className="mt-5 space-y-3">
            <label className="block">
              <span className="label">{copy.email}</span>
              <input className="field mt-1" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="flex items-start gap-2 text-sm leading-relaxed">
              <input type="checkbox" className="mt-1 accent-petrol" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>{copy.consent}</span>
            </label>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <Link href={`/terms?amount=${value}#annual-membership`} className="v6-link" target="_blank" rel="noopener">{copy.terms}</Link>
              <Link href={`/terms?lang=de&amount=${value}#annual-membership`} className="v6-link" target="_blank" rel="noopener" lang="de">Auf Deutsch lesen</Link>
            </div>
          </div>
        ) : undefined} />
      {error && <RetroError className="mt-4">{error}</RetroError>}
    </div>
  );
}
