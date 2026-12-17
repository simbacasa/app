"use client";

import { LegalLanguageSelector, readLegalLanguage } from "./legal-language-selector";
import type { LegalLanguage } from "@/lib/legal-language";
import Link from "next/link";
import { trackLaunchEvent } from "@/lib/launch-analytics";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { APPLICATION_MOTIVATION_MAX, type ApplicationProfile } from "@/lib/application-profile";
import { APPLICATION_SOCIAL_LINK_MAX, normaliseApplicationSocialLink } from "@/lib/social-link";
import { InvitationPrivacyNotice } from "./invitation-privacy-notice";
import { WindowTitleBar } from "./v6/window-title-bar";
import { RetroError } from "./v6/retro-error";

export function JoinForm({ code, de = false, referred = false, defaultApplication, defaultEmail, defaultAccepted, firstName }: {
  code: string | null;
  de?: boolean;
  referred?: boolean;
  defaultApplication: ApplicationProfile | null;
  defaultEmail?: string;
  defaultAccepted?: boolean;
  firstName?: string;
}) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const linkError = de ? "Gib einen gültigen Link zu einer Website oder einem Social-Media-Profil ein." : "Enter a valid website or social media link.";
  const pending = de ? "Wird gespeichert…" : "Saving…";

  const [legalLocale, setLegalLocale] = useState<LegalLanguage>("en");
  useEffect(() => setLegalLocale(readLegalLanguage()), []);
  const legalGerman = legalLocale === "de";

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
          step: "application", code, de, motivation: form.get("motivation"), email: form.get("email"), socialUrl, accepted: form.has("accepted"),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.code === "wait" ? (de ? "Bitte warte einen Moment." : "Please wait a minute before trying again.")
          : data?.code === "telegram-unavailable"
            ? (de ? "Wir konnten deine Telegram-Mitgliedschaft gerade nicht prüfen. Versuch es bitte erneut." : "We couldn’t check your Telegram group membership just now. Please try again.")
            : data?.code === "invalid-invitation"
            ? (de ? "Für deine Bewerbung brauchst du eine gültige Einladung oder eine bestätigte Mitgliedschaft in der Telegram-Gruppe." : "You need a valid invitation or confirmed Telegram group membership to apply.")
            : data?.code === "invalid-social-url" ? linkError
            : de ? "Prüfe deine Angaben und versuch es erneut." : "Check your details and try again.");
        return;
      }
      trackLaunchEvent("application_started");
      router.refresh();
    } catch {
      setError(de ? "Bitte versuch es erneut." : "Please try again.");
    } finally { setSending(false); }
  }

  return <section lang={de ? "de" : "en"} className="special-window border border-petrol-deep bg-paper text-left shadow-[3px_3px_0_var(--color-line-strong)]">
    <WindowTitleBar label={de ? "Bei SimbaCasa bewerben" : "Apply to join SimbaCasa"} />
    <form className="space-y-4 p-4 sm:p-5" onSubmit={submit}>
      <p className="font-retro text-sm">{de ? "Schritt 1 von 2 · Deine Bewerbung" : "Step 1 of 2 · Your application"}</p>
      {firstName && <p className="v6-h2 text-petrol">{de ? `Hallo, ${firstName}!` : `Hello, ${firstName}!`}</p>}
      <h1 className="v6-h2 text-petrol"><label htmlFor="application-motivation">{de ? "Was führt dich zu SimbaCasa?" : "What brings you to SimbaCasa?"}</label></h1>
      <textarea id="application-motivation" className="field min-h-24" name="motivation" defaultValue={defaultApplication?.motivation}
        placeholder={de ? "Erzähl uns ein wenig über dich und warum du dabei sein möchtest." : "Tell us a little about yourself and why you'd like to join."} maxLength={APPLICATION_MOTIVATION_MAX} required />
      <label className="block">
        <span className="label">{de ? "E-Mail-Adresse" : "Email address"}</span>
        <input className="field" name="email" type="email" autoComplete="email" defaultValue={defaultEmail} aria-describedby="application-email-hint" maxLength={254} required />
      </label>
      <p id="application-email-hint" className="text-sm italic text-ink-muted">{de ? "Wir nutzen sie zur Bestätigung deines Kontos. Andere Mitglieder sehen sie nicht." : "We use it to confirm your account. Other members can’t see it."}</p>
      <div>
        <label className="block" htmlFor="application-social-url">
          <span className="label">{de ? "Social Media oder persönliche Website (freiwillig)" : "Social media or personal website (optional)"}</span>
        </label>
        <input id="application-social-url" className="field" name="socialUrl" inputMode="url" autoCapitalize="none" spellCheck={false}
          defaultValue={defaultApplication?.socialUrl ?? ""} maxLength={APPLICATION_SOCIAL_LINK_MAX}
          placeholder={de ? "Instagram, LinkedIn, Website..." : "Instagram, LinkedIn, website..."} aria-describedby="application-social-hint" />
        <p id="application-social-hint" className="mt-1 text-sm italic text-ink-muted">
          {de ? "So können wir dich noch ein bisschen besser kennenlernen." : "Another way for us to get to know you."}
        </p>
      </div>
      <div lang={legalLocale}>
        <div className="flex justify-end"><LegalLanguageSelector locale={legalLocale} onChange={setLegalLocale} /></div>
        {referred && <InvitationPrivacyNotice language={legalLocale} />}
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input className="mt-1 accent-petrol" name="accepted" type="checkbox" defaultChecked={defaultAccepted} required />
          <span>{legalGerman ? "Ich akzeptiere die" : "I agree to the"}{" "}
            <Link className="v6-link" target="_blank" rel="noopener" href={legalGerman ? "/house-rules?lang=de" : "/house-rules?lang=en"}>
              {legalGerman ? "Hausregeln" : "House Rules"}
            </Link>.
          </span>
        </label>
        <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={`/privacy?lang=${legalLocale}`} target="_blank" rel="noopener">
          {legalGerman ? "Datenschutzerklärung" : "Privacy Notice"}
        </Link>
      </div>
      {error && <RetroError>{error}</RetroError>}
      <div className="flex justify-end"><button className="btn btn-primary" disabled={sending}>{sending ? pending : de ? "Weiter zur Identitätsprüfung" : "Continue to identity check"}</button></div>
    </form>
  </section>;
}
