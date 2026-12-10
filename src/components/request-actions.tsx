"use client";

import { PublishingQuickStart } from "@/components/publishing-quick-start";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * A seeker's own request: Edit (where it can also be deleted) and its status.
 * Once its dates have passed there is nothing to reopen: the way forward is a
 * new request with new dates.
 */
export function RequestActions({ id, status, datesPassed }:
  { id: number; status: string; datesPassed: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const [offerContribution, setOfferContribution] = useState(false);
  const [error, setError] = useState("");

  async function setStatus(next: "open" | "found") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error ?? "Couldn’t update your post.");
        return;
      }
      setOfferContribution(Boolean(result?.offerVoluntaryContribution));
      router.refresh();
    } catch { setError("Couldn’t update your post."); }
    finally { setBusy(false); }
  }

  if (offerContribution) return (
    <div className="card space-y-3 p-4">
      <h3 className="v6-h2">You found a home!</h3>
      <p>If you’d like to help us make more connections like yours possible, you can become an annual member.</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/membership" className="btn btn-primary">Choose your contribution</Link>
        <button type="button" className="btn btn-secondary" onClick={() => setOfferContribution(false)}>Maybe later</button>
      </div>
    </div>
  );

  // Like a place's card: Edit on the left (deleting is inside it), the one
  // action that matters on the right, in gold.
  const editLink = <Link href={`/requests/${id}/edit`} className="btn btn-secondary">Edit</Link>;

  if (datesPassed) {
    return (
      <div className="btn-row">
        {editLink}
        <PublishingQuickStart kind="search" className="btn btn-primary">Post new dates</PublishingQuickStart>
      </div>
    );
  }
  if (status === "open") {
    return (
      <div className="btn-row">
        {editLink}
        {error && <p role="alert">{error}</p>}
        <button onClick={() => setStatus("found")} disabled={busy} className="btn btn-gold">
          I found a place
        </button>
      </div>
    );
  }
  return (
    <div className="btn-row">
      {editLink}
      {error && <p role="alert">{error}</p>}
      <button onClick={() => setStatus("open")} disabled={busy} className="btn btn-secondary">
        Still looking
      </button>
    </div>
  );
}
