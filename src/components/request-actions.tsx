"use client";

import { PutBackRefusal, type PutBackFailure } from "./post-limit-notice";
import { ConnectionConfirmation } from "./v6/connection-confirmation";


import { formatRange, fromDayNumber } from "@/lib/dates";
import type { Block } from "@/lib/matching";
import { PublishingQuickStart } from "@/components/publishing-quick-start";

import { KeysScene } from "./keys-scene";
import { HomePicker, type Choice } from "./member-picker";
import { datesReady, StayDateFields } from "./stay-date-fields";
import { claimNote } from "@/lib/stay-claim-copy";
import { RetroDialog } from "./v6/retro-dialog";
import { PostMenu } from "./post-menu";
import { RetroError } from "./v6/retro-error";
import { connectionCopy, type ConnectionLanguage } from "@/lib/connection-copy";

import { trackLaunchEvent } from "@/lib/launch-analytics";
import { PostEditLink } from "./post-edit-link";
import { postEditorHref } from "@/lib/my-posts-navigation";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

/**
 * A seeker's own request: Edit (where it can also be deleted) and its status.
 * Once its dates have passed there is nothing to reopen: the way forward is a
 * new request with new dates.
 */
export function RequestActions({ id, share, from, management = false, status, datesPassed, coveredPeriods = [], openEnded = false, flexible = false, language = "en" }:
  { share?: ReactNode; from?: string | null; management?: boolean; id: number; status: string; datesPassed: boolean; coveredPeriods?: Block[]; flexible?: boolean; openEnded?: boolean; language?: ConnectionLanguage }) {
  const copy = connectionCopy[language];
  const [confirming, setConfirming] = useState(false);
  const [partial, setPartial] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const [home, setHome] = useState<Choice | null>(null);
  const [stay, setStay] = useState({ startsOn: "", endsOn: "" });
  const [connection, setConnection] = useState<{ partial: boolean; note?: string } | null>(null);
  const [failure, setFailure] = useState<PutBackFailure | null>(null);

  // A search without fixed dates doesn't say when the stay is.
  const needsDates = home?.kind === "member" && (flexible || openEnded);
  const found = home?.kind === "member" ? { home: { listing: home.id, ...(needsDates ? stay : {}) } } : {};

  function closeConfirmation() {
    setConfirming(false);
    setFailure(null);
  }

  async function updateStatus(change: { status: "open" | "found" | "paused" } |
    ({ operation: "cover" | "restore"; start: string; end: string } | { operation: "cover_all" }) & { home?: object }) {
    setBusy(true);
    setFailure(null);
    try {
      const response = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setFailure({ ...result, error: result?.error ?? "Couldn’t update your post." });
        return;
      }
      setConfirming(false);
      if (result?.connection) {
        if (result.complete) trackLaunchEvent("successful_home_connection");
        setConnection({ partial: !result.complete, note: result.claim ? claimNote(result.claim) : undefined });
      }
      router.refresh();
    } catch { setFailure({ error: "Couldn’t update your post." }); }
    finally { setBusy(false); }
  }

  if (connection) return <ConnectionConfirmation host={false} partial={connection.partial} note={connection.note} language={language} onClose={() => setConnection(null)} />;

  // Like a place's card: Edit on the left (deleting is inside it), the one
  // action that matters on the right, in gold.
  const actionsClass = management || share ? "flex flex-wrap gap-2" : "btn-row";
  const editLink = <PostEditLink href={postEditorHref(`/requests/${id}`, from, management ? "posts" : "detail", language === "de")} className="btn btn-secondary">{management ? "Edit post" : "Edit"}</PostEditLink>;

  const foundLabel = language === "de" ? "Ich habe ein Zuhause gefunden" : "I've found a home";

  const refusal = failure && <PutBackRefusal kind="search" failure={failure} linkToPosts={!management} className="mt-2" />;
  const restore = coveredPeriods.length > 0 && <div className="space-y-2 py-2">
    {coveredPeriods.map(period => (
      <div key={period.startDay} className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm">{formatRange(period.startDay, period.endDay)}</span>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => updateStatus({
          operation: "restore", start: fromDayNumber(period.startDay), end: fromDayNumber(period.endDay),
        })}>Restore dates</button>
      </div>
    ))}
    {!confirming && refusal}
  </div>;

  if (datesPassed && !coveredPeriods.length) {
    return (
      <div className={actionsClass}>
        {editLink}
        <PublishingQuickStart kind="search" className="btn btn-primary">Post new dates</PublishingQuickStart>
      </div>
    );
  }
  if (status === "open") {
    return (
      <>
        {restore}
        <div className={actionsClass}>
          {editLink}
          {share}
          {management ? <PostMenu title="Your search" disabled={busy} actions={[
            { label: foundLabel, detail: "Tell us whose home it is.", onChoose: () => setConfirming(true) },
            { label: "Pause search", detail: "Hide it until you put it back up.", onChoose: () => void updateStatus({ status: "paused" }) },
          ]} /> : <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => updateStatus({ status: "paused" })}>Pause search</button>
            <button type="button" onClick={() => setConfirming(true)} className="btn btn-primary">{foundLabel}</button>
          </>}
        </div>
        {!coveredPeriods.length && !confirming && refusal}
        {confirming && (
          <RetroDialog title={copy.seekerTitle} busy={busy} onClose={closeConfirmation} writing topAction footer={
            <div className="btn-row">
              <button type="button" onClick={closeConfirmation} disabled={busy} className="btn btn-secondary">{copy.cancel}</button>
              <button type="button" onClick={() => updateStatus(partial ? { operation: "cover", start, end, ...found } : { operation: "cover_all", ...found })}
                disabled={busy || !home || (partial && (!start || !end || end <= start)) || (needsDates && !datesReady(stay, openEnded))} className="btn btn-primary">
                {busy ? copy.saving : copy.confirmFound}
              </button>
            </div>
          }>
            <KeysScene picked={home !== null} />
            <p className="text-sm text-ink-soft">{flexible || openEnded ? "This will close your search." : copy.seekerBody}</p>
            {!flexible && !openEnded && <fieldset className="mt-3 space-y-3">
              <legend className="label">{copy.coveredDates}</legend>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" checked={!partial} onChange={() => setPartial(false)} /> {copy.fullPeriod}
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" checked={partial} onChange={() => setPartial(true)} /> {copy.partialPeriod}
              </label>
              {partial && <div className="grid grid-cols-2 gap-3">
                <label className="min-w-0"><span className="label">Move in</span>
                  <input type="date" className="field" value={start} onInput={event => setStart(event.currentTarget.value)} />
                </label>
                <label className="min-w-0"><span className="label">Move out</span>
                  <input type="date" className="field" value={end} onInput={event => setEnd(event.currentTarget.value)} />
                </label>
              </div>}
            </fieldset>}
            <HomePicker className="mt-4" choice={home} onChoose={setHome} />
            {needsDates && <StayDateFields className="mt-4" value={stay} onChange={setStay} endOptional={openEnded} />}
            {home?.kind === "member" && <p className="mt-3 text-sm">We’ll ask them to confirm it. Then you can both write a review after the stay.</p>}
            <p className="mt-3 text-sm text-ink-muted">{copy.paymentNote}</p>
            {failure && <RetroError className="mt-3">{failure.error}</RetroError>}
          </RetroDialog>
        )}
      </>
    );
  }
  return (
    <div>
      {restore}
      <div className={actionsClass}>
        {editLink}
        {(status === "paused" || !coveredPeriods.length) && <>
          <button onClick={() => updateStatus({ status: "open" })} disabled={busy} className={status === "paused" ? "btn btn-primary" : "btn btn-secondary"}>
            {status === "paused" ? "Put it back up" : "Still looking"}
          </button>
        </>}
      </div>
      {!coveredPeriods.length && refusal}
    </div>
  );
}
