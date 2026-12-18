"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supportStatuses, supportStatusLabels } from "@/lib/support-topics";
import { RetroError } from "@/components/v6/retro-error";

export function HqSupportControls({ kind, id, status, notes, email, canWrite }: {
  kind: "contact" | "report";
  id: string | number;
  status: (typeof supportStatuses)[number];
  notes: string;
  email?: string | null;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const statuses = kind === "contact" ? supportStatuses : status === "resolved" ? ["resolved"] as const : ["new", "in-progress"] as const;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await fetch("/api/admin/support", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, kind, id }) });
      if (!result.ok) throw new Error();
      setNotice("Saved.");
      router.refresh();
    } catch { setError("Couldn’t save. Refresh and try again."); }
    finally { setBusy(false); }
  }

  return <div className="mt-3 space-y-2 text-sm">
    <p>Status: {supportStatusLabels[status]}</p>
    {email && <p className="break-all">{email} · <a className="v6-link"
      href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("SimbaCasa support")}`}>Reply by email</a>
      <span className="text-ink-muted"> from hello@simbacasa.com</span></p>}
    {canWrite ? <details>
      <summary className="cursor-pointer">Update status or private notes</summary>
      <form className="mt-2 space-y-2" onSubmit={save}>
        <label className="block"><span className="label">Status</span>
          <select className="field" name="status" defaultValue={status}>
            {statuses.map(value => <option value={value} key={value}>{supportStatusLabels[value]}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Private internal notes</span>
          <textarea className="field" name="notes" defaultValue={notes} rows={2} maxLength={2000} />
        </label>
        {kind === "report" && status !== "resolved" && <p>Use the moderation actions below to resolve this report.</p>}
        {error && <RetroError>{error}</RetroError>}
        {notice && <p role="status">{notice}</p>}
        <button className="btn btn-secondary" type="submit" disabled={busy}>Save</button>
      </form>
    </details> : notes && <p className="whitespace-pre-wrap break-words">Private notes: {notes}</p>}
  </div>;
}
