"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { accountEmailUnavailableMessage } from "@/lib/account-email-copy";
import { APPLICATION_MOTIVATION_MAX, type ApplicationJourneyDraft, type ApplicationProfile } from "@/lib/application-profile";
import { profilePromptKeys, profilePrompts, type ProfilePromptKey } from "@/lib/profile-prompts";
import { PROFILE_ANSWER_MAX } from "@/lib/profile-text";
import { APPLICATION_SOCIAL_LINK_MAX, normaliseApplicationSocialLink } from "@/lib/social-link";
import { trackLaunchEvent } from "@/lib/launch-analytics";
import { ApplicationJourneyArt } from "./application-journey-art";
import { MotivationExplorer, preloadMotivationExplorer } from "./motivation-explorer";
import { ProfilePromptIcon } from "./profile-prompt-icon";
import { HouseRulesDialog } from "./house-rules-dialog";
import { InvitationPrivacyNotice } from "./invitation-privacy-notice";
import { RetroError } from "./v6/retro-error";

const fieldHelp = "mt-1.5 font-sans text-[13px] font-normal leading-snug text-ink-muted";
const milestones = ["Introduction", "Motivation", "The little things", "Contact details", "House Rules"];
const art = ["seat", "explorer", "littleThings", "question", "contact", "rules"] as const;

export function ApplicationJourney({ viewerId, code, continueHref, profile, email, confirmedEmail, referred, preview = false }: {
  viewerId?: string;
  code: string | null;
  continueHref: string;
  profile: ApplicationProfile | null;
  email?: string;
  confirmedEmail?: string;
  referred?: boolean;
  preview?: boolean;
}) {
  const [draft, setDraft] = useState<ApplicationJourneyDraft>(() => profile?.draft ?? {
    step: 0,
    motivation: profile?.question ? profile.legacyMotivation ?? "" : profile?.motivation ?? "",
    answers: profile?.littleThing ? { [profile.littleThing.prompt]: profile.littleThing.answer } : {},
    email: email ?? "",
    socialUrl: profile?.socialUrl ?? "",
  });
  const [saved, setSaved] = useState(draft);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rulesOpen, setRulesOpen] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  const rulesTrigger = useRef<HTMLButtonElement>(null);
  const { step, motivation, prompt, answers, socialUrl } = draft;
  const answer = prompt ? answers[prompt] ?? "" : "";
  const milestone = step < 3 ? step : step - 1;
  const scene = art[step] ?? "seat";
  if (step < 2) preloadMotivationExplorer();

  // Answers are saved on Continue. Until then this tab keeps them, so a reload doesn't lose them.
  const draftKey = viewerId ? `simbacasa:application-journey:${viewerId}` : null;
  useEffect(() => {
    if (!draftKey) return;
    try {
      const kept = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
      if (!kept || kept.step !== step || kept.prompt !== prompt) return;
      setDraft(current => ({ ...current,
        ...(typeof kept.motivation === "string" && { motivation: kept.motivation }),
        ...(typeof kept.email === "string" && { email: kept.email }),
        ...(typeof kept.socialUrl === "string" && { socialUrl: kept.socialUrl }),
        ...(prompt && typeof kept.answers?.[prompt] === "string" && { answers: { ...current.answers, [prompt]: kept.answers[prompt] } }),
      }));
    } catch { /* The form works without browser storage. */ }
    // Only when the page opens: later steps already hold their own answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  function edit(change: Partial<ApplicationJourneyDraft>) {
    const updated = { ...draft, ...change };
    setDraft(updated);
    if (!draftKey) return;
    try { sessionStorage.setItem(draftKey, JSON.stringify(updated)); } catch { /* Keep the answers in memory. */ }
  }

  function forgetDraft() {
    try { if (draftKey) sessionStorage.removeItem(draftKey); } catch { /* No local draft to clear. */ }
  }

  async function send(payload: object) {
    const response = await fetch("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (response.ok) return;
    const failure = await response.json().catch(() => null);
    throw new Error(failure?.code === "email-unavailable" ? accountEmailUnavailableMessage(false)
      : failure?.code === "telegram-unavailable" ? "We couldn’t check your Telegram membership just now. Please try again."
      : failure?.code === "invalid-invitation" ? "You need a valid invitation from a SimbaCasa member to apply."
      : failure?.code === "wait" ? "Please wait a minute before trying again."
      : "We couldn’t save your application. Please try again.");
  }

  async function go(next: number, selected = prompt) {
    if (busy) return;
    const updated = { ...draft, step: next, prompt: selected };
    setBusy(true);
    setError("");
    try {
      if (!preview) await send({ step: "application-draft", code, draft: updated });
      setDraft(updated);
      setSaved(updated);
      forgetDraft();
      requestAnimationFrame(() => heading.current?.focus());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Please try again.");
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (step === 1 && !motivation.trim()) || (step === 3 && !answer.trim())) return;
    if (step === 4 && "error" in normaliseApplicationSocialLink(socialUrl)) {
      setError("Enter a valid website or social media link.");
      return;
    }
    if (step !== 5) { await go(step + 1); return; }
    if (!accepted || !prompt) return;
    if (preview) { window.location.assign(continueHref); return; }
    setBusy(true);
    setError("");
    try {
      await send({ step: "application-journey", code, motivation, email: confirmedEmail ?? draft.email,
        socialUrl, accepted, littleThing: { prompt, answer } });
      forgetDraft();
      trackLaunchEvent("application_started");
      window.location.replace(continueHref);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Please try again.");
    } finally { setBusy(false); }
  }

  function chooseQuestion(selected: ProfilePromptKey) {
    void go(3, selected);
  }

  return <section className="onboarding-panel" aria-label="Your application"
    data-unsaved={JSON.stringify(draft) !== JSON.stringify(saved) || undefined}>
    {scene === "explorer" ? <MotivationExplorer /> : <ApplicationJourneyArt scene={scene} prompt={prompt} />}
    <form onSubmit={submit} className="mx-auto mt-1 space-y-4">
      <div tabIndex={-1} ref={heading} className="text-center outline-none">
        {step === 0 && <>
          <h1 className="v6-h1 text-balance">We’d love to get to know you.</h1>
          <p className="mt-2 font-sans font-normal">Behind every home is a person.</p>
          <p className="mt-1 font-sans font-normal">Tell us a bit about yourself.</p>
          <p className="mx-auto mt-4 max-w-sm text-balance font-sans text-sm font-normal text-ink-muted">At the end there’s a quick ID check, so have your ID or passport nearby. It’s how we all know who we’re sharing our homes with.</p>
        </>}
        {step === 1 && <h1 className="v6-h1" id="journey-question">What brings you to SimbaCasa?</h1>}
        {step === 2 && <>
          <h1 className="v6-h1">The little things.</h1>
          <p className="mt-2">Pick one to complete. Members can see it on your profile once you join. You can add the others later.</p>
        </>}
        {step === 3 && <h1 className="v6-h1 text-balance" id="journey-question">{prompt && profilePrompts[prompt]}</h1>}
        {step === 4 && <h1 className="v6-h1">A few details.</h1>}
        {step === 5 && <>
          <h1 className="v6-h1"><button ref={rulesTrigger} type="button" className="v6-link min-h-11" aria-haspopup="dialog"
            onClick={() => setRulesOpen(true)}>Our House Rules.</button></h1>
          <p className="text-sm text-ink-muted">Click to read</p>
        </>}
      </div>
      {step === 1 && <div className="mx-auto max-w-md">
        <textarea className="field block min-h-28 w-full" aria-labelledby="journey-question" aria-describedby="journey-motivation-help"
          placeholder="In your own words…" required maxLength={APPLICATION_MOTIVATION_MAX} value={motivation}
          onChange={event => edit({ motivation: event.target.value })} />
        <p id="journey-motivation-help" className={fieldHelp}>A few words are enough.</p>
      </div>}
      {step === 2 && <div className="grid gap-2">
        {profilePromptKeys.map(key => <button key={key} type="button" disabled={busy} onClick={() => chooseQuestion(key)}
          className="flex min-h-11 items-center gap-3 border border-petrol bg-paper px-3 py-2 text-left shadow-[2px_2px_0_var(--color-line-strong)] hover:bg-petrol-tint">
          <ProfilePromptIcon prompt={key} />
          <span>{profilePrompts[key]}</span>
        </button>)}
      </div>}
      {step === 3 && prompt && <>
        <textarea className="field mx-auto block min-h-28 max-w-md" aria-labelledby="journey-question" aria-describedby="journey-answer-help" placeholder="In your own words…"
          required maxLength={PROFILE_ANSWER_MAX} value={answer}
          onChange={event => edit({ answers: { ...answers, [prompt]: event.target.value } })} />
        <div className="mx-auto flex max-w-md items-baseline justify-between gap-3 text-sm text-ink-muted">
          <p id="journey-answer-help">Members can see this on your profile once you join.</p>
          <p className="shrink-0 tabular-nums">{answer.length} / {PROFILE_ANSWER_MAX}</p>
        </div>
      </>}
      {step === 4 && <div className="space-y-4">
        <div><label className="block">
          <span className="label">Email address</span>
          <input className="field" type="email" placeholder="you@example.com" autoComplete="email" maxLength={254}
            value={confirmedEmail ?? draft.email} readOnly={Boolean(confirmedEmail)} required aria-describedby="journey-email-help"
            onChange={event => edit({ email: event.target.value })} />
        </label>
        <p id="journey-email-help" className={fieldHelp}>To confirm your account and keep you posted. Other members can’t see it.</p></div>
        <div><label className="block">
          <span className="label">Social profile or website</span>
          <input className="field" inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="Link to your profile or website"
            value={socialUrl} maxLength={APPLICATION_SOCIAL_LINK_MAX} aria-describedby="journey-social-help"
            onChange={event => edit({ socialUrl: event.target.value })} />
        </label>
        <p id="journey-social-help" className={fieldHelp}>Only if you’d like to share it.</p></div>
      </div>}
      {step === 5 && <>
        <label className="flex min-h-11 items-center justify-center gap-2">
          <input type="checkbox" className="accent-petrol" required checked={accepted}
            onChange={event => setAccepted(event.target.checked)} />
          <span>I agree to the House Rules and the{" "}
            <Link href="/legal?lang=en#terms" className="v6-link" target="_blank" rel="noopener">Terms and Conditions</Link>.</span>
        </label>
        {referred && <InvitationPrivacyNotice language="en" showPrivacyLink={false} />}
      </>}
      {error && <RetroError>{error}</RetroError>}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {step > 0 && <button className="btn btn-secondary" type="button" disabled={busy}
          onClick={() => void go(step === 4 ? (prompt ? 3 : 2) : step - 1)}>‹ Back</button>}
        {step !== 2 && <button className="btn btn-primary" disabled={busy || (step === 5 && !accepted)}>
          {busy ? "Saving…" : step === 0 ? "Let’s begin" : step === 5 ? "Continue to identity check" : "Continue"}
        </button>}
      </div>
      <div role="group" aria-label={`Step ${milestone + 1} of 5: ${milestones[milestone]}`}
        className="flex items-center justify-center gap-2 font-retro text-base text-petrol">
        <span className="flex gap-1" aria-hidden="true">
          {milestones.map((name, index) => <span key={name}
            className={`size-2 border border-petrol ${index <= milestone ? "bg-petrol" : ""}`} />)}
        </span>
        <span aria-hidden="true">{milestone + 1} of 5</span>
      </div>
    </form>
    {rulesOpen && <HouseRulesDialog onClose={() => {
      setRulesOpen(false);
      requestAnimationFrame(() => rulesTrigger.current?.focus({ preventScroll: true }));
    }} />}
  </section>;
}
