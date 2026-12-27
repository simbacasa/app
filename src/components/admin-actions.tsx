"use client";

import { FieldWarning } from "@/components/v6/field-warning";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { hidingReasons } from "@/lib/post-moderation-policy";
import { RetroDialog } from "./v6/retro-dialog";

type Choice = { action: string; label: string; danger?: boolean; primary?: boolean };

export function HqActions({ choices, target }: {
  choices: readonly Choice[];
  target: Record<string, string | number | undefined>;
}) {
  const router = useRouter();
  const [selected, select] = useState<Choice | null>(null);
  const [reason, setReason] = useState("");
  const [reasonCode, setReasonCode] = useState("");
  const [notes, setNotes] = useState("");
  const [memberExplanation, setMemberExplanation] = useState("");
  const [question, setQuestion] = useState("");
  const needsQuestion = selected?.action === "request-application-info";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const moderationSuspension = selected?.action === "ban";
  const hiding = selected?.action === "hide";
  const moderating = hiding || selected?.action === "unhide";
  const approving = selected?.action === "approve" || selected?.action === "approve-and-welcome" || selected?.action === "verify-id";
  const reasonRequired = !approving && (!hiding || reasonCode === "other");
  const canSubmit = (!hiding || Boolean(reasonCode)) && (!reasonRequired || Boolean(reason.trim()))
    && (!needsQuestion || Boolean(question.trim())) && (!moderationSuspension || Boolean(memberExplanation.trim()));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selected || !canSubmit || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...target, action: selected.action, reason: reasonRequired ? reason.trim() : "", ...(moderating ? { reasonCode, notes } : {}), ...(moderationSuspension ? { memberExplanation: memberExplanation.trim() } : {}), ...(needsQuestion ? { question: question.trim() } : {}) }),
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
      {choices.map(choice => <button key={choice.action} type="button" className={choice.danger ? "btn btn-danger" : choice.primary ? "btn btn-primary" : "btn btn-secondary"}
        onClick={() => { setReason(""); setReasonCode(""); setNotes(""); setQuestion(""); setMemberExplanation(""); setError(""); select(choice); }}>{choice.label}</button>)}
    </div>
    {selected && <RetroDialog title={selected.label} onClose={() => select(null)} busy={busy} lockScroll>
      <form className="space-y-3" onSubmit={submit}>
        {selected.action === "approve-and-welcome" && <div className="space-y-2 text-sm">
          <p>Confirm that you have reviewed the application and that the ID and selfie show the same person.</p>
          <p>The account activates when the email is confirmed and the joining contribution is paid or waived.</p>
        </div>}
        {selected.action === "approve" && <p className="text-sm">Confirm that you have reviewed the application.</p>}
        {selected.action === "verify-id" && <p className="text-sm">Confirm that the ID and selfie show the same person.</p>}
        {needsQuestion && <label className="block">
          <span className="label">Question for the applicant</span>
          <textarea className="field" rows={3} maxLength={500} required value={question} onChange={event => setQuestion(event.target.value)} />
        </label>}
        {hiding && <label className="block">
          <span className="label">Reason for hiding</span>
          <select className="field" required value={reasonCode} onChange={event => setReasonCode(event.target.value)}>
            <option value="">Select a reason</option>
            {Object.entries(hidingReasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>}
        {reasonRequired && <label className="block">
          <span className="label">{hiding ? "Reason, sent to the member" : "Reason for this decision"}</span>
          <textarea className="field" rows={3} maxLength={500} required value={reason} onChange={event => setReason(event.target.value)} />
        </label>}
        {moderationSuspension && <label className="block">
          <span className="label">Explanation to send to the member</span>
          <textarea className="field" rows={3} maxLength={500} required value={memberExplanation} onChange={event => setMemberExplanation(event.target.value)} />
        </label>}
        {moderating && <p className="text-sm">We tell the owner by Telegram, or by email if Telegram can’t reach them.</p>}
        {moderating && <label className="block">
          <span className="label">Internal notes (optional)</span>
          <textarea className="field" rows={3} maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} />
        </label>}
        {!approving && <p className="text-sm text-ink-muted">Keep the reason brief. Leave out contact details and information from identity documents.</p>}
        {error && <FieldWarning>{error}</FieldWarning>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => select(null)}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !canSubmit}>{moderating ? selected.label : "Confirm decision"}</button>
        </div>
      </form>
    </RetroDialog>}
  </>;
}

export function AdminActions({ reportId, listingId, postKind, hostId, hidden, recentMfa = true }: {
  reportId: number; listingId?: number; postKind?: "offer" | "search"; hostId?: string; hidden?: boolean; recentMfa?: boolean;
}) {
  return <HqActions target={{ reportId, listingId, postKind, hostId }} choices={[
    { action: "dismiss", label: "Dismiss report" },
    { action: "resolve-report", label: "Record action taken" },
    ...(recentMfa && listingId ? [{ action: hidden ? "unhide" : "hide", label: hidden ? "Restore listing" : "Hide listing" }] : []),
    ...(recentMfa && hostId ? [{ action: "ban", label: "Suspend member for moderation", danger: true }] : []),
  ]} />;
}

export function FeedbackHandledButton({ feedbackId }: { feedbackId: number }) {
  return <HqActions target={{ feedbackId }} choices={[{ action: "feedback-handled", label: "Mark as handled" }]} />;
}
