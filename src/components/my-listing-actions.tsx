"use client";

import { ConnectionConfirmation } from "./v6/connection-confirmation";


import { connectionCopy, type ConnectionLanguage } from "@/lib/connection-copy";
import { DateRangeCalendar } from "./date-range-calendar";
import { PublishingQuickStart } from "@/components/publishing-quick-start";

import { PutBackRefusal, type PutBackFailure } from "./post-limit-notice";
import { RetroError } from "@/components/v6/retro-error";
import { RetroDialog } from "./v6/retro-dialog";
import { FoundButton } from "./found-button";
import { PauseButton } from "./pause-button";
import { PostEditLink } from "./post-edit-link";
import { postEditorHref } from "@/lib/my-posts-navigation";
import { useRouter } from "next/navigation";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { KeysScene } from "./keys-scene";
import { StayDateFields } from "./stay-date-fields";
import { MemberPicker, type Candidate, type Choice } from "./member-picker";
import { formatRange, fromDayNumber, orderDateInputs, todayInBerlin, toDayNumber } from "@/lib/dates";
import { mergeBlocks, removeBookedNights } from "@/lib/blocks";
import type { Block } from "@/lib/matching";

/**
 * A place's buttons on My Posts. Recording agreed dates keeps what's on the
 * board true, so it has a button of its own. It asks who's staying, so host
 * and guest can review each other after the stay.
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
  const [connection, setConnection] = useState<{ partial: boolean; guide: ComponentProps<typeof ConnectionConfirmation>["guide"] } | null>(null);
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
        if (result.connection) {
          setConnection({ partial: result.partial, guide: result.guide });
          // The list changes its order, which would close the window. It updates once the window is closed.
          return;
        }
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
      <div className="flex flex-wrap gap-2 max-[359px]:[&>.btn]:px-3">
        {hasDates && <PostEditLink href={postEditorHref(`/listing/${id}`, from, "posts", language === "de")} className="btn btn-secondary">Edit post</PostEditLink>}
        {share}
        {(expired || !hasDates) && (
          <PublishingQuickStart kind="offer" className="btn btn-secondary">Post new dates</PublishingQuickStart>
        )}
        {status === "published" && !expired ? (
          <PauseButton kind="post" disabled={busy} onPause={() => void setStatus("paused")} />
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
      {status === "published" && !expired && <FoundButton disabled={busy} onClick={() => setAsking(true)}
        label={openEnded ? "Mark as rented" : language === "de" ? connectionCopy.de.providerTitle : "I've found someone"} />}
      {failure && !asking && <PutBackRefusal kind="offer" failure={failure} className="mt-2" />}

      {connection && <ConnectionConfirmation host guide={connection.guide} partial={connection.partial} language={language} onClose={() => { setConnection(null); router.refresh(); }} />}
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
  const endsOnId = useId();

  return (
    <RetroDialog title={openEnded ? "Mark as rented" : copy.providerTitle} onClose={onCancel} busy={busy} writing topAction footer={
        <div className="btn-row">
          <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary">Cancel</button>
          <button type="button" disabled={busy || choice === null || !dates} className="btn btn-primary"
                  onClick={() => choice && dates && onConfirm(choice, dates)}>
            {busy ? copy.saving : openEnded ? "Mark as rented" : copy.confirmConnection}
          </button>
        </div>
      }>
      <KeysScene picked={choice !== null} />
      <p className="text-sm text-ink-soft">
        {openEnded ? "Your home goes offline until you make it available." : copy.providerBody}
      </p>
      <MemberPicker className="mt-3" label="Who is moving in?" searchUrl={`/api/listings/${listingId}?guest=`} suggested={suggestedGuests}
        suggestedTitle="Members who asked about this home" choice={choice} onChoose={setChoice} />

      {openEnded ? <StayDateFields className="mt-2" value={{ startsOn, endsOn }} endOptional
        onChange={(next) => { setStartsOn(next.startsOn); setEndsOn(next.endsOn); }} /> : <fieldset className={choice ? "mt-3" : "mt-1"}>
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
          <div className="mt-3 grid grid-cols-2 gap-3">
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

      <div className="mt-3 text-sm empty:hidden" aria-live="polite">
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
