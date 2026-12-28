"use client";

import { ConnectionConfirmation } from "./v6/connection-confirmation";


import { homeSharingGuideHref } from "@/lib/home-sharing-guide";
import { connectionCopy, type ConnectionLanguage } from "@/lib/connection-copy";
import { DateRangeCalendar } from "./date-range-calendar";
import { PublishingQuickStart } from "@/components/publishing-quick-start";

import { PutBackRefusal, type PutBackFailure } from "./post-limit-notice";
import { RetroError } from "@/components/v6/retro-error";
import { RetroDialog } from "./v6/retro-dialog";
import { PostEditLink } from "./post-edit-link";
import { postEditorHref } from "@/lib/my-posts-navigation";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Avatar } from "./avatar";
import { formatRange, fromDayNumber, orderDateInputs, todayInBerlin, toDayNumber } from "@/lib/dates";
import { mergeBlocks, removeBookedNights } from "@/lib/blocks";
import type { Block } from "@/lib/matching";

interface Candidate { id: string; name: string | null; image: string | null }

/**
 * A place's buttons on My Posts. Recording agreed dates is the action we
 * most want people to take, so what's on the board stays true. It asks who's
 * staying, so host and guest can review each other after the stay.
 */
export function MyListingActions({ id, share, from, status, blocks, expired, openEnded = false, fixedPrice = false, language = "en", suggestedGuests = [] }: {
  share?: ReactNode;
  from?: string | null;
  id: number;
  status: string;
  language?: ConnectionLanguage;
  suggestedGuests?: Candidate[];
  blocks: Block[];
  expired: boolean;
  openEnded?: boolean;
  fixedPrice?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<PutBackFailure | null>(null);
  const [connection, setConnection] = useState<{ partial: boolean } | null>(null);
  const [asking, setAsking] = useState(false);

  async function setStatus(next: "taken" | "published" | "paused", extra: Record<string, unknown> = {}) {
    setBusy(true);
    setFailure(null);
    try {
      const response = await fetch(`/api/listings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, ...extra }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as Partial<PutBackFailure>;
        setFailure({ ...body, error: body.error ?? "Couldn't change that. Try again." });
      } else {
        const result = await response.json();
        setAsking(false);
        if (result.connection) setConnection({ partial: result.partial });
      }
      router.refresh();
    } catch {
      setFailure({ error: "Couldn't change that. Try again." });
    } finally {
      setBusy(false);
    }
  }

  const hasDates = openEnded || blocks.length > 0;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {hasDates && <PostEditLink href={postEditorHref(`/listing/${id}`, from, "posts", language === "de")} className="btn btn-secondary">Edit post</PostEditLink>}
        {share}
        {(expired || !hasDates) && (
          <PublishingQuickStart kind="offer" className="btn btn-secondary">Post new dates</PublishingQuickStart>
        )}
        {status === "published" && !expired && <button type="button" className="btn btn-secondary" disabled={busy}
          onClick={() => void setStatus("paused")}>Pause post</button>}
        {status === "published" && !expired ? (
          <button onClick={() => setAsking(true)} disabled={busy} className="btn btn-butter">
            {openEnded ? "Mark as rented" : connectionCopy[language].providerTitle}
          </button>
        ) : status === "taken" && !expired && hasDates ? (
          <button onClick={() => setStatus("published")} disabled={busy} className="btn btn-primary">
            Available again
          </button>
        ) : status === "paused" && !expired && hasDates ? (
          <button onClick={() => setStatus("published")} disabled={busy} className="btn btn-primary">
            Put it back up
          </button>
        ) : null}
      </div>
      {failure && !asking && <PutBackRefusal kind="offer" failure={failure} className="mt-2" />}

      {connection && <ConnectionConfirmation host partial={connection.partial} language={language} onClose={() => setConnection(null)} />}
      {asking && (
        <WhoIsStaying
          listingId={id}
          openEnded={openEnded}
          fixedPrice={fixedPrice}
          language={language}
          suggestedGuests={suggestedGuests}
          blocks={blocks}
          busy={busy}
          error={failure?.error ?? null}
          onCancel={() => { setAsking(false); setFailure(null); }}
          onConfirm={(guest, dates) => setStatus("taken", { guest, ...dates })}
        />
      )}
    </>
  );
}

type Coverage = "full" | "partial";
type CoveredDates = { coverage: "full"; openBlocks: Block[] } |
  { coverage: "partial"; startsOn: string; endsOn: string } |
  /** An open-ended home. The move-out day can be added later. */
  { startsOn: string; endsOn: string | null };

type Choice = { kind: "member"; id: string } | { kind: "outside" };

function WhoIsStaying({ listingId, openEnded, fixedPrice, language, suggestedGuests, blocks, busy, error, onCancel, onConfirm }: {
  listingId: number;
  openEnded: boolean;
  fixedPrice: boolean;
  language: ConnectionLanguage;
  suggestedGuests: Candidate[];
  blocks: Block[];
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (guest: Choice, dates: CoveredDates) => void;
}) {
  const copy = connectionCopy[language];
  const [choice, setChoice] = useState<Choice | null>(null);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const today = todayInBerlin();
  const openBlocks = mergeBlocks(blocks).filter((block) => block.endDay > today);
  const [startsOn, setStartsOn] = useState(openEnded ? fromDayNumber(today) : "");
  const [endsOn, setEndsOn] = useState("");
  const startId = useId();
  const stay = (() => {
    if (coverage !== "partial") return null;
    try {
      const startDay = toDayNumber(startsOn);
      const endDay = toDayNumber(endsOn);
      return startDay < endDay && openBlocks.some((block) =>
        block.startDay < endDay && startDay < block.endDay) ? { startDay, endDay } : null;
    } catch {
      return null;
    }
  })();
  const dates: CoveredDates | null = openEnded
    ? startsOn && (!endsOn || startsOn < endsOn) ? { startsOn, endsOn: endsOn || null } : null
    : coverage === "full" && openBlocks.length
    ? { coverage, openBlocks }
    : stay ? { coverage: "partial", startsOn: fromDayNumber(stay.startDay), endsOn: fromDayNumber(stay.endDay) } : null;
  const remaining = stay ? removeBookedNights(openBlocks, stay) : [];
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
      const body = await response.json() as { members?: Candidate[]; error?: string };
      if (!response.ok || !body.members) {
        setSearchError(body.error ?? "Couldn't find members. Try again.");
        return;
      }
      setResults(body.members);
    } catch {
      setSearchError("Couldn't find members. Try again.");
    } finally {
      setSearching(false);
    }
  }

  const people = new Map((results ?? suggestedGuests).map((person) => [person.id, person]));
  if (selected && !people.has(selected.id)) people.set(selected.id, selected);

  const key = (c: Choice) => (c.kind === "member" ? c.id : c.kind);

  const options: { choice: Choice; label: string; person?: Candidate }[] = [
    ...Array.from(people.values(), (c) => ({
      choice: { kind: "member", id: c.id } as Choice,
      label: c.name ?? "A member",
      person: c,
    })),
    { choice: { kind: "outside" }, label: "Someone outside SimbaCasa" },
  ];

  return (
    <RetroDialog title={openEnded ? "Mark as rented" : copy.providerTitle} onClose={onCancel} busy={busy} footer={
        <div className="btn-row">
          <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary">Cancel</button>
          <button type="button" disabled={busy || choice === null || !dates} className="btn btn-gold"
                  onClick={() => choice && dates && onConfirm(choice, dates)}>
            {busy ? copy.saving : openEnded ? "Mark as rented" : copy.confirmConnection}
          </button>
        </div>
      }>
      <p className="text-sm text-ink-soft">
        {openEnded ? "Tell us who is staying. Your home leaves the NoticeGlobe until you make it available again." : copy.providerBody}
      </p>
      <a className="v6-link inline-flex min-h-11 items-center text-sm text-ink-muted"
        href={`${homeSharingGuideHref(language)}#safe-home-handover`} target="_blank" rel="noopener noreferrer">
        {language === "de" ? "Übergabeprotokoll" : "Handover record"}
      </a>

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
        {results === null && suggestedGuests.length > 0 && (
          <p className="text-sm text-ink-muted">Members who asked about this home</p>
        )}
        {options.map((o) => {
          const on = choice !== null && key(choice) === key(o.choice);
          return (
            <button key={key(o.choice)} type="button" onClick={() => { setChoice(o.choice); setSelected(o.person ?? null); }}
                    aria-pressed={on}
                    className={`w-full min-h-12 flex items-center gap-3 border px-3 py-2 text-left transition-colors
                      ${on ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong"}`}>
              {o.person && <Avatar name={o.person.name} image={o.person.image} size={32} />}
              <span className="min-w-0">
                <span className="block text-sm font-medium truncate">{o.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {openEnded ? <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label htmlFor={startId}>
          <span className="label">Move-in day</span>
          <input suppressHydrationWarning id={startId} type="date" max="9999-12-31" className="field" value={startsOn}
            onChange={(event) => setStartsOn(event.target.value)} />
        </label>
        <label htmlFor={endsOnId}>
          <span className="label">Move-out day (optional)</span>
          <input suppressHydrationWarning id={endsOnId} type="date" min={startsOn} max="9999-12-31" className="field" value={endsOn}
            onChange={(event) => setEndsOn(event.target.value)} />
        </label>
        <p className="text-sm text-ink-muted sm:col-span-2">Not sure when it ends? You can add the move-out day later.</p>
        {startsOn && endsOn && startsOn >= endsOn && <RetroError className="sm:col-span-2">Choose a move-out day after the move-in day.</RetroError>}
      </div> : <fieldset className="mt-4">
        <legend className="label">{copy.coveredDates}</legend>
          <label className="flex min-h-11 items-center gap-2">
            <input type="radio" name={startId + "-coverage"} checked={coverage === "full"} onChange={() => setCoverage("full")} />
            {copy.fullPeriod}
          </label>
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name={startId + "-coverage"} checked={coverage === "partial"} onChange={() => setCoverage("partial")} />
          {copy.partialPeriod}
        </label>
        <p className="mt-1 text-xs text-ink-muted">
          {copy.available} {openBlocks.map((block) => formatRange(block.startDay, block.endDay)).join(" · ")}
        </p>
        {coverage === "partial" && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label htmlFor={startId}>
              <span className="label">{copy.moveIn}</span>
              <input suppressHydrationWarning id={startId} type="date" max="9999-12-31" className="field"
                     value={startsOn} onInput={(event) => {
                       const [start, end] = orderDateInputs(event.currentTarget.value, endsOn);
                       setStartsOn(start); setEndsOn(end);
                     }} />
            </label>
            <label htmlFor={endsOnId}>
              <span className="label">{copy.moveOut}</span>
              <input suppressHydrationWarning id={endsOnId} type="date" max="9999-12-31" className="field"
                     value={endsOn} onInput={(event) => {
                       const [start, end] = orderDateInputs(startsOn, event.currentTarget.value);
                       setStartsOn(start); setEndsOn(end);
                     }} />
            </label>
          </div>
        )}
        {coverage === "partial" && openBlocks.length > 0 && (
          <DateRangeCalendar
            firstDay={openBlocks[0].startDay}
            lastDay={openBlocks.at(-1)!.endDay}
            startDay={stay?.startDay ?? null}
            endDay={stay?.endDay ?? null}
            openPeriods={openBlocks}
            locale={language}
            onSelect={(start, end) => {
              setStartsOn(fromDayNumber(start));
              setEndsOn(fromDayNumber(end));
            }}
          />
        )}
        {coverage === "partial" && startsOn && endsOn && !stay && (
          <RetroError className="mt-2">{copy.invalidDates}</RetroError>
        )}
      </fieldset>}

      <div className="mt-3 text-sm" aria-live="polite">
        {!openEnded && dates && (remaining.length ? (
          <>
            <h3 className="font-semibold">{copy.remainingDates}</h3>
            <ul className="my-1">
              {remaining.map((block) => (
                <li key={block.startDay}>{formatRange(block.startDay, block.endDay)}</li>
              ))}
            </ul>
            <p className="text-ink-muted">{fixedPrice ? "Review the price before sharing the remaining dates again." : copy.staysActive}</p>
          </>
        ) : <p>{copy.completed}</p>)}
      </div>

      {error && <RetroError className="mt-3">{error}</RetroError>}
    </RetroDialog>
  );
}
