"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "./avatar";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";
import type { ExperienceReview } from "@/lib/home-sharing-experiences";

const questions = {
  host: ["Was your home treated with care?", "Were your agreements respected?", "Was communication easy and reliable?", "Was your home left in good condition?"],
  guest: ["Did the home match its description?", "Did you feel welcome?", "Was communication easy and reliable?", "Were the arrangements fair and transparent?"],
};
const answerChoices = [["yes", "Yes"], ["partly", "Partly"], ["no", "No"]] as const;
const recommendationChoices = [["absolutely", "Absolutely"], ["maybe", "Maybe"], ["no", "No"]] as const;

export function ExperienceWindow({ id, viewerId, name, image, city, dates, asHost, reviewOpen, initial, published, reportHref }: {
  id: string; viewerId: string; name: string; image: string | null; city: string | null;
  dates: { id: number; label: string; cancelled: boolean; upcoming: boolean }[];
  asHost: boolean; reviewOpen: boolean; initial?: ExperienceReview; published: boolean; reportHref: string;
}) {
  const router = useRouter();
  const key = `experience-draft:${viewerId}:${id}`;
  const [draft, setDraft] = useState<{ answers: string[]; recommendation: string; body: string }>(
    initial ?? { answers: ["", "", "", ""], recommendation: "", body: "" },
  );
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancel, setCancel] = useState<number | null>(null);

  useEffect(() => {
    if (!reviewOpen) return;
    try {
      const data = sessionStorage.getItem(key);
      if (data) setDraft(JSON.parse(data));
    } catch { /* The form also works without browser storage. */ }
  }, [key, reviewOpen]);

  function update(value: typeof draft) {
    setDraft(value);
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  async function send(period?: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/experiences/${id}`, {
        method: period ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(period ? { period } : draft),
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
    footer={reviewOpen && !status ? <button className="btn btn-primary w-full sm:w-auto" form="experience-review"
      disabled={busy || draft.answers.some(answer => !answer) || !draft.recommendation}>Share your experience ›</button> : undefined}>
    {status ? <div className="space-y-3">
      <h1 className="v6-h2">Thanks for sharing your experience.</h1>
      <p>Your experience helps us build a community where everyone can feel a little more at home.</p>
      <p role="status">{status === "published" ? "Your experience has been published." : "Your experience is awaiting publication. You can edit it from My Posts until it is published."}</p>
      <Link href="/my-listings" className="btn btn-primary">My Posts</Link>
    </div> : <div className="space-y-4">
      <h1 className="v6-h2">{asHost ? "How was sharing your home?" : "How was your stay?"}</h1>
      <div className="flex items-start gap-3">
        <div className="border border-line bg-paper p-1 pb-2"><Avatar size={44} name={name} image={image} /></div>
        <div><p>{name}{city && ` · ${city}`}</p>
          <ul className="text-sm text-ink-muted">{dates.map(date => <li key={date.id}>
            {date.label}{date.cancelled && " · Cancelled"}
            {date.upcoming && (cancel === date.id ? <span className="ml-2">
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => send(date.id)}>Confirm cancellation</button>
              <button type="button" className="v6-link ml-2 min-h-11" onClick={() => setCancel(null)}>Keep dates</button>
            </span> : <button type="button" className="v6-link ml-2 min-h-11" onClick={() => setCancel(date.id)}>Cancel these dates</button>)}
          </li>)}</ul>
        </div>
      </div>
      {reviewOpen ? <form id="experience-review" className="space-y-3" onSubmit={event => { event.preventDefault(); void send(); }}>
        <p className="text-sm text-ink-muted">The first four answers are for the SimbaCasa team only. Approved members can see your recommendation and any reflection after publication, along with your first name and photo.</p>
        {questions[asHost ? "host" : "guest"].map((question, index) => <fieldset key={question}>
          <legend className="text-sm font-medium">{question}</legend>
          <div className="flex flex-wrap gap-2">{answerChoices.map(([value, label]) => <label key={value} className={`btn retro-choice ${draft.answers[index] === value ? "btn-primary" : "btn-secondary"} focus-within:outline-2 focus-within:outline-offset-2`}>
            <input type="radio" name={`question-${index}`} className="sr-only" checked={draft.answers[index] === value}
              onChange={() => update({ ...draft, answers: draft.answers.map((answer, position) => position === index ? value : answer) })} />{label}
          </label>)}</div>
        </fieldset>)}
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
      </form> : <p>{published ? "Your experience has been published." : "The review window is closed or has yet to open."}</p>}
      {error && <RetroError>{error}</RetroError>}
      <p className="text-sm"><Link href={reportHref} className="v6-link">Something didn&apos;t feel right?</Link>{" "}Only the SimbaCasa team can see confidential feedback.</p>
    </div>}
  </RetroDialog>;
}
