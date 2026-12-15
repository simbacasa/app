"use client";

import { Notification } from "@/components/v6/notification";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";

type Mood = "great" | "fine" | "not_right";

const CHOICES: { mood: Mood; label: string }[] = [
  { mood: "great", label: "Great" },
  { mood: "fine", label: "Fine" },
  { mood: "not_right", label: "Something wasn't right" },
];
const NOTE_MAX = 1000;

/**
 * "How did the stay go?": three bevelled buttons (a plain radio group
 * underneath) and an optional note. Private: only the SimbaCasa team reads
 * it. Used on My Posts and on /stays/[id]/feedback.
 */
export function StayFeedbackForm({
  stayId, initial, onSavedHref, concern = false,
}: {
  stayId: number;
  concern?: boolean;
  initial?: { mood: Mood; note: string | null } | null;
  /** Where to go once saved; without it the page is refreshed (My Posts drops the prompt). */
  onSavedHref?: string;
}) {
  const id = useId();
  const router = useRouter();
  const [mood, setMood] = useState<Mood | null>(concern ? "not_right" : initial?.mood ?? null);
  const [note, setNote] = useState(initial?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit() {
    if (!mood || busy || (concern && !note.trim())) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/stays/${stayId}/feedback`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mood, note, concern }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setError(data.error ?? "Couldn't save that. Try again."); return; }
      setSaved(true);
      if (onSavedHref) router.push(onSavedHref);
      else router.refresh();
    } catch {
      setError("Couldn't save that. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (saved && !onSavedHref) {
    return <Notification tone="success">Thank you. The SimbaCasa team will read it.</Notification>;
  }

  return (
    <div>
      {!concern && <fieldset>
        <legend className="sr-only">How did it go?</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {CHOICES.map((c) => (
            <Bevel key={c.mood} on={mood === c.mood} wide={c.mood === "not_right"}>
              <input type="radio" name={`${id}-mood`} className="sr-only" checked={mood === c.mood}
                     onChange={() => setMood(c.mood)} />
              {c.label}
            </Bevel>
          ))}
        </div>
      </fieldset>}

      <label htmlFor={`${id}-note`} className="mt-4 block text-[0.9375rem] font-medium text-ink">
        {concern ? "What happened?" : <>Anything you&apos;d like us to know? <span className="font-normal text-ink-muted">(optional)</span></>}
      </label>
      <textarea id={`${id}-note`} value={note} maxLength={NOTE_MAX} rows={3}
                onChange={(e) => setNote(e.target.value)}
                aria-describedby={`${id}-private`}
                className="field mt-1.5 min-h-24" />
      <p id={`${id}-private`} className="mt-1.5 text-sm text-ink-muted">Only the SimbaCasa team reads this.</p>

      {error && <Notification tone="error" className="mt-3">{error}</Notification>}

      <button type="button" className="btn btn-primary mt-4 w-full sm:w-auto" disabled={!mood || busy || (concern && !note.trim())} onClick={submit}>
        {busy ? "Sending…" : initial ? "Save changes" : "Send to the team"}
      </button>
    </div>
  );
}

/** A raised button; chosen, it's pressed in and filled petrol (as on Membership). */
function Bevel({ on, wide, children }: { on: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`flex min-h-12 cursor-pointer items-center justify-center border px-3 py-2.5 text-center text-[0.9375rem] font-medium outline-offset-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-petrol ${wide ? "col-span-2" : ""} ${
      on
        ? "border-petrol-deep bg-petrol text-background shadow-[inset_2px_2px_0_#002c3066,inset_-1px_-1px_0_#ffffff42]"
        : "border-line-strong bg-surface text-ink shadow-[inset_1px_1px_0_#fff,inset_-2px_-2px_0_#002c3026] hover:bg-petrol-tint"}`}>
      {children}
    </label>
  );
}
