"use client";

import Link from "next/link";
import { trackLaunchEvent } from "@/lib/launch-analytics";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { APPLICATION_MOTIVATION_MAX, type ApplicationProfile } from "@/lib/application-profile";
import { InvitationPrivacyNotice } from "./invitation-privacy-notice";
import { WindowTitleBar } from "./v6/window-title-bar";
import { RetroError } from "./v6/retro-error";

export function JoinForm({ code, de = false, referred = false, defaultApplication, defaultEmail, firstName }: {
  code: string | null;
  de?: boolean;
  referred?: boolean;
  defaultApplication: ApplicationProfile | null;
  defaultEmail?: string;
  firstName?: string;
}) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const pending = de ? "Wird gespeichert…" : "Saving…";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setSending(true);
    try {
      const response = await fetch("/api/join", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
          step: "application", code, de, motivation: form.get("motivation"), email: form.get("email"), accepted: form.has("accepted"),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.code === "wait" ? (de ? "Bitte warte einen Moment." : "Please wait a minute before trying again.")
          : data?.code === "telegram-unavailable"
            ? (de ? "Wir konnten deine Telegram-Mitgliedschaft gerade nicht prüfen. Versuch es bitte erneut." : "We couldn’t check your Telegram group membership just now. Please try again.")
            : data?.code === "invalid-invitation"
            ? (de ? "Für deine Bewerbung brauchst du eine gültige Einladung oder eine bestätigte Mitgliedschaft in der Telegram-Gruppe." : "You need a valid invitation or confirmed Telegram group membership to apply.")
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
      <textarea id="application-motivation" className="field min-h-24" name="motivation" defaultValue={defaultApplication?.motivation} maxLength={APPLICATION_MOTIVATION_MAX} required />
      <label className="block">
        <span className="label">{de ? "E-Mail-Adresse" : "Email address"}</span>
        <input className="field" name="email" type="email" autoComplete="email" defaultValue={defaultEmail} aria-describedby="application-email-hint" maxLength={254} required />
      </label>
      <p id="application-email-hint" className="text-sm italic text-ink-muted">{de ? "Wir nutzen sie zur Bestätigung deines Kontos. Andere Mitglieder sehen sie nicht." : "We use it to confirm your account. Other members can’t see it."}</p>
      {referred && <InvitationPrivacyNotice de={de} />}
      <label className="flex min-h-11 items-start gap-2 text-sm">
        <input className="mt-1 accent-petrol" name="accepted" type="checkbox" required />
        <span>{de ? "Ich akzeptiere die" : "I agree to the"}{" "}
          <Link className="v6-link" target="_blank" rel="noopener" href="/house-rules">{de ? "Hausregeln" : "House Rules"}</Link>.
        </span>
      </label>
      <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={de ? "/privacy#deutsch" : "/privacy"} target="_blank" rel="noopener">{de ? "Datenschutzerklärung" : "Privacy Notice"}</Link>
      {error && <RetroError>{error}</RetroError>}
      <div className="flex justify-end"><button className="btn btn-primary" disabled={sending}>{sending ? pending : de ? "Weiter zur Identitätsprüfung" : "Continue to identity check"}</button></div>
    </form>
  </section>;
}
