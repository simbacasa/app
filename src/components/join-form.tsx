"use client";

import Link from "next/link";
import { accountEmailUnavailableMessage } from "@/lib/account-email-copy";
import { trackLaunchEvent } from "@/lib/launch-analytics";
import { useEffect, useRef, useState } from "react";
import { APPLICATION_MOTIVATION_MAX, type ApplicationProfile } from "@/lib/application-profile";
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
  const agreement = de ? "Ich akzeptiere die Hausregeln." : "I agree to the House Rules.";

  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!viewerId) return;
    if (!applicationDraft || applicationDraft.viewerId !== viewerId) {
      applicationDraft = undefined;
      return;
    }
    const fields = applicationDraft.fields;
    for (const name of ["motivation", "email", "socialUrl"]) {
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
          step: "application", code, de, motivation: form.get("motivation"), email: confirmedEmail ?? form.get("email"), socialUrl, accepted: form.has("accepted"),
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
      <h1 className="v6-h2 text-petrol"><label htmlFor="application-motivation">{de ? "Was führt dich zu SimbaCasa?" : "What brings you to SimbaCasa?"}</label></h1>
      <textarea id="application-motivation" className="field min-h-24" name="motivation" defaultValue={defaultApplication?.motivation}
        placeholder={de ? "Erzähl uns ein wenig über dich und warum du dabei sein möchtest." : "Tell us a little about yourself and why you'd like to join."} maxLength={APPLICATION_MOTIVATION_MAX} required />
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
      <div>
        {referred && <InvitationPrivacyNotice language={language} showPrivacyLink={false} />}
        <div className="flex min-h-11 items-start gap-2 text-sm">
          <input id="application-house-rules" className="mt-1 accent-petrol" name="accepted" type="checkbox"
            aria-label={agreement} defaultChecked={defaultAccepted} required />
          <span>
            <label htmlFor="application-house-rules">{de ? "Ich akzeptiere die" : "I agree to the"}</label>{" "}
            <button type="button" ref={rulesTrigger} aria-haspopup="dialog" className="v6-link cursor-pointer" onClick={() => setRulesOpen(true)}>
              {de ? "Hausregeln" : "House Rules"}
            </button>.
          </span>
        </div>
        <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={`/legal?lang=${language}#privacy`} target="_blank" rel="noopener">
          {de ? "Datenschutzerklärung" : "Privacy Notice"}
        </Link>
      </div>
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
