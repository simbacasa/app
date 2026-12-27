"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { applicationWaitingCopy } from "@/lib/noticeglobe-application";
import { HostedIdentityFinished } from "../hosted-identity-finished";
import { useKeepChecking } from "../use-keep-checking";
import { ApplicationScene } from "./application-scene";

export const applicationSavedKey = "simbacasa:onboarding-submitted";

export function ApplicationTransmission({ previewPlay = false, de = false, emailHref, emailConfirmed = false, identityConfirmed = false, identitySubmitted = false, identityHref, children }: { previewPlay?: boolean; de?: boolean; emailHref?: string; emailConfirmed?: boolean; identityConfirmed?: boolean; identitySubmitted?: boolean; identityHref?: string; children?: ReactNode }) {
  const copy = applicationWaitingCopy[de ? "de" : "en"];
  const [fresh, setFresh] = useState(false);
  useKeepChecking(Boolean(emailHref) && !emailConfirmed);

  useEffect(() => {
    try {
      const savedAt = Number(sessionStorage.getItem(applicationSavedKey));
      sessionStorage.removeItem(applicationSavedKey);
      if (savedAt > 0 && Date.now() - savedAt < 15_000) setFresh(true);
    } catch { /* The confirmation is available as a still frame. */ }
  }, []);

  return (
    <section lang={de ? "de" : "en"} className="onboarding-panel onboarding-centred" aria-labelledby="application-transmission-heading">
      {identityConfirmed && <HostedIdentityFinished />}
      <ApplicationScene scene={fresh || previewPlay ? "submitted" : "waiting"} wide />
      <div className="mt-2 space-y-3 text-center">
        <h1 id="application-transmission-heading" className="v6-h2 text-petrol">{copy.heading}</h1>
        <div className="mx-auto max-w-[42ch] space-y-2 text-sm text-ink-muted">
          <p role="status">{copy.message}</p>
          <ul className="space-y-2">
            {identityConfirmed ? <CompletedStatus>{de ? "Identität bestätigt" : "Identity verified"}</CompletedStatus>
              : identitySubmitted && !identityHref && <li>{de ? "Die Fotos für deine Identitätsprüfung sind eingegangen." : "We’ve received the photos for your identity check."}</li>}
            {emailConfirmed ? <CompletedStatus>{de ? "E-Mail-Adresse bestätigt" : "Email address confirmed"}</CompletedStatus>
              : emailHref && <li>{de ? "Du kannst deine E-Mail-Adresse bestätigen, während wir deine Bewerbung prüfen." : "You can confirm your email while we review your application."}</li>}
          </ul>
        </div>
        <div className="flex flex-col items-center">
          {identityHref && !identityConfirmed && <Link href={identityHref} className="btn btn-primary">{de ? "Identitätsprüfung ansehen" : "View my identity check"}</Link>}
          {emailHref && !emailConfirmed && <Link href={emailHref} className="btn btn-primary">{de ? "E-Mail-Adresse bestätigen" : "Confirm your email"}</Link>}
          <Link href={de ? "/legal?lang=de#id-photos" : "/legal#id-photos"} className="v6-link inline-flex min-h-11 items-center text-sm">
            {de ? "So gehen wir mit deinen Ausweisfotos um" : "How we handle your ID photos"}
          </Link>
          {children}
        </div>
      </div>
    </section>
  );
}

function CompletedStatus({ children }: { children: ReactNode }) {
  return <li className="flex items-center justify-center gap-2 text-petrol">
    <span aria-hidden="true" className="font-retro text-lg leading-none">✓</span>{children}
  </li>;
}
