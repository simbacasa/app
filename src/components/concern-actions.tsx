"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FieldWarning } from "@/components/v6/field-warning";
import { concernOutcomes, HOLD_REASON_MAX } from "@/lib/concern-policy";
import { RetroDialog } from "./v6/retro-dialog";

const labels = {
  "feedback-handled": "Close concern",
  "concern-hold": "Keep for a legal claim",
  "concern-release": "Stop keeping it",
} as const;
type Action = keyof typeof labels;

/** HQ: close a concern about a stay, or keep it for a specific legal claim with a review day. */
export function ConcernActions({ feedbackId, open, hold, accountGone, dates }: {
  feedbackId: number; open: boolean; hold: { reason: string; until: string } | null; accountGone: boolean;
  /** First and last possible review day. */
  dates: { min: string; max: string };
}) {
  const router = useRouter();
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const actions: Action[] = [...(open ? ["feedback-handled" as const] : []), "concern-hold", ...(hold ? ["concern-release" as const] : [])];
  const label = (name: Action) => name === "concern-hold" && hold ? "Change reason or review day" : labels[name];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || busy) return;
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/admin", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, action, feedbackId }),
      });
      if (!result.ok) throw new Error((await result.json().catch(() => null))?.error || "Couldn’t save that.");
      setAction(null);
      router.refresh();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn’t save that.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="flex flex-wrap gap-2">
      {actions.map(name => <button key={name} type="button" className="btn btn-secondary"
        onClick={() => { setError(""); setAction(name); }}>{label(name)}</button>)}
    </div>
    {action && <RetroDialog title={label(action)} onClose={() => setAction(null)} busy={busy} writing={action === "concern-hold"} lockScroll>
      <form className="space-y-3" onSubmit={submit}>
        {action === "feedback-handled" && <label className="block">
          <span className="label">How did it end?</span>
          <select name="outcome" className="field" required defaultValue="">
            <option value="" disabled>Select an outcome</option>
            {Object.entries(concernOutcomes).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>}
        {action === "concern-hold" && <>
          <p className="text-sm">Only if we need it for a specific legal claim. We never keep one just in case.</p>
          <label className="block">
            <span className="label">Which claim, and why do we need this?</span>
            <textarea name="reason" className="field" rows={3} maxLength={HOLD_REASON_MAX} required defaultValue={hold?.reason} />
          </label>
          <label className="block">
            <span className="label">Look at it again on</span>
            <input name="until" type="date" className="field" required min={dates.min} max={dates.max} defaultValue={hold && hold.until >= dates.min ? hold.until : undefined} />
          </label>
        </>}
        {action !== "concern-hold" && <p className="text-sm">
          {accountGone ? "One of the two accounts is deleted, so this deletes the concern right away. It can’t be brought back."
            : "It’s deleted six months after it was closed, or as soon as one of the two accounts is deleted."}
        </p>}
        {error && <FieldWarning>{error}</FieldWarning>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setAction(null)}>Cancel</button>
          <button className={accountGone && action !== "concern-hold" ? "btn btn-danger" : "btn btn-primary"} disabled={busy}>
            {action === "concern-hold" ? "Keep it" : accountGone ? "Delete concern" : label(action)}</button>
        </div>
      </form>
    </RetroDialog>}
  </>;
}
