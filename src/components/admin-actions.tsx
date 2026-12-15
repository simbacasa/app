"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { RetroDialog } from "./v6/retro-dialog";

type Choice = { action: string; label: string; danger?: boolean };

export function HqActions({ choices, target }: {
  choices: readonly Choice[];
  target: Record<string, string | number | undefined>;
}) {
  const router = useRouter();
  const [selected, select] = useState<Choice | null>(null);
  const [reason, setReason] = useState("");
  const [question, setQuestion] = useState("");
  const needsQuestion = selected?.action === "request-application-info";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selected || !reason.trim() || (needsQuestion && !question.trim()) || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...target, action: selected.action, reason: reason.trim(), ...(needsQuestion ? { question: question.trim() } : {}) }),
      });
      if (!result.ok) {
        const body = await result.json().catch(() => null);
        throw new Error(body?.error || "Couldn’t save the decision.");
      }
      select(null);
      router.refresh();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn’t save the decision.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="flex flex-wrap gap-2">
      {choices.map(choice => <button key={choice.action} type="button" className={choice.danger ? "btn btn-danger" : "btn btn-secondary"}
        onClick={() => { setReason(""); setQuestion(""); setError(""); select(choice); }}>{choice.label}</button>)}
    </div>
    {selected && <RetroDialog title={selected.label} onClose={() => select(null)} busy={busy} lockScroll>
      <form className="space-y-3" onSubmit={submit}>
        {selected.action === "approve-and-welcome" && <p className="text-sm">Confirm that you have reviewed the community application and that the ID and selfie show the same person.</p>}
        {needsQuestion && <label className="block">
          <span className="label">Question for the applicant</span>
          <textarea className="field" rows={3} maxLength={500} required value={question} onChange={event => setQuestion(event.target.value)} />
        </label>}
        <label className="block">
          <span className="label">Reason for this decision</span>
          <textarea className="field" rows={3} maxLength={500} required value={reason} onChange={event => setReason(event.target.value)} />
        </label>
        <p className="text-sm text-ink-muted">Keep the reason brief. Leave out contact details and information from identity documents.</p>
        {error && <p role="alert" className="field-validation-message">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => select(null)}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !reason.trim() || (needsQuestion && !question.trim())}>Confirm decision</button>
        </div>
      </form>
    </RetroDialog>}
  </>;
}

export function AdminActions({ reportId, listingId, hostId, hidden, recentMfa = true }: {
  reportId: number; listingId: number; hostId: string; hidden: boolean; recentMfa?: boolean;
}) {
  return <HqActions target={{ reportId, listingId, hostId }} choices={recentMfa ? [
    { action: "dismiss", label: "Dismiss report" },
    { action: hidden ? "unhide" : "hide", label: hidden ? "Restore offer" : "Hide offer" },
    { action: "ban", label: "Suspend host and hide offers", danger: true },
  ] : [{ action: "dismiss", label: "Dismiss report" }]} />;
}

export function FeedbackHandledButton({ feedbackId }: { feedbackId: number }) {
  return <HqActions target={{ feedbackId }} choices={[{ action: "feedback-handled", label: "Mark as handled" }]} />;
}
