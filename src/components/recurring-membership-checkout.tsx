"use client";

import { trackLaunchEvent } from "@/lib/launch-analytics";
import { useEffect, useState } from "react";
import { readPublishingDraft } from "@/lib/membership-draft";
import Link from "next/link";
import { MembershipPicker } from "./membership-picker";
import { RetroError } from "./v6/retro-error";
import { MEMBERSHIP_TERMS_VERSION, contribution, type MembershipLocale } from "@/lib/membership-contract";
import type { AnnualContributionOption, MembershipInterval } from "@/lib/membership-contribution";
import { membershipCopy } from "@/lib/membership-copy";

export function RecurringMembershipCheckout({ state, amount, initialOption, locale, ownerId, taxNote, editorial }: {
  state: "visitor" | "joining" | "ready";
  amount: number;
  initialOption?: AnnualContributionOption;
  locale: MembershipLocale;
  ownerId?: string;
  taxNote?: string | null;
  editorial?: boolean;
}) {
  const copy = membershipCopy[locale];
  const de = locale === "de";
  const [consent, setConsent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [publishAfterPayment, setPublishAfterPayment] = useState(false);
  useEffect(() => {
    setPublishAfterPayment(Boolean(readPublishingDraft(ownerId)?.pending));
  }, [ownerId]);

  async function checkout(value: number, interval: MembershipInterval, option?: AnnualContributionOption) {
    const target = `/membership?${new URLSearchParams({ amount: String(value), interval, lang: locale, ...(option ? { option } : {}) })}`;
    if (state !== "ready") {
      window.location.assign(`/${state === "visitor" ? "sign-in" : "join"}?next=${encodeURIComponent(target)}&lang=${locale}`);
      return;
    }
    if (consent !== `${interval}:${value}`) return setError(copy.consentError);
    setBusy(true);
    setError("");
    try {
      const pending = readPublishingDraft(ownerId)?.pending;
      const journey = pending && { attempt: pending.key, kind: pending.endpoint === "/api/listings" ? "offer" : "search" };
      const response = await fetch("/api/membership/checkout", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount: value, interval, locale, consent: MEMBERSHIP_TERMS_VERSION, journey, option }),
      });
      const result = await response.json() as { url?: string; code?: keyof typeof copy };
      if (result.url) {
        trackLaunchEvent("membership_checkout_annual");
        if (option) trackLaunchEvent(`membership_annual_${option}`);
        return window.location.assign(result.url);
      }
      setError((result.code && copy[result.code]) || copy.unavailable);
    } catch {
      setError(copy.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div aria-busy={busy}>
      <MembershipPicker editorial={editorial} locale={locale} initial={amount} initialOption={initialOption} taxNote={taxNote} onContinue={busy ? undefined : checkout}
        onContributionChange={() => { setConsent(null); setError(""); }}
        beforeAction={state === "ready" ? (value, interval) => (
          <div className="mt-5 space-y-3">
            {publishAfterPayment && <p className="text-sm">{locale === "de"
              ? "Sobald deine Zahlung bestätigt ist, veröffentlichen wir deinen Entwurf in diesem Browser."
              : "When your payment is confirmed, we’ll publish your draft in this browser."}</p>}
            <label className="flex items-start gap-2 text-sm leading-relaxed">
              <input type="checkbox" className="mt-1 accent-petrol" checked={consent === `${interval}:${value}`} onChange={(e) => setConsent(e.target.checked ? `${interval}:${value}` : null)} />
              <span>{de
                ? `Ich stimme zu, ${contribution(value * 100, locale)} pro Jahr zu zahlen. Meine Mitgliedschaft verlängert sich automatisch, bis ich kündige.`
                : `I agree to pay ${contribution(value * 100, locale)} per year. My membership renews automatically until I cancel.`}</span>
            </label>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <Link href={locale === "de" ? "/legal?lang=de#terms-membership" : "/legal?lang=en#terms-membership"} className="v6-link" target="_blank" rel="noopener">{copy.terms}</Link>
              <Link href={locale === "de" ? "/legal?lang=de#privacy" : "/legal?lang=en#privacy"} className="v6-link" target="_blank" rel="noopener">{locale === "de" ? "Datenschutzerklärung" : "Privacy Notice"}</Link>
            </div>
          </div>
        ) : undefined} />
      {error && <RetroError className="mt-4">{error}</RetroError>}
    </div>
  );
}
