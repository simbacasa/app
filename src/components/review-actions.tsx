"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { REPLY_MAX } from "@/lib/experience-questions";
import { ReportButton } from "./report-button";
import { RetroError } from "./v6/retro-error";

export async function patchReview(id: number, body: { action: "reply" | "side"; text: string }) {
  const response = await fetch(`/api/reviews/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "That didn’t go through. Try again.");
}

/** For the person a review is about: one public reply, and a report to our team. Emptying the reply takes it back. */
export function ReviewActions({ reviewId, reply }: { reviewId: number; reply: string | null }) {
  const router = useRouter();
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (busy || text === null) return;
    setBusy(true);
    setError("");
    try {
      await patchReview(reviewId, { action: "reply", text: text.trim() });
      setText(null);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That didn’t go through. Try again.");
    } finally { setBusy(false); }
  }

  if (text === null) return <div className="flex flex-wrap gap-x-4">
    <button type="button" className="v6-link action-text min-h-11 text-sm text-ink-muted" onClick={() => setText(reply ?? "")}>{reply ? "Change your reply" : "Reply"}</button>
    <ReportButton kind="review" reviewId={reviewId} />
  </div>;
  return <form className="mt-2 space-y-2" onSubmit={event => { event.preventDefault(); void save(); }}>
    <label className="block">
      <span className="label">Your reply</span>
      <textarea className="field" rows={3} maxLength={REPLY_MAX} value={text} onChange={event => setText(event.target.value)} />
    </label>
    <p className="text-sm text-ink-muted">All approved members can read it below the review.{reply && " Leave it empty to remove your reply."}</p>
    {error && <RetroError>{error}</RetroError>}
    <button className="btn btn-secondary" disabled={busy || (!reply && !text.trim())}>Save reply</button>
    <button type="button" className="v6-link action-text ml-2 min-h-11" disabled={busy} onClick={() => setText(null)}>Cancel</button>
  </form>;
}
