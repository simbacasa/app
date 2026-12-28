"use client";

import { useEffect, useId, useRef, useState } from "react";
import { PixelIcon } from "@/components/brand/v2/analog";
import { Avatar } from "./avatar";
import { RetroError } from "./v6/retro-error";

/** A member, or one of their homes. Then `person` is who shares it and `detail` says where it is. */
export interface Candidate { id: string; name: string | null; image: string | null; detail?: string; person?: string | null }
export type Choice = { kind: "member"; id: string } | { kind: "outside" };

/** Search for a member and pick one, or say it was someone outside SimbaCasa. The pick takes the place of the search. */
export function MemberPicker({ label = "Find a SimbaCasa member", searchUrl, suggested, suggestedTitle, choice, onChoose, outside = true, nothing = "No matching members found.", className = "" }: {
  label?: string;
  /** Ends where the search term goes. Answers with { members }. */
  searchUrl: string;
  suggested: Candidate[]; suggestedTitle: string;
  choice: Choice | null; onChoose: (choice: Choice | null) => void;
  outside?: boolean; nothing?: string; className?: string;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Candidate[] | null>(null);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [showAll, setShowAll] = useState(false);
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

  const wrapper = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    // The pressed button is gone, so the next one takes over. Not the search field, which would open the keyboard.
    if (moveFocus.current) wrapper.current?.querySelector<HTMLElement>("[data-picker-focus]")?.focus({ preventScroll: true });
    moveFocus.current = false;
  }, [choice]);
  function choose(next: Choice | null, person: Candidate | null = null) {
    moveFocus.current = true;
    setSelected(person);
    onChoose(next);
  }

  if (choice) {
    const name = choice.kind === "outside" ? "Someone outside SimbaCasa" : selected?.name ?? "A member";
    return <div ref={wrapper} className={className} role="group" aria-label={label}>
      <p className="label" aria-hidden="true">{label}</p>
      <div className="flex min-h-14 items-center gap-3 border border-petrol bg-petrol-tint py-1 pl-3 pr-2">
        {selected ? <Avatar name={selected.person ?? selected.name} image={selected.image} size={36} />
          : <PixelIcon name="check" size={20} className="shrink-0 text-petrol" />}
        <span role="status" className="min-w-0 flex-1">
          <span className="block truncate font-medium text-petrol">{name}</span>
          {selected?.detail && <span className="block truncate text-sm text-ink-muted">{selected.detail}</span>}
        </span>
        <button type="button" data-picker-focus className="v6-link min-h-11 shrink-0 px-2 text-sm" onClick={() => choose(null)}>Change</button>
      </div>
    </div>;
  }

  const list = results ?? suggested;
  const shown = results || showAll ? list : list.slice(0, 2);
  // Homes need the full width for where they are. People fit side by side.
  const sideBySide = !results && list.length > 1 && list.every(person => !person.detail);

  return <div ref={wrapper} className={className}>
    <label className="label" htmlFor={searchId}>{label}</label>
    <input id={searchId} type="search" className="field" value={query} maxLength={100} autoComplete="off"
           placeholder="Name or @username" onChange={(e) => type(e.target.value)} />
    {searchError && <RetroError className="mt-2">{searchError}</RetroError>}
    <p role="status" className="mt-1 text-xs text-ink-muted empty:hidden">
      {searchError ? "" : searching ? "Searching…" : results?.length === 0 ? nothing :
        results ? `${results.length} ${results.length === 1 ? "match" : "matches"} found.` : ""}
    </p>

    {shown.length > 0 && <div className="mt-2">
      {!results && <p className="mb-1.5 text-sm text-ink-muted">{suggestedTitle}</p>}
      <div className={`grid gap-2 ${sideBySide ? "grid-cols-2" : ""}`}>
        {shown.map((person) => <button key={person.id} type="button" onClick={() => choose({ kind: "member", id: person.id }, person)}
          className="flex min-h-11 min-w-0 items-center gap-2 border border-line-strong px-2 py-1 text-left transition-colors hover:border-petrol hover:bg-petrol-tint">
          <Avatar name={person.person ?? person.name} image={person.image} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{person.name ?? "A member"}</span>
            {person.detail && <span className="block truncate text-sm text-ink-muted">{person.detail}</span>}
          </span>
        </button>)}
      </div>
    </div>}
    <div className="flex flex-wrap justify-between gap-x-4">
      {outside && <button type="button" data-picker-focus className="v6-link min-h-11 text-sm" onClick={() => choose({ kind: "outside" })}>Someone outside SimbaCasa</button>}
      {shown.length < list.length && <button type="button" className="v6-link min-h-11 text-sm" onClick={() => setShowAll(true)}>Show all {list.length}</button>}
    </div>
  </div>;
}

/** Whose home is it? Starts with the homes the guest asked about. */
export function HomePicker({ choice, onChoose, outside, className }: {
  choice: Choice | null; onChoose: (choice: Choice | null) => void; outside?: boolean; className?: string;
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
