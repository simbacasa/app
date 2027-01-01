"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { RetroError } from "@/components/v6/retro-error";
import { houseNoteKinds, NOTE_TEXT_MAX, NOTE_TITLE_MAX, NOTES_MAX, suggestedKinds, type HouseNote, type HouseNoteKind } from "@/lib/house-notes";
import { Fridge, noteClass, NoteText } from "./fridge";
import { TakeAlong } from "./take-along";
import styles from "./house-guide.module.css";

type Draft = HouseNote & { key: number };

/** Where the host writes the house guide of one home. */
export function HouseGuideEditor({ listingId, title, care, initial, back, stays }: {
  listingId: number; title: string; care: string[]; initial: HouseNote[];
  /** Where closing leads. */
  back: string;
  /** Stays ahead or going on, to share it with. */
  stays: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [notes, setNotes] = useState<Draft[]>(() => initial.map((note, key) => ({ ...note, key })));
  const [nextKey, setNextKey] = useState(initial.length);
  const [editing, setEditing] = useState<number | null>(null);
  const [saved, setSaved] = useState<HouseNote[]>(initial);
  const [justSaved, setJustSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);

  const written = (list: Draft[]): HouseNote[] => list.filter(note => note.text.trim())
    .map(({ kind, title, text }) => ({ kind, title: title.trim(), text: text.trim() }));
  const changed = JSON.stringify(written(notes)) !== JSON.stringify(saved);
  const change = (key: number, value: Partial<HouseNote>) => {
    setJustSaved(false);
    setNotes(list => list.map(note => note.key === key ? { ...note, ...value } : note));
  };
  const close = () => { setNotes(list => list.filter(note => note.text.trim())); setEditing(null); };

  function add(kind: HouseNoteKind) {
    setNotes(list => [...list.filter(note => note.text.trim()), { kind, title: houseNoteKinds[kind].title, text: "", key: nextKey }]);
    setEditing(nextKey);
    setNextKey(nextKey + 1);
  }

  async function save() {
    setBusy(true); setError("");
    const next = written(notes);
    try {
      const response = await fetch(`/api/listings/${listingId}/guide`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notes: next }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "Couldn’t save that. Try again.");
      setSaved(next); setJustSaved(true); close();
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn’t save that. Try again.");
    } finally { setBusy(false); }
  }

  const ready = saved.length > 0 && !changed;
  return <>
    <RetroDialog title="House guide" page writing lockScroll topAction keepsText wide busy={busy}
      onClose={() => changed ? setLeaving(true) : router.push(back)}
      footer={<button type="button" className="btn btn-primary" disabled={busy || !changed} onClick={() => void save()}>{busy ? "Saving…" : justSaved && ready ? "Saved" : "Save"}</button>}>
      <div className="space-y-4">
        <div>
          <h1 className="v6-h2 text-petrol">What should your guest know?</h1>
          <p className="mt-1 text-sm text-ink-muted">Short notes about “{title}”. Nobody sees them until you share them with a guest.</p>
        </div>
        <Fridge label="House guide">
          {notes.map(note => note.key === editing ? <div key={note.key} className={`${noteClass(note)} ${styles.editing}`}>
            <label className="block"><span className="label">Title</span>
              <input className="field" maxLength={NOTE_TITLE_MAX} value={note.title} placeholder={note.kind === "own" ? "Good to know" : houseNoteKinds[note.kind].title}
                onChange={event => change(note.key, { title: event.target.value })} /></label>
            <label className="mt-2 block"><span className="label">Note</span>
              <textarea className="field" rows={3} maxLength={NOTE_TEXT_MAX} autoFocus value={note.text} placeholder={houseNoteKinds[note.kind].example}
                onChange={event => change(note.key, { text: event.target.value })} /></label>
            <div className="mt-1 flex gap-x-5">
              <button type="button" className="v6-link min-h-11" onClick={close}>Done</button>
              <button type="button" className="v6-link min-h-11" onClick={() => {
                setJustSaved(false); setNotes(list => list.filter(item => item.key !== note.key)); setEditing(null);
              }}>Take it off</button>
            </div>
          </div> : <button type="button" key={note.key} className={noteClass(note)} onClick={() => { close(); setEditing(note.key); }}>
            <span className="sr-only">Change: </span><NoteText note={note} />
          </button>)}
          {notes.length < NOTES_MAX && suggestedKinds(notes, care).map(kind => <button type="button" key={kind}
            className={`${styles.add} ${kind === "own" ? styles.wide : ""}`} onClick={() => add(kind)}>
            + {houseNoteKinds[kind].title || "Your own note"}
          </button>)}
        </Fridge>
        <p className="text-sm text-ink-muted">Door codes and passwords are better sent on Telegram.</p>
        {error && <RetroError>{error}</RetroError>}
        <p role="status" className="empty:hidden">{justSaved && !changed ? saved.length ? "Saved." : "Your house guide is empty now." : null}</p>
        {ready && <>
          {stays.length > 0 && <div>
            <p className="text-sm">Who would you like to share it with?</p>
            {stays.map(stay => <Link key={stay.id} href={`/experiences/${stay.id}#house-guide`} className="v6-link mr-5 inline-flex min-h-11 items-center">{stay.name} ›</Link>)}
          </div>}
          <TakeAlong pdf={`/api/listings/${listingId}/guide`} heading={`House guide: ${title}`} notes={saved} />
        </>}
      </div>
    </RetroDialog>
    {leaving && <RetroDialog title="Leave without saving?" compactFooter onClose={() => setLeaving(false)}
      footer={<div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => setLeaving(false)}>Keep writing</button>
        <button type="button" className="btn btn-secondary" onClick={() => router.push(back)}>Leave</button>
      </div>}><p>Your changes aren’t saved yet.</p></RetroDialog>}
  </>;
}
