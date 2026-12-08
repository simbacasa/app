"use client";

import { RetroError } from "@/components/v6/retro-error";
import { WindowTitleBar } from "./v6/window-title-bar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Avatar } from "./avatar";

interface Candidate { id: string; name: string | null; image: string | null; telegramHandle: string | null }

/**
 * A place's buttons on My posts. "Mark as taken" is gold: the one action we
 * most want people to take, so what's on the board stays true. It asks who's
 * staying, so host and guest can review each other after the stay.
 */
export function MyListingActions({ id, status, candidates = [], lastDay = null }: {
  id: number;
  status: string;
  /** Members who asked for this place's contact. */
  candidates?: Candidate[];
  /** The place's last free day (YYYY-MM-DD), to suggest as the move-out day. */
  lastDay?: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  async function setStatus(next: "taken" | "published", extra: Record<string, unknown> = {}) {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next, ...extra }),
    });
    // Say why when it's refused, e.g. already 2 places up: silence looked broken.
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't change that. Try again.");
    } else {
      setAsking(false);
    }
    router.refresh();
    setBusy(false);
  }

  return (
    <>
      <div className="btn-row">
        <Link href={`/listing/${id}/edit`} className="btn btn-secondary">Edit</Link>
        {status === "published" ? (
          <button onClick={() => setAsking(true)} disabled={busy} className="btn btn-gold">
            Mark as taken
          </button>
        ) : status === "taken" ? (
          <button onClick={() => setStatus("published")} disabled={busy} className="btn btn-primary">
            Available again
          </button>
        ) : status === "paused" ? (
          <button onClick={() => setStatus("published")} disabled={busy} className="btn btn-primary">
            Put it back up
          </button>
        ) : null}
      </div>
      {error && !asking && <RetroError className="mt-2">{error}</RetroError>}

      {asking && (
        <WhoIsStaying
          listingId={id}
          candidates={candidates}
          lastDay={lastDay}
          busy={busy}
          error={error}
          onCancel={() => { setAsking(false); setError(null); }}
          onConfirm={(guest, endsOn) => setStatus("taken", { guest, endsOn })}
        />
      )}
    </>
  );
}

type Choice = { kind: "member"; id: string } | { kind: "outside" };

function WhoIsStaying({ listingId, candidates, lastDay, busy, error, onCancel, onConfirm }: {
  listingId: number;
  candidates: Candidate[];
  lastDay: string | null;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (guest: Choice, endsOn: string | null) => void;
}) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [endsOn, setEndsOn] = useState(lastDay ?? "");
  const searchId = useId();
  const endsOnId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Candidate[] | null>(null);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  async function findMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (term.length < 2 || searching) return;
    setSearching(true);
    setResults(null);
    setSearchError("");
    try {
      const response = await fetch(`/api/listings/${listingId}?guest=${encodeURIComponent(term)}`);
      const body = await response.json() as { members?: Omit<Candidate, "telegramHandle">[]; error?: string };
      if (!response.ok || !body.members) {
        setSearchError(body.error ?? "Couldn't find members. Try again.");
        return;
      }
      setResults(body.members.map((person) => ({ ...person, telegramHandle: null })));
    } catch {
      setSearchError("Couldn't find members. Try again.");
    } finally {
      setSearching(false);
    }
  }

  const people = new Map(candidates.map((person) => [person.id, person]));
  if (selected && !people.has(selected.id)) people.set(selected.id, selected);
  for (const person of results ?? []) {
    if (!people.has(person.id)) people.set(person.id, person);
  }

  const key = (c: Choice) => (c.kind === "member" ? c.id : c.kind);

  const options: { choice: Choice; label: string; note?: string; person?: Candidate }[] = [
    ...Array.from(people.values(), (c) => ({
      choice: { kind: "member", id: c.id } as Choice,
      label: c.name ?? c.telegramHandle ?? "A member",
      note: c.telegramHandle ?? undefined,  // stored with its @
      person: c,
    })),
    { choice: { kind: "outside" }, label: "Someone outside SimbaCasa" },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-ink/45 flex items-end sm:items-center sm:justify-center" onClick={onCancel}>
      <div className="sheet w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl px-5 pt-3 pb-5 max-h-[90vh] overflow-y-auto"
           onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Who's staying?">
        <div className="sheet-handle sm:hidden" aria-hidden />
        <div className="-mx-5 mb-3">
          <WindowTitleBar label={<h2 className="py-1">Who&apos;s staying?</h2>} />
        </div>
        <p className="mt-1 text-sm text-ink-soft">
          So we can count the homes SimbaCasa helped with. Nothing is shown publicly.
        </p>

        <form className="mt-4" onSubmit={findMember}>
          <label className="label" htmlFor={searchId}>Find a SimbaCasa member</label>
          <div className="flex items-center gap-2">
            <input id={searchId} type="search" className="field min-w-0 flex-1" value={query} maxLength={100}
                   placeholder="Name or @username" disabled={searching}
                   onChange={(e) => { setQuery(e.target.value); setResults(null); setSearchError(""); }} />
            <button type="submit" className="btn btn-secondary" disabled={searching || query.trim().length < 2}>
              {searching ? "Searching…" : "Search"}
            </button>
          </div>
          {searchError && <RetroError className="mt-2">{searchError}</RetroError>}
          <p role="status" className="mt-1 text-xs text-ink-muted">
            {results?.length === 0 ? "No matching members found." :
              results ? `${results.length} ${results.length === 1 ? "match" : "matches"} found.` : ""}
          </p>
        </form>

        <div className="mt-4 space-y-2">
          {options.map((o) => {
            const on = choice !== null && key(choice) === key(o.choice);
            return (
              <button key={key(o.choice)} type="button" onClick={() => { setChoice(o.choice); setSelected(o.person ?? null); }}
                      aria-pressed={on}
                      className={`w-full min-h-12 flex items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors
                        ${on ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong"}`}>
                {o.person && <Avatar name={o.person.name} image={o.person.image} size={32} />}
                <span className="min-w-0">
                  <span className="block text-sm font-medium truncate">{o.label}</span>
                  {o.note && <span className="block text-xs text-ink-faint">{o.note}</span>}
                </span>
              </button>
            );
          })}
        </div>

        {choice?.kind === "member" && (
          <div className="mt-4">
            <label className="label" htmlFor={endsOnId}>Move-out day</label>
            <input suppressHydrationWarning id={endsOnId} type="date" max="9999-12-31" className="field" value={endsOn}
                   onChange={(e) => setEndsOn(e.target.value)} />
            <p className="mt-1 text-xs text-ink-faint">The day your guest moves out.</p>
          </div>
        )}

        {error && <RetroError className="mt-3">{error}</RetroError>}

        <div className="btn-row mt-5">
          <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary">Cancel</button>
          <button type="button" disabled={busy || choice === null} className="btn btn-gold"
                  onClick={() => choice && onConfirm(choice, choice.kind === "member" && endsOn ? endsOn : null)}>
            {busy ? "Saving…" : "Mark as taken"}
          </button>
        </div>
      </div>
    </div>
  );
}
