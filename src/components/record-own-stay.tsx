"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { NextStep, nextStepTile } from "./next-step-tile";
import { claimNote } from "@/lib/stay-claim-copy";
import { KeysScene } from "./keys-scene";
import { HomePicker, type Choice } from "./member-picker";
import { datesReady, NO_DATES, StayPeriodFields } from "./stay-date-fields";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";

/** For guests without a search post, or who closed theirs without saying whose home it was. */
export function RecordOwnStay() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [home, setHome] = useState<Choice | null>(null);
  const [dates, setDates] = useState([NO_DATES]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [discarding, setDiscarding] = useState(false);
  const started = home !== null || dates.length > 1 || dates.some(({ startsOn, endsOn }) => startsOn || endsOn);

  function close() {
    setOpen(false); setHome(null); setDates([NO_DATES]); setError(""); setNote(""); setDiscarding(false);
  }
  function leave() {
    if (started && !note) setDiscarding(true);
    else close();
  }
  async function save() {
    if (home?.kind !== "member") return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/stay-claims", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listing: home.id, periods: dates }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) { setError(body?.error ?? "That didn’t go through. Try again."); return; }
      setNote(claimNote(body.claim));
      router.refresh();
    } catch { setError("That didn’t go through. Try again."); } finally { setBusy(false); }
  }

  return <>
    <button type="button" className={nextStepTile} onClick={() => setOpen(true)}>
      <NextStep picture="stay" label="Add your stay" question="Staying with a member?" />
    </button>
    {open && <RetroDialog title="Your stay" onClose={leave} busy={busy} writing={!note} topAction lockScroll footer={<div className="btn-row">
      {note ? <button type="button" className="btn btn-primary" onClick={close}>Done</button> : <>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={leave}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={busy || !home || !dates.every(period => datesReady(period))} onClick={() => void save()}>{busy ? "Sending…" : "Confirm with host"}</button>
      </>}
    </div>}>
      {note ? <p role="status">{note}</p> : <>
        <KeysScene picked={home !== null} />
        <p className="mb-3 text-sm text-ink-soft">We’ll ask your host to confirm it. Then you can both write a review after the stay.</p>
        <HomePicker choice={home} onChoose={setHome} outside={false} />
        <StayPeriodFields className="mt-4" value={dates} onChange={next => { setDates(next); setError(""); }} />
        {error && <RetroError className="mt-3">{error}</RetroError>}
      </>}
    </RetroDialog>}
    {open && discarding && <RetroDialog title="Discard these details?" onClose={() => setDiscarding(false)} compactFooter closeLabel="Keep editing"
      footer={<div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => setDiscarding(false)}>Keep editing</button>
        <button type="button" className="btn btn-secondary" onClick={close}>Discard</button>
      </div>}>
      <p>What you’ve filled in hasn’t been sent to your host yet.</p>
    </RetroDialog>}
  </>;
}
