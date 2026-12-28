"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ResponseIcon, sharingAgain } from "./experience-breakdown";
import { ProfileSticker } from "./profile-sticker";
import type { StickerPreferences } from "@/lib/profile-sticker";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";
import type { ExperienceReview } from "@/lib/home-sharing-experiences";

const questions = {
  host: ["Was your home treated with care?", "Were your agreements respected?", "Was communication easy and reliable?", "Was your home left in good condition?"],
  guest: ["Did the home match its description?", "Did you feel welcome?", "Was communication easy and reliable?", "Were the arrangements fair and transparent?"],
};
const answerChoices = [["yes", "Yes"], ["partly", "Partly"], ["no", "No"]] as const;
const recommendationChoices = [["absolutely", "Absolutely"], ["maybe", "Maybe"], ["no", "No"]] as const;

type PublishedReview = Pick<ExperienceReview, "body" | "recommendation">;

function ReviewText({ title, shownOn, review }: { title: string; shownOn: string | null; review: PublishedReview }) {
  return <section className="space-y-1 [overflow-wrap:anywhere]">
    <h2 className="v6-h3 text-petrol">{title}</h2>
    {review.body && <blockquote className="whitespace-pre-wrap font-display leading-relaxed">{review.body}</blockquote>}
    <p className="flex items-start gap-2 text-sm text-petrol">
      <span className="mt-0.5 shrink-0"><ResponseIcon response={review.recommendation} /></span>{sharingAgain[review.recommendation]}
    </p>
    {shownOn && <p className="text-sm text-ink-muted">{shownOn}</p>}
  </section>;
}

export function ExperienceWindow({ id, viewerId, profileHref, name, image, profileSticker, city, dates, asHost, reviewOpen, reviewDeadline, reviewOpensOn, initial, published, reviews, reportHref,
  denied, canDeny, askWhatsWrong, free, rented, available }: {
  id: string; viewerId: string; profileHref: string | null; name: string; image: string | null; profileSticker: StickerPreferences | null; city: string | null;
  dates: { id: number; label: string; cancelled: boolean; canCancel: boolean; change: { startsOn: string; endsOn: string; earliestEnd: string } | null }[];
  asHost: boolean; reviewOpen: boolean; reviewDeadline: string | null; reviewOpensOn: string | null; initial?: ExperienceReview; published: boolean; reportHref: string | null;
  /** Both are null until they're published. */
  reviews: { own: PublishedReview | null; theirs: PublishedReview | null };
  /** Who told us that the stay didn't take place. */
  denied: { mine: boolean; other: boolean }; canDeny: boolean; askWhatsWrong: boolean;
  /** Dates the host can put back online. */
  free: string[]; rented: boolean;
  /** The other person is an active member, so they can be told and reviewed. */
  available: boolean;
}) {
  const router = useRouter();
  const key = `experience-draft:${viewerId}:${id}`;
  const [draft, setDraft] = useState<{ answers: string[]; recommendation: string; body: string }>(
    initial ?? { answers: ["", "", "", ""], recommendation: "", body: "" },
  );
  const answerKey = `${key}:stay-happened`;
  const [confirmed, setConfirmed] = useState(Boolean(initial));
  const stayHappened = denied.mine ? false : confirmed ? true : null;
  const showReview = reviewOpen && stayHappened === true;
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancel, setCancel] = useState<number | null>(null);
  const [change, setChange] = useState<{ id: number; startsOn: string; endsOn: string } | null>(null);
  const [askingWrong, setAskingWrong] = useState(askWhatsWrong && canDeny && !denied.mine);
  const [putBack, setPutBack] = useState<"online" | "price" | "saved" | null>(null);

  useEffect(() => {
    if (!reviewOpen) return;
    try {
      const data = sessionStorage.getItem(key);
      if (data) setDraft(JSON.parse(data));
      if (sessionStorage.getItem(answerKey) === "yes") setConfirmed(true);
    } catch { /* The form also works without browser storage. */ }
  }, [answerKey, key, reviewOpen]);

  function confirmStay(happened: boolean) {
    setConfirmed(happened);
    try { if (happened) sessionStorage.setItem(answerKey, "yes"); else sessionStorage.removeItem(answerKey); } catch {}
  }

  function update(value: typeof draft) {
    setDraft(value);
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  async function request(method: "POST" | "PATCH", body: Record<string, unknown>, then: (result: { status?: string } | null) => void) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/experiences/${id}`, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "That didn't go through. Try again.");
      then(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That didn't go through. Try again.");
    } finally { setBusy(false); }
  }

  const save = (body: Record<string, unknown>, then?: (result: { status?: string } | null) => void) =>
    request("PATCH", body, result => { then?.(result); router.refresh(); });

  function submitReview() {
    if (showReview) void request("POST", { ...draft, stayHappened: true }, result => {
      setStatus(result?.status ?? "waiting");
      if (result?.status === "published") router.refresh();
      try { sessionStorage.removeItem(key); } catch {}
    });
  }

  const writtenReviews = (reviews.theirs || reviews.own) && <div className="space-y-5 border-t border-line pt-4">
    {reviews.theirs && <ReviewText title={`${name}’s review`} shownOn="Shown on your profile" review={reviews.theirs} />}
    {reviews.own && <ReviewText title="Your review" shownOn={available ? `Shown on ${name}’s profile` : null} review={reviews.own} />}
  </div>;

  const deny = () => save({ action: "deny" }, () => { setAskingWrong(false); confirmStay(false); });

  return <RetroDialog title="Your home-sharing experience" onClose={() => router.push("/my-listings")} busy={busy} lockScroll wide
    footer={showReview && !status ? <button className="btn btn-primary w-full sm:w-auto" form="experience-review"
      disabled={busy || draft.answers.some(answer => !answer) || !draft.recommendation}>Share your experience ›</button> : undefined}>
    {status ? <div className="space-y-3">
      <h1 className="v6-h2">Thanks for sharing your experience.</h1>
      <p>Your experience helps us build a community where everyone can feel a little more at home.</p>
      <p role="status">{status === "published" ? "Your experience has been published." : `Your review stays private until you’ve both submitted. If only you submit, it becomes visible to approved members on ${reviewDeadline}. You can edit it from My Posts until it’s published.`}</p>
      {writtenReviews}
      <Link href="/my-listings" className="btn btn-primary">My Posts</Link>
    </div> : <div className="space-y-4">
      <h1 className="v6-h2">{showReview ? (asHost ? "How was sharing your home?" : "How was your stay?") : "Your stay details"}</h1>
      <div className="flex items-start gap-4">
        {profileHref ? <Link href={profileHref} aria-label={`View ${name}’s profile`} className="block w-24 max-w-[40%] flex-none">
          <ProfileSticker size="compact" name={name} image={image} preferences={profileSticker} />
        </Link> : <ProfileSticker size="compact" name={name} image={image} preferences={profileSticker} />}
        <div className="min-w-0 flex-1 space-y-1">
          {city && <p className="v6-h2 text-petrol">{city}</p>}
          <ul className="text-sm text-ink-muted">{dates.map(date => <li key={date.id}>
            {date.label}{date.cancelled && " · Cancelled"}
            {cancel === date.id ? <span className="mt-1 block">
              <span className="block">{available ? `We’ll let ${name} know.` : "The dates will be free again."}</span>
              <button type="button" className="btn btn-secondary mt-1" disabled={busy}
                onClick={() => save({ action: "cancel", period: date.id }, () => setCancel(null))}>Confirm cancellation</button>
              <button type="button" className="v6-link ml-2 min-h-11" onClick={() => setCancel(null)}>Keep dates</button>
            </span> : change?.id === date.id && date.change ? <form className="mt-1 space-y-2" onSubmit={event => {
              event.preventDefault();
              void save({ action: "dates", period: date.id, startsOn: change.startsOn, endsOn: change.endsOn }, () => setChange(null));
            }}>
              <div className="grid gap-2 sm:grid-cols-2">
                <label><span className="label">Move-in day</span><input type="date" required className="field" value={change.startsOn}
                  min={date.change.startsOn} max={date.change.endsOn || undefined} onChange={event => setChange({ ...change, startsOn: event.target.value })} /></label>
                <label><span className="label">Move-out day</span><input type="date" required className="field" value={change.endsOn}
                  min={date.change.earliestEnd} max={date.change.endsOn || undefined} onChange={event => setChange({ ...change, endsOn: event.target.value })} /></label>
              </div>
              <p>{date.change.endsOn && "You can make the stay shorter here. "}{available && `We’ll let ${name} know.`}</p>
              <button className="btn btn-secondary" disabled={busy}>Save dates</button>
              <button type="button" className="v6-link ml-2 min-h-11" onClick={() => setChange(null)}>Keep dates</button>
            </form> : <span className="flex flex-wrap gap-x-4">
              {date.change && <button type="button" className="v6-link min-h-11"
                onClick={() => { setCancel(null); setChange({ id: date.id, startsOn: date.change!.startsOn, endsOn: date.change!.endsOn }); }}>
                {date.change.endsOn ? "Change the dates" : "Add the move-out day"}</button>}
              {date.canCancel && <button type="button" className="v6-link min-h-11" onClick={() => { setChange(null); setCancel(date.id); }}>Cancel these dates</button>}
            </span>}
          </li>)}</ul>
        </div>
      </div>
      {putBack ? <div role="status" className="border border-line bg-paper p-3">
        <p>{putBack === "online" ? "Your dates are back online." : putBack === "price"
          ? "Your dates are back in your post. Check the price, then it can go online again." : "Your dates are back in your post."}</p>
        <Link href="/my-listings" className="v6-link inline-flex min-h-11 items-center">My Posts</Link>
      </div> : free.length > 0 && <section className="space-y-2 border border-line bg-paper p-3" aria-labelledby="free-dates">
        <h2 id="free-dates" className="v6-h3 text-petrol">These dates are free again</h2>
        <p className="text-sm">{free.join(" · ")}</p>
        <button type="button" className="btn btn-primary" disabled={busy}
          onClick={() => save({ action: "put-back" }, result => setPutBack((result?.status ?? "online") as "online"))}>Put them back online</button>
      </section>}
      {rented && <p className="text-sm">Your home is marked as rented. When it’s free again, choose “Available again” in <Link href="/my-listings" className="v6-link">My Posts</Link>.</p>}
      {denied.other && !denied.mine && <p role="status" className="border border-line bg-paper p-3">
        {name} told us this stay didn’t take place. {reviewOpen ? "If it did, you can still write your review." : "If it did, you can write your review once it’s over."} Our team will have a look before it’s shown.</p>}
      {askingWrong && !denied.mine ? <section className="space-y-2 border border-line bg-paper p-3" aria-labelledby="not-right">
        <h2 id="not-right" className="v6-h3 text-petrol">Is this stay a mistake?</h2>
        <p className="text-sm">{available && `We’ll let ${name} know. `}Dates still to come will be cancelled and it won’t count as a stay.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={deny}>Yes, this isn’t right</button>
          <button type="button" className="v6-link min-h-11" onClick={() => setAskingWrong(false)}>Keep the stay</button>
        </div>
      </section> : reviewOpen && stayHappened === null && <section className="space-y-2" aria-labelledby="stay-happened">
        <h2 id="stay-happened" className="v6-h2">Did this stay happen?</h2>
        <p className="text-sm text-ink-muted">You can write a review if the stay took place.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => confirmStay(true)}>Yes, it took place</button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={deny}>No, it didn’t</button>
        </div>
      </section>}
      {denied.mine && <div className="space-y-2">
        <p role="status">You told us this stay didn’t take place. There’s no review to write and it won’t count as a stay.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/my-listings" className="btn btn-primary">Back to My Posts</Link>
          {canDeny && <button type="button" className="v6-link min-h-11" disabled={busy}
            onClick={() => save({ action: "undo-deny" }, () => confirmStay(true))}>It did take place</button>}
        </div>
      </div>}
      {showReview && <form id="experience-review" className="space-y-3" onSubmit={event => { event.preventDefault(); submitReview(); }}>
        <section className="space-y-3" aria-labelledby="team-review-answers">
          <h2 id="team-review-answers" className="v6-h3 text-petrol">For the SimbaCasa team only</h2>
          {questions[asHost ? "host" : "guest"].map((question, index) => <fieldset key={question}>
            <legend className="text-sm font-medium">{question}</legend>
            <div className="flex flex-wrap gap-2">{answerChoices.map(([value, label]) => <label key={value} className={`btn retro-choice relative ${draft.answers[index] === value ? "btn-primary" : "btn-secondary"} focus-within:outline-2 focus-within:outline-offset-2`}>
              <input type="radio" name={`question-${index}`} className="sr-only" checked={draft.answers[index] === value}
                onChange={() => update({ ...draft, answers: draft.answers.map((answer, position) => position === index ? value : answer) })} />{label}
            </label>)}</div>
          </fieldset>)}
        </section>
        <section className="space-y-3 bg-paper pt-2" aria-labelledby="member-review-answers">
          <h2 id="member-review-answers" className="v6-h3 text-petrol">Shared with approved members</h2>
          <p className="text-sm text-ink-muted">Your recommendation and reflection appear with your first name and picture once both of you submit. If only you submit, they appear on {reviewDeadline}.</p>
          <p className="text-sm text-ink-muted">Submit before {reviewDeadline} (Berlin time).</p>
          <fieldset>
            <legend className="text-sm font-medium">{asHost ? `Would you share your home with ${name} again?` : `Would you stay with ${name} again?`}</legend>
            <div className="flex flex-wrap gap-2">{recommendationChoices.map(([value, label]) => <label key={value} className={`btn retro-choice relative ${draft.recommendation === value ? "btn-primary" : "btn-secondary"} focus-within:outline-2 focus-within:outline-offset-2`}>
              <input type="radio" name="recommendation" className="sr-only" checked={draft.recommendation === value}
                onChange={() => update({ ...draft, recommendation: value })} />{label}
            </label>)}</div>
          </fieldset>
          <label className="block">
            <span className="v6-h2 block">{asHost ? "A few words about your experience." : "A few words about your stay."}</span>
            <textarea className="field mt-2" rows={3} maxLength={1000} value={draft.body}
              onChange={event => update({ ...draft, body: event.target.value })} placeholder="What would you like to share about your experience?" />
          </label>
        </section>
      </form>}
      {writtenReviews}
      {!reviewOpen && !reviews.own && !denied.mine && available && dates.some(date => !date.cancelled) && <p>{published ? "Your experience has been published."
        : reviewOpensOn ? `You can write a review from ${reviewOpensOn}, once the stay ends.`
        : reviewDeadline ? `The review window closed on ${reviewDeadline}.`
        : dates.some(date => date.change) ? "Add the move-out day and you can write a review once the stay ends."
        : "A review is available only after a stay with recorded dates."}</p>}
      {error && <RetroError>{error}</RetroError>}
      {canDeny && !askingWrong && !denied.mine && !reviewOpen && <button type="button" className="v6-link min-h-11 text-sm"
        onClick={() => setAskingWrong(true)}>{asHost ? "This stay didn’t take place" : "This isn’t right"}</button>}
      {reportHref && <p className="text-sm"><Link href={reportHref} className="v6-link">Something didn&apos;t feel right?</Link>{" "}Only the SimbaCasa team can see confidential feedback.</p>}
    </div>}
  </RetroDialog>;
}
