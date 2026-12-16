"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WindowTitleBar } from "./window-title-bar";
import { TelevisionPattern } from "./television-pattern";
import { Mascot } from "@/components/brand/mascot";

export const applicationSavedKey = "simbacasa:onboarding-submitted";

export function ApplicationTransmission({ previewPlay = false, de = false, emailHref, emailConfirmed = false, identityConfirmed = false }: { previewPlay?: boolean; de?: boolean; emailHref?: string; emailConfirmed?: boolean; identityConfirmed?: boolean }) {
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    try {
      const savedAt = Number(sessionStorage.getItem(applicationSavedKey));
      sessionStorage.removeItem(applicationSavedKey);
      if (savedAt > 0 && Date.now() - savedAt < 15_000) setFresh(true);
    } catch { /* The confirmation is available as a still frame. */ }
  }, []);

  return (
    <section lang={de ? "de" : "en"} className="special-window v6-moment shadow-[3px_3px_0_var(--color-line-strong)]" aria-labelledby="application-transmission-heading">
      <WindowTitleBar label="SimbaCasa" />
      <TelevisionPattern message={de ? "SENDUNG" : "TRANSMISSION"} code={de ? "EMPFANGEN" : "RECEIVED"} received play={fresh || previewPlay} />
      <div className="space-y-3 px-4 py-4 text-center sm:px-6">
        <h1 id="application-transmission-heading" className="v6-h2 text-petrol">{de ? "Schön, dich kennenzulernen!" : "Lovely to meet you!"}</h1>
        <div className="mx-auto max-w-[42ch] space-y-2 text-sm text-ink-muted">
          <p role="status">{de ? "Deine Bewerbung ist bei uns angekommen. Sobald wir sie geprüft haben, melden wir uns bei dir auf Telegram."
            : "Your application has reached us. We'll send you an update on Telegram once we've reviewed it."}</p>
          <div className="application-lion-runway mx-auto" aria-hidden="true">
            <div className="application-lion-runner"><Mascot pose="trot" rays="soft" /></div>
          </div>
          <p>{identityConfirmed ? (de ? "Deine Identität ist bestätigt." : "Your identity is verified.")
            : (de ? "Die Fotos für deine Identitätsprüfung sind eingegangen." : "We’ve received the photos for your identity check.")}</p>
          {(emailHref || emailConfirmed) && <p>{emailHref ? (de ? "Du kannst deine E-Mail-Adresse bestätigen, während wir deine Bewerbung prüfen." : "You can confirm your email while we review your application.")
            : (de ? "Deine E-Mail-Adresse ist bestätigt." : "Your email address is confirmed.")}</p>}
        </div>
        <div className="flex flex-col items-center">
          {emailHref && <Link href={emailHref} className="btn btn-primary">{de ? "E-Mail-Adresse bestätigen" : "Confirm your email"}</Link>}
          <Link href={de ? "/?lang=de" : "/"} className={emailHref ? "v6-link min-h-11 inline-flex items-center" : "btn btn-primary"}>{de ? "Zur Startseite" : "Back to homepage"}</Link>
          <Link href={de ? "/privacy#de-ausweisfotos" : "/privacy#id-photos"} className="v6-link inline-flex min-h-11 items-center text-sm">
            {de ? "So gehen wir mit deinen Ausweisfotos um" : "How we handle your ID photos"}
          </Link>
        </div>
      </div>
    </section>
  );
}
