"use client";

import { contactGateHref } from "@/lib/member-gate";
import { RetroError } from "@/components/v6/retro-error";
import { useState } from "react";
import Link from "next/link";

interface Contact {
  method: "telegram";
  handle: string;
  url: string;
  hostName: string | null;
}

/**
 * Verified members can reveal a host's Telegram contact on demand.
 */
export function ContactReveal({
  listingId,
  signedIn,
  member,
  onboardingAccepted,
  hasContact,
  idCheckStatus,
}: {
  listingId: number;
  signedIn: boolean;
  member: boolean;
  onboardingAccepted: boolean;
  hasContact: boolean;
  idCheckStatus: "none" | "submitted" | "verified" | "rejected";
}) {
  const [contact, setContact] = useState<Contact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!signedIn) {
    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-ink-soft">Members say hello on Telegram.</p>
        <Link href={contactGateHref(listingId)} className="btn btn-primary w-full sm:w-auto">Say hello</Link>
      </div>
    );
  }

  if (!member || !onboardingAccepted) {
    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-ink-soft">
          Finish setting up your account to contact hosts.
        </p>
        <Link href={`/join?next=/listing/${listingId}`} className="btn btn-secondary w-full sm:w-auto">Continue setup</Link>
      </div>
    );
  }

  if (!hasContact) {
    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-ink-soft">
          Set a Telegram username first, so hosts can reply to you.
        </p>
        <Link href="/profile" className="btn btn-primary w-full sm:w-auto">How to</Link>
      </div>
    );
  }

  if (idCheckStatus !== "verified") {
    const pending = idCheckStatus === "submitted";
    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-ink-soft">
          {pending ? "Verification pending. We'll notify you on Telegram after review."
            : "Verify your ID for free to contact the host."}
        </p>
        <Link href={`/verify?next=/listing/${listingId}`} className="btn btn-primary w-full sm:w-auto">
          {pending ? "View verification status" : "Verify your ID"}
        </Link>
      </div>
    );
  }

  if (contact) {
    const label = "Telegram";
    return (
      <div>
        <p className="text-sm text-ink-soft">
          Message {contact.hostName ?? "the host"} on {label}:
        </p>
        <a href={contact.url} target="_blank" rel="noopener noreferrer"
           className="btn btn-primary w-full sm:w-auto mt-3">
          Open {label}
        </a>
        <p className="mt-2 text-xs text-ink-faint">{contact.handle}</p>
      </div>
    );
  }

  async function reveal() {
    setLoading(true);
    setError(null);
    const response = await fetch(`/api/listings/${listingId}/contact`, { method: "POST" });
    const body = (await response.json()) as { error?: string } & Contact;
    if (!response.ok) setError(body.error ?? "Couldn't load that just now.");
    else setContact(body);
    setLoading(false);
  }

  return (
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <div>
        <p className="font-semibold">Interested? Say hello.</p>
        <p className="text-sm text-ink-soft">
          You&apos;ll arrange everything directly with the host. We&apos;re not involved after this.
        </p>
        {error && <RetroError className="mt-1.5">{error}</RetroError>}
      </div>
      <button onClick={reveal} disabled={loading} className="btn btn-primary w-full sm:w-auto">
        {loading ? "…" : "Say hello"}
      </button>
    </div>
  );
}
