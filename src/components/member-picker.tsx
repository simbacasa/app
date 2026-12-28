"use client";

import { useEffect, useId, useState } from "react";
import { Avatar } from "./avatar";
import { RetroError } from "./v6/retro-error";

/** A member, or one of their homes. Then `person` is who shares it and `detail` says where it is. */
export interface Candidate { id: string; name: string | null; image: string | null; detail?: string; person?: string | null }
export type Choice = { kind: "member"; id: string } | { kind: "outside" };

const key = (choice: Choice) => choice.kind === "member" ? choice.id : choice.kind;

/** Search for a member and pick one, or say it was someone outside SimbaCasa. */
export function MemberPicker({ label = "Find a SimbaCasa member", searchUrl, suggested, suggestedTitle, choice, onChoose, outside = true, nothing = "No matching members found.", className = "" }: {
  label?: string;
  /** Ends where the search term goes. Answers with { members }. */
  searchUrl: string;
  suggested: Candidate[]; suggestedTitle: string;
  choice: Choice | null; onChoose: (choice: Choice) => void;
  outside?: boolean; nothing?: string; className?: string;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Candidate[] | null>(null);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const request = new AbortController();
    const typing = window.setTimeout(async () => {
      try {
        const response = await fetch(`${searchUrl}${encodeURIComponent(term)}`, { signal: request.signal });
        const body = await response.json() as { members?: Candidate[]; error?: string };
        if (request.signal.aborted) return;
        if (response.ok && body.members) setResults(body.members);
        else setSearchError(body.error ?? "Couldn't find members. Try again.");
      } catch {
        if (request.signal.aborted) return;
        setSearchError("Couldn't find members. Try again.");
      }
      setSearching(false);
    }, 250);
    return () => { window.clearTimeout(typing); request.abort(); };
  }, [term, searchUrl]);

  function type(value: string) {
    setQuery(value);
    if (value.trim() === term) return;
    const enough = value.trim().length >= 2;
    setSearchError("");
    setSearching(enough);
    // The last matches stay until the new ones are here, so the list doesn't jump.
    if (!enough) setResults(null);
  }

  const people = new Map((results ?? suggested).map((person) => [person.id, person]));
  if (selected && !people.has(selected.id)) people.set(selected.id, selected);
  const options: { choice: Choice; label: string; person?: Candidate }[] = [
    ...Array.from(people.values(), (person) => ({ choice: { kind: "member", id: person.id } as Choice, label: person.name ?? "A member", person })),
    ...(outside ? [{ choice: { kind: "outside" } as Choice, label: "Someone outside SimbaCasa" }] : []),
  ];

  return <div className={className}>
    <label className="label" htmlFor={searchId}>{label}</label>
    <input id={searchId} type="search" className="field" value={query} maxLength={100} autoComplete="off"
           placeholder="Name or @username" onChange={(e) => type(e.target.value)} />
    {searchError && <RetroError className="mt-2">{searchError}</RetroError>}
    <p role="status" className="mt-1 text-xs text-ink-muted">
      {searchError ? "" : searching ? "Searching…" : results?.length === 0 ? nothing :
        results ? `${results.length} ${results.length === 1 ? "match" : "matches"} found.` : ""}
    </p>

    <div className="mt-4 space-y-2">
      {results === null && suggested.length > 0 && <p className="text-sm text-ink-muted">{suggestedTitle}</p>}
      {options.map((o) => {
        const on = choice !== null && key(choice) === key(o.choice);
        return (
          <button key={key(o.choice)} type="button" onClick={() => { onChoose(o.choice); setSelected(o.person ?? null); }}
                  aria-pressed={on}
                  className={`w-full min-h-12 flex items-center gap-3 border px-3 py-2 text-left transition-colors
                    ${on ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong"}`}>
            {o.person && <Avatar name={o.person.person ?? o.person.name} image={o.person.image} size={32} />}
            <span className="min-w-0">
              <span className="block text-sm font-medium truncate">{o.label}</span>
              {o.person?.detail && <span className="block text-sm text-ink-muted truncate">{o.person.detail}</span>}
            </span>
          </button>
        );
      })}
    </div>
  </div>;
}

/** Whose home is it? Starts with the homes the guest asked about. */
export function HomePicker({ choice, onChoose, outside, className }: {
  choice: Choice | null; onChoose: (choice: Choice) => void; outside?: boolean; className?: string;
}) {
  const [asked, setAsked] = useState<Candidate[]>([]);
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/stay-claims", { signal: request.signal }).then(response => response.ok ? response.json() : null)
      .then((body: { members?: Candidate[] } | null) => { if (body?.members) setAsked(body.members); })
      .catch(() => { /* Searching still works. */ });
    return () => request.abort();
  }, []);
  return <MemberPicker className={className} label="Whose home is it?" searchUrl="/api/stay-claims?q=" suggested={asked}
    suggestedTitle="Homes you asked about" choice={choice} onChoose={onChoose} outside={outside}
    nothing="No homes found. Check the name of the member who shares it." />;
}
