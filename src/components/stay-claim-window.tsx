"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toDayNumber, todayInBerlin } from "@/lib/dates";
import { rememberStayHappened } from "@/lib/stay-answer";
import type { ClaimState } from "@/lib/stay-claims";
import { Avatar } from "./avatar";
import { KeysScene } from "./keys-scene";
import { datesReady, StayPeriodFields, type StayDates } from "./stay-date-fields";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";

/** A stay the guest told us about: the host answers here, and the guest sees where it stands. */
export function StayClaimWindow({ id, viewerId, asHost, name, image, title, dates, change, state, declinedByHost, canAskTeam, openEnded, over }: {
  id: string; viewerId: string; asHost: boolean; name: string; image: string | null; title: string; dates: string;
  /** The host can put the dates right before confirming them. */
  change: StayDates[];
  state: Exclude<ClaimState, "confirmed">; declinedByHost: boolean; canAskTeam: boolean; openEnded: boolean;
  /** The stay has ended. */
  over: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [periods, setPeriods] = useState(change);
  // Only the host knows the move-out day of a home with fixed dates, so it has to be filled in.
  const [editing, setEditing] = useState(Boolean(asHost && !openEnded && change.some(period => !period.endsOn)));
  const leave = () => router.push("/my-posts");

  async function answer(body: object) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/stay-claims/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok) { setError(result?.error ?? "That didn’t go through. Try again."); return; }
      if (result?.arrangement) {
        // Confirming a stay that is over already says that it took place, so the next page doesn't ask again.
        if ((editing ? periods : change).every(({ endsOn }) => endsOn && toDayNumber(endsOn) <= todayInBerlin())) {
          rememberStayHappened(viewerId, result.arrangement, true);
        }
        router.push(`/experiences/${result.arrangement}`);
      }
      else if ("action" in body && body.action === "withdraw") leave();
      else router.refresh();
    } catch { setError("That didn’t go through. Try again."); } finally { setBusy(false); }
  }

  const hostCanAnswer = asHost && state !== "closed";
  const footer = hostCanAnswer ? <div className="btn-row">
    {declinedByHost ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={leave}>My Posts</button>
      : <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void answer({ action: "decline" })}>Not right</button>}
    <button type="button" className="btn btn-primary" disabled={busy || Boolean(editing && !periods.every(period => datesReady(period, openEnded)))}
      onClick={() => void answer({ action: "confirm", ...(editing ? { periods } : {}) })}>{busy ? "Saving…" : "Confirm stay"}</button>
  </div> : canAskTeam ? <div className="btn-row">
    <button type="button" className="btn btn-secondary" disabled={busy} onClick={leave}>Not now</button>
    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void answer({ action: "ask-team", note })}>{busy ? "Sending…" : "Ask our team"}</button>
  </div> : <div className="btn-row"><button type="button" className="btn btn-primary" onClick={leave}>My Posts</button></div>;

  const heading = asHost ? `${over ? "Was" : "Is"} ${name} your guest?` : state === "team" ? "Our team is having a look."
    : state === "closed" ? "We couldn’t confirm your stay." : state === "declined" ? "Your stay isn’t confirmed." : `Waiting for ${name}.`;
  const text = asHost
    ? declinedByHost ? "You told us this isn’t right. If it was after all, you can still confirm it."
      : state === "closed" ? "Our team had a look and didn’t record this stay."
      : over ? `${name} told us they stayed with you. Once you confirm it, you can both write a review.`
      : `${name} told us they found a home with you. Once you confirm it, these dates go offline and you can both write a review after the stay.`
    : state === "team" ? "We’ll let you know as soon as there’s an answer."
    : state === "closed" ? "If there’s something we should know, use Contact Us in your profile."
    : state === "declined" ? `${name} told us this one isn’t right. If you did agree on it, our team can have a look.`
    : canAskTeam ? `${name} hasn’t answered yet. It may help to send them a message. Our team can also have a look.`
    : `We’ve asked ${name} to confirm your stay and we’ll let you know. If there’s no answer after three days, our team can help.`;

  return <RetroDialog title={asHost ? "Your guest" : "Your stay"} onClose={leave} busy={busy} writing={canAskTeam} topAction page lockScroll footer={footer}>
    {/* The key waits for the host's yes. Anything that went wrong gets no picture. */}
    {state === "waiting" && !declinedByHost && <KeysScene picked={false} />}
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Avatar name={name} image={image} size={48} />
        <h1 className="v6-h2 text-petrol">{heading}</h1>
      </div>
      <div className="border border-line bg-paper p-3 [overflow-wrap:anywhere]">
        <p className="display text-lg leading-tight text-petrol">{title}</p>
        <p className="mt-1 text-sm text-ink-soft">{dates}</p>
        {hostCanAnswer && (editing ? <StayPeriodFields className="mt-3" value={periods} onChange={next => { setPeriods(next); setError(""); }} endOptional={openEnded} />
          : <button type="button" className="v6-link action-text min-h-11 text-sm" onClick={() => setEditing(true)}>Change the dates</button>)}
      </div>
      <p>{text}</p>
      {canAskTeam && <label className="block"><span className="label">Anything our team should know? (optional)</span>
        <textarea className="field" rows={3} maxLength={1000} value={note} onChange={event => setNote(event.target.value)}
          placeholder="For example when you agreed on the stay" />
      </label>}
      {error && <RetroError>{error}</RetroError>}
      {!asHost && state !== "closed" && <button type="button" className="v6-link action-text min-h-11 text-sm" disabled={busy}
        onClick={() => void answer({ action: "withdraw" })}>It was a different home. Take this back</button>}
    </div>
  </RetroDialog>;
}
