"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export function ExperienceWindow({ id, viewerId, name, image, profileSticker, city, dates, asHost, reviewOpen, reviewDeadline, reviewOpensOn, initial, published, reportHref }: {
  id: string; viewerId: string; name: string; image: string | null; profileSticker: StickerPreferences | null; city: string | null;
  dates: { id: number; label: string; cancelled: boolean; upcoming: boolean }[];
  asHost: boolean; reviewOpen: boolean; reviewDeadline: string | null; reviewOpensOn: string | null; initial?: ExperienceReview; published: boolean; reportHref: string;
}) {
  const router = useRouter();
  const key = `experience-draft:${viewerId}:${id}`;
  const [draft, setDraft] = useState<{ answers: string[]; recommendation: string; body: string }>(
    initial ?? { answers: ["", "", "", ""], recommendation: "", body: "" },
  );
  const answerKey = `${key}:stay-happened`;
  const [stayHappened, setStayHappened] = useState<boolean | null>(initial ? true : null);
  const showReview = reviewOpen && stayHappened === true;
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancel, setCancel] = useState<number | null>(null);

  useEffect(() => {
    if (!reviewOpen) return;
    try {
      const data = sessionStorage.getItem(key);
      if (data) setDraft(JSON.parse(data));
      const answer = sessionStorage.getItem(answerKey);
      if (answer === "yes" || answer === "no") setStayHappened(answer === "yes");
    } catch { /* The form also works without browser storage. */ }
  }, [answerKey, key, reviewOpen]);

  function answerStay(happened: boolean) {
    setStayHappened(happened);
    setError("");
    try { sessionStorage.setItem(answerKey, happened ? "yes" : "no"); } catch {}
  }

  function update(value: typeof draft) {
    setDraft(value);
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  async function send(period?: number) {
    if (busy || (period === undefined && !showReview)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/experiences/${id}`, {
        method: period ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(period ? { period } : { ...draft, stayHappened: true }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || "That didn't go through. Try again.");
      }
      if (period) {
        setCancel(null);
        router.refresh();
      } else {
        const result = await response.json();
        setStatus(result.status);
        try { sessionStorage.removeItem(key); } catch {}
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That didn't go through. Try again.");
    } finally { setBusy(false); }
  }

  return <RetroDialog title="Your home-sharing experience" onClose={() => router.push("/my-listings")} busy={busy} lockScroll wide
    footer={showReview && !status ? <button className="btn btn-primary w-full sm:w-auto" form="experience-review"
      disabled={busy || draft.answers.some(answer => !answer) || !draft.recommendation}>Share your experience ›</button> : undefined}>
    {status ? <div className="space-y-3">
      <h1 className="v6-h2">Thanks for sharing your experience.</h1>
      <p>Your experience helps us build a community where everyone can feel a little more at home.</p>
      <p role="status">{status === "published" ? "Your experience has been published." : `Your review stays private until you’ve both submitted. If only you submit, it becomes visible to approved members on ${reviewDeadline}. You can edit it from My Posts until it’s published.`}</p>
      <Link href="/my-listings" className="btn btn-primary">My Posts</Link>
    </div> : <div className="space-y-4">
      <h1 className="v6-h2">{showReview ? (asHost ? "How was sharing your home?" : "How was your stay?") : "Your stay details"}</h1>
      <div className="flex items-center gap-4">
        <ProfileSticker size="compact" singleLineName name={name} image={image} preferences={profileSticker} />
        <div className="min-w-0 space-y-1">
          {city && <p className="v6-h2 text-petrol">{city}</p>}
          <ul className="text-sm text-ink-muted">{dates.map(date => <li key={date.id}>
            {date.label}{date.cancelled && " · Cancelled"}
            {date.upcoming && (cancel === date.id ? <span className="ml-2">
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => send(date.id)}>Confirm cancellation</button>
              <button type="button" className="v6-link ml-2 min-h-11" onClick={() => setCancel(null)}>Keep dates</button>
            </span> : <button type="button" className="v6-link ml-2 min-h-11" onClick={() => setCancel(date.id)}>Cancel these dates</button>)}
          </li>)}</ul>
        </div>
      </div>
      {reviewOpen && stayHappened === null && <section className="space-y-2" aria-labelledby="stay-happened">
        <h2 id="stay-happened" className="v6-h2">Did this stay happen?</h2>
        <p className="text-sm text-ink-muted">You can write a review if the stay took place.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => answerStay(true)}>Yes, it took place</button>
          <button type="button" className="btn btn-secondary" onClick={() => answerStay(false)}>No, it didn’t</button>
        </div>
      </section>}
      {reviewOpen && stayHappened === false && <div className="space-y-2">
        <p role="status">There’s no review to write if the stay didn’t take place.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/my-listings" className="btn btn-primary">Back to My Posts</Link>
          <button type="button" className="v6-link min-h-11" onClick={() => answerStay(true)}>It did take place</button>
        </div>
      </div>}
      {showReview && <form id="experience-review" className="space-y-3" onSubmit={event => { event.preventDefault(); void send(); }}>
        <section className="space-y-3" aria-labelledby="team-review-answers">
          <h2 id="team-review-answers" className="font-retro text-xl text-petrol">For the SimbaCasa team only</h2>
          {questions[asHost ? "host" : "guest"].map((question, index) => <fieldset key={question}>
            <legend className="text-sm font-medium">{question}</legend>
            <div className="flex flex-wrap gap-2">{answerChoices.map(([value, label]) => <label key={value} className={`btn retro-choice ${draft.answers[index] === value ? "btn-primary" : "btn-secondary"} focus-within:outline-2 focus-within:outline-offset-2`}>
              <input type="radio" name={`question-${index}`} className="sr-only" checked={draft.answers[index] === value}
                onChange={() => update({ ...draft, answers: draft.answers.map((answer, position) => position === index ? value : answer) })} />{label}
            </label>)}</div>
          </fieldset>)}
        </section>
        <section className="space-y-3 bg-paper pt-2" aria-labelledby="member-review-answers">
          <h2 id="member-review-answers" className="font-retro text-xl text-petrol">Shared with approved members</h2>
          <p className="text-sm text-ink-muted">Your recommendation and reflection appear with your first name and picture once both of you submit. If only you submit, they appear on {reviewDeadline}.</p>
          <p className="text-sm text-ink-muted">Submit before {reviewDeadline} (Berlin time).</p>
          <fieldset>
            <legend className="text-sm font-medium">{asHost ? `Would you share your home with ${name} again?` : `Would you stay with ${name} again?`}</legend>
            <div className="flex flex-wrap gap-2">{recommendationChoices.map(([value, label]) => <label key={value} className={`btn retro-choice ${draft.recommendation === value ? "btn-primary" : "btn-secondary"} focus-within:outline-2 focus-within:outline-offset-2`}>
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
      {!reviewOpen && <p>{published ? "Your experience has been published."
        : reviewOpensOn ? `You can write a review from ${reviewOpensOn}, once the stay ends.`
        : reviewDeadline ? `The review window closed on ${reviewDeadline}.`
        : "A review is available only after a stay with recorded dates."}</p>}
      {error && <RetroError>{error}</RetroError>}
      <p className="text-sm"><Link href={reportHref} className="v6-link">Something didn&apos;t feel right?</Link>{" "}Only the SimbaCasa team can see confidential feedback.</p>
    </div>}
  </RetroDialog>;
}
