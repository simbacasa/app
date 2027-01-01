"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { againLabel, ResponseIcon } from "./experience-breakdown";
import { patchReview, ReviewActions } from "./review-actions";
import { CONCERN_DETAILS_MAX, concernTopics, experienceAnswerLabels, experienceQuestions, SIDE_MAX, type ConcernTopic, type ExperienceAnswer } from "@/lib/experience-questions";
import { ListingPhotograph } from "./listing-photograph";
import { ThanksScene } from "./home-scenes";
import { ProfileSticker } from "./profile-sticker";
import type { StickerPreferences } from "@/lib/profile-sticker";
import { ShareHouseGuide } from "./house-guide/share";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";
import type { ExperienceReview } from "@/lib/home-sharing-experiences";
import { rememberStayHappened, saidStayHappened } from "@/lib/stay-answer";

const answerChoices = Object.entries(experienceAnswerLabels) as [ExperienceAnswer, string][];
const recommendationChoices = [["absolutely", "Absolutely"], ["maybe", "Maybe"], ["no", "No"]] as const;

const topicChoices = Object.entries(concernTopics) as [ConcernTopic, (typeof concernTopics)[ConcernTopic]][];
const profileStays = "/profile#home-sharing-experiences";
const noConcern = { topics: [] as ConcernTopic[], details: "", contact: false };

type PublishedReview = Pick<ExperienceReview, "body" | "recommendation"> & { id: number; reply: string | null };

function ReviewText({ title, shownOn, review, again, replyTitle, children }: {
  title: string; shownOn: string | null; review: PublishedReview; again: string; replyTitle: string; children?: ReactNode;
}) {
  return <section className="space-y-1 [overflow-wrap:anywhere]">
    <h2 className="v6-h3 text-petrol">{title}</h2>
    {review.body && <blockquote className="whitespace-pre-wrap font-display leading-relaxed">{review.body}</blockquote>}
    <p className="flex items-start gap-2 text-sm text-ink-soft">
      <span className="mt-0.5 shrink-0"><ResponseIcon response={review.recommendation} /></span>{again}.
    </p>
    {review.reply && <div className="pl-4 pt-1">
      <p className="text-sm text-ink-muted">{replyTitle}</p>
      <blockquote className="whitespace-pre-wrap font-display leading-relaxed">{review.reply}</blockquote>
    </div>}
    {shownOn && <p className="text-sm text-ink-muted">{shownOn}</p>}
    {children}
  </section>;
}

export function ExperienceWindow({ id, viewerId, profileHref, name, image, profileSticker, home, line, dates, asHost, reviewOpen, reviewDeadline, reviewOpensOn, initial, published, ownHidden, question, reviews, reportHref,
  denied, canDeny, askWhatsWrong, free, rented, available, finished, guide }: {
  /** The notes about the home, for the host to share and the guest to read. `note` is what the guest left. */
  guide: { listingId: number; written: boolean; open: boolean; current: boolean; readable: boolean; note: string | null } | null;
  id: string; viewerId: string; profileHref: string | null; name: string; image: string | null; profileSticker: StickerPreferences | null; 
  /** Where the stay was. `href` only while the post can be opened. */
  home: { title: string; city: string | null; photo: string | null; photoPosition?: string; href: string | null };
  /** "You stayed with Cleo" */
  line: string;
  dates: { id: number; label: string; cancelled: boolean; canCancel: boolean; change: { startsOn: string; endsOn: string; earliestEnd: string } | null }[];
  asHost: boolean; reviewOpen: boolean; reviewDeadline: string | null; reviewOpensOn: string | null; initial?: ExperienceReview; published: boolean; reportHref: string | null;
  /** The team hid this person's review, for good or while it looks into a report. */
  ownHidden: boolean;
  /** What the team wants to know about it before deciding. */
  question: { review_id: number; question: string; side: string | null } | null;
  /** Both are null until they're published. */
  reviews: { own: PublishedReview | null; theirs: PublishedReview | null };
  /** Who told us that the stay didn't take place. */
  denied: { mine: boolean; other: boolean }; canDeny: boolean; askWhatsWrong: boolean;
  /** Dates the host can put back online. */
  free: string[]; rented: boolean;
  /** The other person is an active member, so they can be told and reviewed. */
  available: boolean;
  /** It has left My Posts and is on their own profile now. */
  finished: boolean;
}) {
  const router = useRouter();
  const key = `experience-draft:${viewerId}:${id}`;
  const [draft, setDraft] = useState<{ answers: string[]; recommendation: string; body: string; concern?: typeof noConcern }>(
    initial ? { ...initial, answers: initial.answers.map(answer => answer ?? "") } : { answers: ["", "", "", ""], recommendation: "", body: "" },
  );
  const [confirmed, setConfirmed] = useState(Boolean(initial));
  const stayHappened = denied.mine ? false : confirmed ? true : null;
  const needsWords = draft.recommendation === "maybe" || draft.recommendation === "no";
  const showReview = reviewOpen && stayHappened === true;
  const concern = draft.concern ?? noConcern;
  const [status, setStatus] = useState("");
  const [concernSent, setConcernSent] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancel, setCancel] = useState<number | null>(null);
  const [change, setChange] = useState<{ id: number; startsOn: string; endsOn: string } | null>(null);
  const [side, setSide] = useState(question?.side ?? "");
  const [sideSaved, setSideSaved] = useState(false);
  const [askingWrong, setAskingWrong] = useState(askWhatsWrong && canDeny && !denied.mine);
  const [putBack, setPutBack] = useState<"online" | "price" | "saved" | null>(null);

  useEffect(() => {
    if (!reviewOpen) return;
    try {
      const data = sessionStorage.getItem(key);
      if (data) setDraft(JSON.parse(data));
    } catch { /* The form also works without browser storage. */ }
    if (saidStayHappened(viewerId, id)) setConfirmed(true);
  }, [id, key, reviewOpen, viewerId]);

  function confirmStay(happened: boolean) {
    setConfirmed(happened);
    rememberStayHappened(viewerId, id, happened);
  }

  function update(value: typeof draft) {
    setDraft(value);
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  async function request(method: "POST" | "PATCH", body: Record<string, unknown>, then: (result: { status?: string; concernSent?: boolean | null } | null) => void) {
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

  const save = (body: Record<string, unknown>, then?: (result: { status?: string; concernSent?: boolean | null } | null) => void) =>
    request("PATCH", body, result => { then?.(result); router.refresh(); });

  const updateConcern = (value: Partial<typeof noConcern>) => update({ ...draft, concern: { ...concern, ...value } });

  function submitReview() {
    if (showReview) void request("POST", { ...draft, answers: draft.answers.map(answer => answer || null), stayHappened: true }, result => {
      setStatus(result?.status ?? "waiting");
      setConcernSent(result?.concernSent ?? null);
      if (result?.status === "published") router.refresh();
      try { sessionStorage.removeItem(key); } catch {}
    });
  }

  const writtenReviews = (reviews.theirs || reviews.own) && <div className="space-y-5 border-t border-line pt-4">
    {reviews.theirs && <ReviewText title={available ? `${name}’s review` : "Review by a former member"} shownOn="Shown on your profile" review={reviews.theirs} replyTitle="Your reply"
      again={againLabel(reviews.theirs.recommendation, "you", asHost ? "host" : "guest")}>
      <ReviewActions reviewId={reviews.theirs.id} reply={reviews.theirs.reply} />
    </ReviewText>}
    {reviews.own && <ReviewText title="Your review" shownOn={available ? `Shown on ${name}’s profile` : null} review={reviews.own}
      again={againLabel(reviews.own.recommendation, name, asHost ? "guest" : "host")} replyTitle={`${name}’s reply`} />}
  </div>;

  const deny = () => save({ action: "deny" }, () => { setAskingWrong(false); confirmStay(false); });

  async function tellSide() {
    if (busy || !question || !side.trim()) return;
    setBusy(true);
    setError("");
    try {
      await patchReview(question.review_id, { action: "side", text: side.trim() });
      setSideSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That didn't go through. Try again.");
    } finally { setBusy(false); }
  }

  const photo = home.photo && <ListingPhotograph src={home.photo} position={home.photoPosition} className={`mb-2 w-full object-cover ${showReview ? "h-28" : "h-40 sm:h-56"}`} />;

  return <RetroDialog title={asHost ? "Your guest" : "Your stay"} onClose={() => router.push(status || finished ? profileStays : "/my-posts")} busy={busy} writing={!status} topAction page keepsText lockScroll wide
    footer={showReview && !status ? <button className="btn btn-primary w-full sm:w-auto" form="experience-review"
      disabled={busy || !draft.recommendation || (needsWords && !draft.body.trim())}>Share<span className="max-sm:sr-only"> your experience ›</span></button> : undefined}>
    {status ? <div className="space-y-3">
      {/* Only after a good stay. Anyone who had a bad one shouldn’t get a heart. */}
      {draft.recommendation === "absolutely" && concernSent === null && <ThanksScene />}
      <h1 className="v6-h2">Thanks for sharing your experience.</h1>
      <p>Your experience helps us build a community where everyone can feel a little more at home.</p>
      <p role="status">{status === "published" ? "Your experience has been published." : `Your review stays private until you’ve both submitted. If only you submit, it becomes visible to approved members on ${reviewDeadline}. You can edit it from your profile until it’s published.`}</p>
      {concernSent && <p>Our team has your private message too.{concern.contact && " We’ll be in touch."}</p>}
      {concernSent === false && <RetroError>Your private message didn’t reach our team.{reportHref && <> <Link href={reportHref} className="v6-link">Please send it here</Link>.</>}</RetroError>}
      {writtenReviews}
      <Link href={profileStays} className="btn btn-primary">Your profile</Link>
    </div> : <div className="space-y-4">
      <div className="space-y-1 [overflow-wrap:anywhere]">
        {photo && (home.href ? <Link href={home.href} tabIndex={-1} aria-hidden="true" className="block">{photo}</Link> : photo)}
        <p className="v6-h3 text-petrol">{home.title}</p>
        <p className="flex flex-wrap items-center gap-x-4 text-sm text-ink-muted">
          {home.city}{home.href && <Link href={home.href} className="v6-link inline-flex min-h-11 items-center">{asHost ? "See your home" : "See the home"}</Link>}
        </p>
      </div>
      <div className="flex items-start gap-4">
        {profileHref ? <Link href={profileHref} aria-label={`View ${name}’s profile`} className="block w-24 max-w-[40%] flex-none">
          <ProfileSticker size="compact" name={name} image={image} preferences={profileSticker} />
        </Link> : <ProfileSticker size="compact" name={name} image={image} preferences={profileSticker} />}
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="v6-h2 text-petrol">{line}</h1>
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
      {guide && !asHost && guide.readable && <Link href={`/experiences/${id}/guide`} className="btn btn-primary">Open {name}’s house guide</Link>}
      {guide && asHost && (guide.current || guide.note) && <section id="house-guide" className="space-y-2 border-t border-line pt-4" aria-labelledby="house-guide-title">
        <h2 id="house-guide-title" className="v6-h3 text-petrol">House guide</h2>
        {guide.note && <div className="pb-2 [overflow-wrap:anywhere]">
          <p className="text-sm text-ink-muted">{name} left you a note</p>
          <blockquote className="whitespace-pre-wrap font-display leading-relaxed">{guide.note}</blockquote>
        </div>}
        {guide.current && <ShareHouseGuide arrangement={id} listingId={guide.listingId} name={name} written={guide.written} initial={guide.open} />}
      </section>}
      {question && <form className="space-y-2 border-t border-line pt-4" onSubmit={event => { event.preventDefault(); void tellSide(); }}>
        <h2 className="v6-h3 text-petrol">Our team has a question about your review</h2>
        <p className="whitespace-pre-wrap text-sm">{question.question}</p>
        <label className="block">
          <span className="label">Your side</span>
          <textarea className="field" rows={3} maxLength={SIDE_MAX} required value={side} onChange={event => { setSide(event.target.value); setSideSaved(false); }} />
        </label>
        <p className="text-sm text-ink-muted" role="status">{sideSaved ? "Thanks. We’ll let you know what we decide." : "Only our team reads this."}</p>
        <button className="btn btn-primary" disabled={busy || sideSaved || !side.trim()}>Send to our team</button>
      </form>}
      {ownHidden && <p role="status">{question ? "Your review isn’t shown while we look into it." : "Your review isn’t shown at the moment."}</p>}
      {putBack ? <div role="status" className="border border-line bg-paper p-3">
        <p>{putBack === "online" ? "Your dates are back online." : putBack === "price"
          ? "Your dates are back in your post. Check the price, then it can go online again." : "Your dates are back in your post."}</p>
        <Link href="/my-posts" className="v6-link inline-flex min-h-11 items-center">My Posts</Link>
      </div> : free.length > 0 && <section className="space-y-2 border border-line bg-paper p-3" aria-labelledby="free-dates">
        <h2 id="free-dates" className="v6-h3 text-petrol">These dates are free again</h2>
        <p className="text-sm">{free.join(" · ")}</p>
        <button type="button" className="btn btn-primary" disabled={busy}
          onClick={() => save({ action: "put-back" }, result => setPutBack((result?.status ?? "online") as "online"))}>Put them back online</button>
      </section>}
      {rented && <p className="text-sm">Your home is marked as rented. When it’s free again, choose “Available again” in <Link href="/my-posts" className="v6-link">My Posts</Link>.</p>}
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
          <Link href={finished ? profileStays : "/my-posts"} className="btn btn-primary">{finished ? "Back to your profile" : "Back to My Posts"}</Link>
          {canDeny && <button type="button" className="v6-link min-h-11" disabled={busy}
            onClick={() => save({ action: "undo-deny" }, () => confirmStay(true))}>It did take place</button>}
        </div>
      </div>}
      {showReview && <h2 className="v6-h2 border-t border-line pt-4">{asHost ? "How was sharing your home?" : "How was your stay?"}</h2>}
      {showReview && <form id="experience-review" className="space-y-3" onSubmit={event => { event.preventDefault(); submitReview(); }}>
        <section className="space-y-3" aria-labelledby="member-review-answers">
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
            {needsWords && <span id="say-why" className="block text-sm text-ink-muted">Tell other members why in a few words.</span>}
            <textarea className="field mt-2" rows={3} maxLength={1000} value={draft.body}
              onChange={event => update({ ...draft, body: event.target.value })} placeholder="What would you like to share about your experience?"
              required={needsWords} aria-describedby={needsWords ? "say-why" : undefined} />
          </label>
        </section>
        <section className="space-y-3 border-t border-line pt-3" aria-labelledby="team-review-answers">
          <div>
            <h2 id="team-review-answers" className="v6-h3 text-petrol">For the SimbaCasa team only</h2>
            <p className="text-sm text-ink-muted">Optional. No other member sees these answers.</p>
          </div>
          {draft.recommendation === "no" && <div className="space-y-3">
            <fieldset>
              <legend className="text-sm font-medium">Sorry to hear that. What went wrong?</legend>
              {topicChoices.map(([topic, label]) => <label key={topic} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 shrink-0 accent-petrol" checked={concern.topics.includes(topic)}
                  onChange={event => updateConcern({ topics: topicChoices.map(([key]) => key).filter(key => key === topic ? event.target.checked : concern.topics.includes(key)) })} />
                {label[asHost ? "host" : "guest"]}
              </label>)}
            </fieldset>
            <label className="block"><span className="text-sm font-medium">What happened?</span>
              <textarea className="field mt-1" rows={3} maxLength={CONCERN_DETAILS_MAX} value={concern.details}
                onChange={event => updateConcern({ details: event.target.value })} />
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 shrink-0 accent-petrol" checked={concern.contact}
                onChange={event => updateConcern({ contact: event.target.checked })} />Please get in touch with me
            </label>
          </div>}
          {experienceQuestions[asHost ? "host" : "guest"].map((question, index) => <fieldset key={question}>
            <legend className="text-sm font-medium">{question}</legend>
            <div className="flex flex-wrap gap-2">{answerChoices.map(([value, label]) => <label key={value} className={`btn retro-choice relative ${draft.answers[index] === value ? "btn-primary" : "btn-secondary"} focus-within:outline-2 focus-within:outline-offset-2`}>
              <input type="radio" name={`question-${index}`} className="sr-only" checked={draft.answers[index] === value}
                onChange={() => update({ ...draft, answers: draft.answers.map((answer, position) => position === index ? value : answer) })} />{label}
            </label>)}</div>
          </fieldset>)}
        </section>
      </form>}
      {writtenReviews}
      {!reviewOpen && !reviews.own && !ownHidden && !denied.mine && available && dates.some(date => !date.cancelled) && <p>{published ? "Your experience has been published."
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
