"use client";

import { contactCopy } from "@/lib/contact-copy";
import { contactGateHref, searchContactGateHref } from "@/lib/member-gate";
import { RetroError } from "@/components/v6/retro-error";
import { useState } from "react";
import Link from "next/link";

import type { RevealedContact } from "@/lib/contact";

/**
 * Verified members can reveal a host's Telegram contact on demand.
 */
export function ContactReveal({
  listingId, kind = "offer", contactName, compact = false, overview = false, fullWidth = false, locale = "en",
  supportingText = "Connect directly and arrange the details together.",
  signedIn,
  member,
  onboardingAccepted,
  idCheckStatus,
}: {
  listingId: number;
  kind?: "offer" | "search";
  contactName?: string | null;
  compact?: boolean;
  overview?: boolean;
  fullWidth?: boolean;
  locale?: keyof typeof contactCopy;
  supportingText?: string;
  signedIn: boolean;
  member: boolean;
  onboardingAccepted: boolean;
  idCheckStatus: "none" | "submitted" | "verified" | "rejected";
}) {
  const [contact, setContact] = useState<RevealedContact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isSearch = kind === "search";
  const destination = isSearch ? `/requests/${listingId}` : `/listing/${listingId}`;
  const next = new URLSearchParams({ next: destination });
  const name = (contactName ?? "").trim().split(/\s+/)[0];
  const buttonLabel = contactCopy[locale].contact(name);
  const small = compact || overview;
  const buttonClass = small
    ? `btn ${overview ? "btn-secondary" : "btn-primary"} min-h-11 max-w-full whitespace-normal [overflow-wrap:anywhere] px-2 py-1 text-center text-sm leading-tight`
    : `btn btn-primary min-h-11 w-full whitespace-normal [overflow-wrap:anywhere] text-center ${fullWidth ? "" : "sm:w-auto"}`;
  const layout = fullWidth ? "grid w-full min-w-0 gap-2.5" : "flex items-center justify-between gap-4 flex-wrap";
  const gate = !signedIn
    ? isSearch ? searchContactGateHref(listingId) : contactGateHref(listingId)
    : !member || !onboardingAccepted ? `/join?${next}`
    : idCheckStatus !== "verified" ? `/verify?${next}` : null;

  if (small && gate) return <Link href={gate} className={buttonClass}>{buttonLabel}</Link>;

  if (!signedIn) {
    return (
      <div className={layout}>
        <p className="text-sm text-ink-soft">Members say hello on Telegram.</p>
        <Link href={isSearch ? searchContactGateHref(listingId) : contactGateHref(listingId)} className={buttonClass}>{buttonLabel}</Link>
      </div>
    );
  }

  if (!member || !onboardingAccepted) {
    return (
      <div className={layout}>
        <p className="text-sm text-ink-soft">
          Finish setting up your account to message other members.
        </p>
        <Link href={`/join?${next}`} className={buttonClass}>{buttonLabel}</Link>
      </div>
    );
  }

  if (idCheckStatus !== "verified") {
    const pending = idCheckStatus === "submitted";
    return (
      <div className={layout}>
        <p className="text-sm text-ink-soft">
          {pending ? "Verification pending. We'll notify you on Telegram after review."
            : "Verify your ID for free to message this member."}
        </p>
        <Link href={`/verify?${next}`} className={buttonClass}>
          {buttonLabel}
        </Link>
      </div>
    );
  }

  const channel = contact?.channels[0];
  if (channel) {
    return (
      <a href={channel.url} target="_blank" rel="noopener noreferrer" className={buttonClass}>
        {buttonLabel}
      </a>
    );
  }

  async function reveal() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/${isSearch ? "requests" : "listings"}/${listingId}/contact`, { method: "POST" });
      const body = await response.json() as { error?: string } & RevealedContact;
      if (!response.ok) setError(body.error ?? "Couldn’t load that just now.");
      else setContact(body);
    } catch {
      setError("Couldn’t load that just now. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={layout}>
      {fullWidth && <p className="text-sm text-ink-soft">{supportingText}</p>}
      {!small && !fullWidth && <div>
        <p className="font-semibold">Interested? Say hello.</p>
        <p className="text-sm text-ink-soft">
          Connect directly and arrange the details together.
        </p>
        {error && <RetroError className="mt-1.5">{error}</RetroError>}
      </div>}
      {(small || fullWidth) && error && <RetroError className="mt-1.5">{error}</RetroError>}
      <button type="button" onClick={reveal} disabled={loading} className={buttonClass}>
        {loading ? "Opening contact…" : buttonLabel}
      </button>
    </div>
  );
}
