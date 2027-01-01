"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { RetroError } from "@/components/v6/retro-error";
import { GUEST_NOTE_MAX, type HouseNote } from "@/lib/house-notes";
import { Fridge, noteClass, NoteText } from "./fridge";
import { TakeAlong } from "./take-along";

/** The house guide as the guest reads it. */
export function GuestHouseGuide({ arrangement, host, place, notes, canLeaveNote, guestNote }: {
  arrangement: string; host: string; place: string; notes: HouseNote[]; canLeaveNote: boolean; guestNote: string | null;
}) {
  const router = useRouter();
  const [text, setText] = useState(guestNote ?? "");
  const [left, setLeft] = useState(guestNote);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function leave() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/experiences/${arrangement}/guide`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text.trim() }),
      });
      if (!response.ok) throw new Error();
      setLeft(text.trim() || null);
    } catch { setError("That didn’t go through. Try again."); } finally { setBusy(false); }
  }
  return <RetroDialog title={`${host}’s house guide`} page lockScroll wide writing busy={busy} onClose={() => router.push(`/experiences/${arrangement}`)}>
    <div className="space-y-5">
      <div><h1 className="v6-h2 text-petrol">Make yourself at home.</h1><p className="mt-1 text-sm text-ink-muted">{place}</p></div>
      <Fridge label="House guide">{notes.map((note, index) => <div key={index} className={noteClass(note)}><NoteText note={note} /></div>)}</Fridge>
      <TakeAlong pdf={`/api/experiences/${arrangement}/guide`} heading={`House guide: ${host}’s home`} notes={notes} />
      {canLeaveNote && <form className="border-t border-line pt-4" onSubmit={event => { event.preventDefault(); void leave(); }}>
        <label className="block"><span className="v6-h3 block text-petrol">Leave a note for {host}</span>
          <span className="block text-sm text-ink-muted">A few words before you go. Only {host} reads them.</span>
          <textarea className="field mt-2" rows={3} maxLength={GUEST_NOTE_MAX} value={text} onChange={event => setText(event.target.value)} /></label>
        <button className="btn btn-primary mt-2" disabled={busy || text.trim() === (left ?? "")}>{!left ? "Leave the note" : text.trim() ? "Change the note" : "Take the note back"}</button>
        <p role="status" className="mt-1 text-sm text-ink-muted empty:hidden">{left && text.trim() === left ? `${host} can read your note.` : null}</p>
        {error && <RetroError>{error}</RetroError>}
      </form>}
    </div>
  </RetroDialog>;
}
