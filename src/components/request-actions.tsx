"use client";

import { PublishingQuickStart } from "@/components/publishing-quick-start";

import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";
import { connectionCopy, type ConnectionLanguage } from "@/lib/connection-copy";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * A seeker's own request: Edit (where it can also be deleted) and its status.
 * Once its dates have passed there is nothing to reopen: the way forward is a
 * new request with new dates.
 */
export function RequestActions({ id, status, datesPassed, language = "en" }:
  { id: number; status: string; datesPassed: boolean; language?: ConnectionLanguage }) {
  const copy = connectionCopy[language];
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const [offerContribution, setOfferContribution] = useState(false);
  const [error, setError] = useState("");

  function closeConfirmation() {
    setConfirming(false);
    setError("");
  }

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
      setConfirming(false);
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
      <>
        <div className="btn-row">
          {editLink}
          <button type="button" onClick={() => setConfirming(true)} className="btn btn-gold">
            {language === "de" ? "Termine als gefunden markieren" : "Mark dates as found"}
          </button>
        </div>
        {confirming && (
          <RetroDialog title={copy.seekerTitle} busy={busy} onClose={closeConfirmation} footer={
            <div className="btn-row">
              <button type="button" onClick={closeConfirmation} disabled={busy} className="btn btn-secondary">{copy.cancel}</button>
              <button type="button" onClick={() => setStatus("found")} disabled={busy} className="btn btn-gold">
                {busy ? copy.saving : copy.confirmFound}
              </button>
            </div>
          }>
            <p className="text-sm text-ink-soft">{copy.seekerBody}</p>
            <p className="mt-3 text-sm text-ink-muted">{copy.paymentNote}</p>
            {error && <RetroError className="mt-3">{error}</RetroError>}
          </RetroDialog>
        )}
      </>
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
