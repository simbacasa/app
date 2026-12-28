"use client";

import { FieldWarning } from "@/components/v6/field-warning";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { contribution } from "@/lib/membership-contract";
import { RetroDialog } from "./v6/retro-dialog";

export type MemberChoice = {
  action: string;
  label: string;
  categories?: Record<string, string>;
  category?: string;
  context?: string;
};

export function HqMemberActions({ target, name, profile, choices, impact }: {
  target: string;
  name: string;
  profile?: string;
  choices: MemberChoice[];
  impact?: { removed?: boolean; offers: number; searches: number; billing: string | null; refundCents: number };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<MemberChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stillInGroup, setStillInGroup] = useState(false);
  const suspending = selected?.action === "suspend";
  const removing = selected?.action === "remove";
  const deleting = selected?.action === "delete" || selected?.action === "delete-and-flag";
  const retaining = selected?.action === "delete-and-flag" || selected?.action === "correct-retained-flag";

  function finish() {
    setStillInGroup(false);
    router.refresh();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/admin/members", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, target, action: selected.action }),
      });
      const body = await result.json().catch(() => null);
      if (!result.ok) throw new Error(body?.error || "The member action could not be completed.");
      setSelected(null);
      // Refreshing takes their row away, and this with it, so it waits until it has been read.
      if (body?.removeFromGroupByHand) return setStillInGroup(true);
      router.refresh();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "The member action could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="relative shrink-0">
      <button type="button" className="btn btn-secondary min-h-11" aria-expanded={open}
        onClick={() => setOpen(!open)} onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>Actions</button>
      {open && <ul className="absolute right-0 z-10 mt-1 min-w-48 border border-petrol bg-paper p-1 shadow-sm"
        onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
        {profile && <li><Link href={profile} className="v6-link flex min-h-11 items-center px-2" onClick={() => setOpen(false)}>View profile</Link></li>}
        {choices.map(choice => <li key={choice.action}>
          <button type="button" className="v6-link min-h-11 w-full px-2 text-left" onClick={() => {
            setOpen(false); setError(""); setSelected(choice);
          }}>{choice.label}</button>
        </li>)}
      </ul>}
    </div>
    {selected && <RetroDialog title={suspending ? `Suspend ${name}?` : removing ? `Remove ${name}?` : selected.label} onClose={() => setSelected(null)} busy={busy} writing lockScroll>
      <form className="space-y-3" onSubmit={submit}>
        {suspending ? (
          <p>This member will temporarily lose community access and their listings will be hidden. You can restore their account at any time. A paid membership keeps running without a refund, but no renewal is charged while they are suspended. We tell them by Telegram and email.</p>
        ) : removing ? <>
          <p>Their membership ends now. No further payments are taken and their posts are hidden. They can still sign in to see what happened and contact us.</p>
          <p>Use this for a serious or repeated breach. They can’t join again with the same Telegram account or email address. If it was a mistake, you can let them back in.</p>
          <p className="font-medium">{impact && impact.refundCents > 0
            ? `Refund for unused days: ${contribution(impact.refundCents, "en")}` : "There are no unused paid days to refund."}</p>
          {impact && impact.refundCents > 0 && <p className="text-sm">The money goes back to their original payment method. This can’t be undone. A voluntary joining contribution isn’t refunded.</p>}
        </> : <p className="font-medium">{name}</p>}
        {deleting && <>
          <p>Access, invitations and active sessions will end. Posts leave discovery and the account deletion workflow will remove eligible data and stop future subscription charges.</p>
          {impact && impact.refundCents > 0 && <p className="font-medium">Refund for unused days: {contribution(impact.refundCents, "en")}</p>}
          {impact && <p className="text-sm">{impact.offers} active offers · {impact.searches} active searches · Publishing membership {impact.billing?.replaceAll("_", " ") ?? "none"}</p>}
          {impact?.removed && <p className="font-medium">This also ends the block. They could join again.</p>}
          {retaining && <p>A private safety flag will be retained for manual review of future applications.</p>}
        </>}
        {selected.categories && <label className="block">
          <span className="label">Safety reason</span>
          <select name="category" className="field" required defaultValue={selected.category ?? ""}>
            <option value="">Choose a reason</option>
            {Object.entries(selected.categories).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>}
        <label className="block">
          <span className="label">{suspending ? "Reason, sent to the member (optional)" : retaining ? "Why this record needs to be retained" : selected.action === "flag" ? "Reason for this safety flag" : removing ? "Reason, sent to the member by email" : "Reason for this decision"}</span>
          <textarea name="reason" className="field" rows={3} maxLength={500} required={!suspending}
            defaultValue={retaining || selected.action === "flag" ? selected.context : undefined} />
        </label>
        {suspending || removing ? (
          <details>
            <summary className="v6-link cursor-pointer text-sm">Internal note (optional)</summary>
            <textarea name="notes" aria-label="Internal note" className="field mt-2" rows={2} maxLength={500} />
          </details>
        ) : <p className="text-sm text-ink-muted">Keep it brief. Leave out contact details and information from identity documents.</p>}
        {error && <FieldWarning>{error}</FieldWarning>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setSelected(null)}>Cancel</button>
          <button className={deleting || removing ? "btn btn-danger" : "btn btn-primary"} disabled={busy}>{removing && impact && impact.refundCents > 0 ? "Remove and refund" : selected.label}</button>
        </div>
      </form>
    </RetroDialog>}
    {stillInGroup && <RetroDialog title={`${name} was deleted`} onClose={finish} lockScroll>
      <div className="space-y-3">
        <p>They may still be in the Telegram group, because Telegram didn’t let us take them out. Please check, and remove them there by hand.</p>
        <p>Make a note of the name now. HQ no longer has it.</p>
        <button type="button" className="btn btn-primary" onClick={finish}>Got it</button>
      </div>
    </RetroDialog>}
  </>;
}
