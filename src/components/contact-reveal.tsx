"use client";

import { contactGateHref, searchContactGateHref } from "@/lib/member-gate";
import { RetroError } from "@/components/v6/retro-error";
import { useState } from "react";
import Link from "next/link";

import type { RevealedContact } from "@/lib/contact";

/**
 * Verified members can reveal a host's Telegram contact on demand.
 */
export function ContactReveal({
  listingId, searchName,
  signedIn,
  member,
  onboardingAccepted,
  idCheckStatus,
}: {
  listingId: number;
  searchName?: string;
  signedIn: boolean;
  member: boolean;
  onboardingAccepted: boolean;
  idCheckStatus: "none" | "submitted" | "verified" | "rejected";
}) {
  const [contact, setContact] = useState<RevealedContact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isSearch = searchName !== undefined;
  const destination = isSearch ? `/requests/${listingId}` : `/listing/${listingId}`;
  const next = new URLSearchParams({ next: destination });
  const buttonLabel = isSearch ? `Write ${searchName}` : "Say hello";

  if (!signedIn) {
    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-ink-soft">Members say hello on Telegram.</p>
        <Link href={isSearch ? searchContactGateHref(listingId) : contactGateHref(listingId)} className="btn btn-primary w-full sm:w-auto">{buttonLabel}</Link>
      </div>
    );
  }

  if (!member || !onboardingAccepted) {
    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-ink-soft">
          Finish setting up your account to message other members.
        </p>
        <Link href={`/join?${next}`} className="btn btn-secondary w-full sm:w-auto">Continue setup</Link>
      </div>
    );
  }

  if (idCheckStatus !== "verified") {
    const pending = idCheckStatus === "submitted";
    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-ink-soft">
          {pending ? "Verification pending. We'll notify you on Telegram after review."
            : "Verify your ID for free to message this member."}
        </p>
        <Link href={`/verify?${next}`} className="btn btn-primary w-full sm:w-auto">
          {pending ? "View verification status" : "Verify your ID"}
        </Link>
      </div>
    );
  }

  const channel = contact?.channels[0];
  if (contact && channel) {
    const label = "Telegram";
    return (
      <div>
        <p className="text-sm text-ink-soft">
          Message {contact.hostName ?? "this member"} on {label}:
        </p>
        <a href={channel.url} target="_blank" rel="noopener noreferrer"
           className="btn btn-primary w-full sm:w-auto mt-3">
          Open {label}
        </a>
        <p className="mt-2 text-xs text-ink-faint">{channel.handle}</p>
      </div>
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
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <div>
        <p className="font-semibold">Interested? Say hello.</p>
        <p className="text-sm text-ink-soft">
          You&apos;ll arrange everything directly with the other member on Telegram.
        </p>
        {error && <RetroError className="mt-1.5">{error}</RetroError>}
      </div>
      <button onClick={reveal} disabled={loading} className="btn btn-primary w-full sm:w-auto">
        {loading ? "Opening contact…" : buttonLabel}
      </button>
    </div>
  );
}
