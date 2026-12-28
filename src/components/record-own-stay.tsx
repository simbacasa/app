"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { claimNote } from "@/lib/stay-claim-copy";
import { HomePicker, type Choice } from "./member-picker";
import { datesReady, StayDateFields } from "./stay-date-fields";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";

/** For guests without a search post, or who closed theirs without saying whose home it was. */
export function RecordOwnStay() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [home, setHome] = useState<Choice | null>(null);
  const [dates, setDates] = useState({ startsOn: "", endsOn: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  function close() {
    setOpen(false); setHome(null); setDates({ startsOn: "", endsOn: "" }); setError(""); setNote("");
  }
  async function save() {
    if (home?.kind !== "member") return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/stay-claims", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listing: home.id, ...dates }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) { setError(body?.error ?? "That didn’t go through. Try again."); return; }
      setNote(claimNote(body.claim));
      router.refresh();
    } catch { setError("That didn’t go through. Try again."); } finally { setBusy(false); }
  }

  return <div className="mt-4 text-sm">
    <span>Staying with a SimbaCasa member?</span>{" "}
    <button type="button" className="v6-link min-h-11" onClick={() => setOpen(true)}>Tell us whose home it is</button>
    {open && <RetroDialog title="Your stay" onClose={close} busy={busy} lockScroll footer={<div className="btn-row">
      {note ? <button type="button" className="btn btn-primary" onClick={close}>Done</button> : <>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={close}>Cancel</button>
        <button type="button" className="btn btn-gold" disabled={busy || !home || !datesReady(dates)} onClick={() => void save()}>{busy ? "Sending…" : "Ask them to confirm"}</button>
      </>}
    </div>}>
      {note ? <p role="status">{note}</p> : <>
        <p className="mb-4 text-sm text-ink-soft">We’ll ask your host to confirm it. Then you can both write a review after the stay.</p>
        <HomePicker choice={home} onChoose={setHome} outside={false} />
        <StayDateFields className="mt-4" value={dates} onChange={setDates} />
        {error && <RetroError className="mt-3">{error}</RetroError>}
      </>}
    </RetroDialog>}
  </div>;
}
