"use client";

import { PageLink as Link } from "@/components/v6/page-navigation-loading";
import { accountEmailUnavailableMessage } from "@/lib/account-email-copy";
import { trackLaunchEvent } from "@/lib/launch-analytics";
import { useEffect, useRef, useState } from "react";
import { APPLICATION_MOTIVATION_MAX, applicationIntroduction, applicationQuestionKeys, applicationQuestions, isApplicationQuestion, type ApplicationProfile, type ApplicationQuestion } from "@/lib/application-profile";
import { APPLICATION_SOCIAL_LINK_MAX, normaliseApplicationSocialLink } from "@/lib/social-link";
import { HouseRulesDialog } from "./house-rules-dialog";
import { InvitationPrivacyNotice } from "./invitation-privacy-notice";
import { ApplicationScene } from "./v6/application-scene";
import { WindowTitleBar } from "./v6/window-title-bar";
import { ContactUs } from "./contact-us";
import { RetroError } from "./v6/retro-error";

// Keep unsaved answers in this tab's memory while the applicant visits the homepage.
let applicationDraft: { viewerId: string; fields: FormData } | undefined;

export function JoinForm({ viewerId, code, continueHref, de = false, referred = false, defaultApplication, defaultEmail, confirmedEmail, defaultAccepted, firstName }: {
  viewerId?: string;
  code: string | null;
  continueHref: string;
  de?: boolean;
  referred?: boolean;
  defaultApplication: ApplicationProfile | null;
  defaultEmail?: string;
  /** Already confirmed: shown as text and kept as it is. */
  confirmedEmail?: string;
  defaultAccepted?: boolean;
  firstName?: string;
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const linkError = de ? "Gib einen gültigen Link zu einer Website oder einem Social-Media-Profil ein." : "Enter a valid website or social media link.";
  const pending = de ? "Wird gespeichert…" : "Saving…";

  const [rulesOpen, setRulesOpen] = useState(false);
  const rulesTrigger = useRef<HTMLButtonElement>(null);
  const language = de ? "de" : "en";
  const agreement = de ? "Ich akzeptiere die Hausregeln und die Allgemeinen Geschäftsbedingungen." : "I agree to the House Rules and the Terms and Conditions.";

  const formRef = useRef<HTMLFormElement>(null);
  const [question, setQuestion] = useState<ApplicationQuestion | undefined>(defaultApplication?.question);
  const [answers, setAnswers] = useState<Partial<Record<ApplicationQuestion, string>>>(() =>
    defaultApplication?.question ? { [defaultApplication.question]: defaultApplication.motivation } : {});
  const legacyAnswer = defaultApplication && !defaultApplication.question ? defaultApplication.motivation : undefined;
  const draftKey = viewerId ? `simbacasa:application-answers:${viewerId}` : null;

  useEffect(() => {
    if (!draftKey) return;
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
      if (!draft || !isApplicationQuestion(draft.question)) return;
      const saved = Object.fromEntries(applicationQuestionKeys.flatMap(key =>
        typeof draft.answers?.[key] === "string" ? [[key, draft.answers[key].slice(0, APPLICATION_MOTIVATION_MAX)]] : []));
      setQuestion(draft.question);
      setAnswers(previous => ({ ...previous, ...saved }));
    } catch { /* The form works without browser storage. */ }
  }, [draftKey]);

  function updateAnswerDraft(selected: ApplicationQuestion, nextAnswers: Partial<Record<ApplicationQuestion, string>>) {
    setQuestion(selected);
    setAnswers(nextAnswers);
    if (!draftKey) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ question: selected, answers: nextAnswers }));
    } catch { /* Keep the answers in memory. */ }
  }
  useEffect(() => {
    if (!viewerId) return;
    if (!applicationDraft || applicationDraft.viewerId !== viewerId) {
      applicationDraft = undefined;
      return;
    }
    const fields = applicationDraft.fields;
    for (const name of ["email", "socialUrl"]) {
      const field = formRef.current?.elements.namedItem(name);
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        field.value = String(fields.get(name) ?? "");
      }
    }
    const accepted = formRef.current?.elements.namedItem("accepted");
    if (accepted instanceof HTMLInputElement) accepted.checked = fields.has("accepted");
  }, [viewerId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = new FormData(event.currentTarget);
    const socialUrl = form.get("socialUrl") as string;
    if ("error" in normaliseApplicationSocialLink(socialUrl)) {
      setError(linkError);
      return;
    }
    setError("");
    setSending(true);
    try {
      const response = await fetch("/api/join", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
          step: "application", code, de, question, motivation: question ? answers[question] : legacyAnswer, email: confirmedEmail ?? form.get("email"), socialUrl, accepted: form.has("accepted"),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.code === "wait" ? (de ? "Bitte warte einen Moment." : "Please wait a minute before trying again.")
          : data?.code === "telegram-unavailable"
            ? (de ? "Wir konnten deine Telegram-Mitgliedschaft gerade nicht prüfen. Versuch es bitte erneut." : "We couldn’t check your Telegram group membership just now. Please try again.")
            : data?.code === "invalid-invitation"
            ? (de ? "Für deine Bewerbung brauchst du eine gültige Einladung von einem SimbaCasa-Mitglied." : "You need a valid invitation from a SimbaCasa member to apply.")
            : data?.code === "invalid-social-url" ? linkError
            : data?.code === "email-unavailable" ? accountEmailUnavailableMessage(de)
            : de ? "Prüfe deine Angaben und versuch es erneut." : "Check your details and try again.");
        return;
      }
      if (applicationDraft?.viewerId === viewerId) applicationDraft = undefined;
      try { if (draftKey) sessionStorage.removeItem(draftKey); } catch { /* No local draft to clear. */ }
      trackLaunchEvent("application_started");
      window.location.replace(continueHref);
    } catch {
      setError(de ? "Bitte versuch es erneut." : "Please try again.");
    } finally { setSending(false); }
  }

  return <section lang={de ? "de" : "en"} className="special-window border border-petrol-deep bg-paper text-left shadow-[3px_3px_0_var(--color-line-strong)]">
    <WindowTitleBar label={de ? "Bei SimbaCasa bewerben" : "Apply to join SimbaCasa"} />
    <ApplicationScene scene="application" />
    <form ref={formRef} className="space-y-4 p-4 sm:p-5" onSubmit={submit} onChange={(event) => {
      if (viewerId) applicationDraft = { viewerId, fields: new FormData(event.currentTarget) };
    }}>
      <p className="font-retro text-sm">{de ? "Schritt 1 von 2 · Deine Bewerbung" : "Step 1 of 2 · Your application"}</p>
      {firstName && <p className="v6-h2 text-petrol">{de ? `Hallo, ${firstName}!` : `Hello, ${firstName}!`}</p>}
      <header className="space-y-2">
        <h1 className="v6-h2 text-petrol">{applicationIntroduction.heading}</h1>
        <p>{applicationIntroduction.trust}</p>
        <p>{applicationIntroduction.welcome}</p>
        <p className="text-sm text-ink-muted">{applicationIntroduction.review}</p>
      </header>
      <section className="space-y-2 border-t border-line pt-4" aria-labelledby="application-about">
        <h2 id="application-about" className="v6-h2 text-petrol">A little about you</h2>
      {confirmedEmail ? <div>
        <p className="label">{de ? "E-Mail-Adresse" : "Email address"}</p>
        <p className="break-words">{confirmedEmail}</p>
        <p className="text-sm italic text-ink-muted">{de ? "Bestätigt. Andere Mitglieder sehen sie nicht." : "Confirmed. Other members can’t see it."}</p>
      </div> : <>
        <label className="block">
          <span className="label">{de ? "E-Mail-Adresse" : "Email address"}</span>
          <input className="field" name="email" type="email" autoComplete="email" defaultValue={defaultEmail} aria-describedby="application-email-hint" maxLength={254} required />
        </label>
        <p id="application-email-hint" className="text-sm italic text-ink-muted">{de ? "Wir nutzen sie zur Bestätigung deines Kontos. Andere Mitglieder sehen sie nicht." : "We use it to confirm your account. Other members can’t see it."}</p>
      </>}
      <div>
        <label className="block" htmlFor="application-social-url">
          <span className="label">{de ? "Social Media oder persönliche Website (freiwillig)" : "Social media or personal website (optional)"}</span>
        </label>
        <input id="application-social-url" className="field" name="socialUrl" inputMode="url" autoCapitalize="none" spellCheck={false}
          defaultValue={defaultApplication?.socialUrl ?? ""} maxLength={APPLICATION_SOCIAL_LINK_MAX}
          placeholder={de ? "Link zu deinem Profil oder deiner Website" : "Paste a link to your profile or website"} aria-describedby="application-social-hint" />
        <p id="application-social-hint" className="mt-1 text-sm italic text-ink-muted">
          {de ? "So können wir dich noch ein bisschen besser kennenlernen." : "Another way for us to get to know you."}
        </p>
      </div>
      </section>
      <fieldset className="min-w-0 space-y-3 border-t border-line pt-4" aria-describedby="application-question-hint">
        <legend className="v6-h2 text-petrol">Getting to&nbsp;know you</legend>
        <p id="application-question-hint">Choose one question and tell us a little about yourself.</p>
        {legacyAnswer && !question && <div className="text-sm text-ink-muted">
          <p>What brings you to SimbaCasa?</p>
          <p className="whitespace-pre-wrap break-words">{legacyAnswer}</p>
          <p>You can keep your previous answer or choose a new question.</p>
        </div>}
        <div className="space-y-1">
          {applicationQuestionKeys.map(key => <label key={key} className="flex min-h-11 cursor-pointer items-start gap-2 py-2">
            <input type="radio" name="question" value={key} checked={question === key} required={!legacyAnswer}
              className="mt-1 accent-petrol" onChange={() => updateAnswerDraft(key, answers)} />
            <span>{applicationQuestions[key]}</span>
          </label>)}
        </div>
        {question && <label className="block">
          <span className="label">Your answer</span>
          <textarea className="field min-h-24" name="motivation" value={answers[question] ?? ""}
            onChange={event => updateAnswerDraft(question, { ...answers, [question]: event.target.value })}
            maxLength={APPLICATION_MOTIVATION_MAX} required />
        </label>}
      </fieldset>
      <section className="space-y-2 border-t border-line pt-4" aria-labelledby="application-trust">
        <h2 id="application-trust" className="v6-h2 text-petrol">Building trust</h2>
        {referred && <InvitationPrivacyNotice language={language} showPrivacyLink={false} />}
        <div className="flex min-h-11 items-start gap-2 text-sm">
          <input id="application-house-rules" className="mt-1 accent-petrol" name="accepted" type="checkbox"
            aria-label={agreement} defaultChecked={defaultAccepted} required />
          <span>
            <label htmlFor="application-house-rules" className="cursor-pointer">{de ? "Ich akzeptiere die" : "I agree to the"}</label>{" "}
            <button type="button" ref={rulesTrigger} aria-haspopup="dialog" className="v6-link cursor-pointer" onClick={() => setRulesOpen(true)}>
              {de ? "Hausregeln" : "House Rules"}
            </button>{" "}
            {de ? "und die" : "and the"}{" "}
            <Link className="v6-link" href={`/legal?lang=${language}#terms`} target="_blank" rel="noopener">
              {de ? "Allgemeinen Geschäftsbedingungen" : "Terms and Conditions"}
            </Link>.
          </span>
        </div>
        <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={`/legal?lang=${language}#privacy`} target="_blank" rel="noopener">
          {de ? "Datenschutzerklärung" : "Privacy Notice"}
        </Link>
      </section>
      {error && <RetroError>{error}</RetroError>}
      <div className="flex justify-end"><button className="btn btn-primary" disabled={sending}>{sending ? pending : de ? "Weiter zur Identitätsprüfung" : "Continue to identity check"}</button></div>
    </form>
    {error && <div className="px-4 pb-3 sm:px-5"><ContactUs topic="technical" context="application" /></div>}
    {rulesOpen && <HouseRulesDialog onClose={() => {
      setRulesOpen(false);
      requestAnimationFrame(() => rulesTrigger.current?.focus({ preventScroll: true }));
    }} />}
  </section>;
}
