"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ContactUs } from "./contact-us";
import { PixelScene } from "./pixel-scene";
import { useKeepChecking } from "./use-keep-checking";
import { CONFIRMING_SCENE_DURATION, CONFIRMING_SCENE_HEIGHT, CONFIRMING_SCENE_MIN_WIDTH, drawConfirmingScene } from "@/lib/confirming-scene";
import type { MembershipLocale } from "@/lib/membership-contract";

const LONG_WAIT_MS = 60_000;

/** Back from Stripe before the payment is confirmed. The page turns into the thank-you as soon as it is. */
export function MembershipConfirming({ locale, email, startLate = false }: {
  locale: MembershipLocale;
  email?: string | null;
  startLate?: boolean;
}) {
  const de = locale === "de";
  const [late, setLate] = useState(startLate);
  useKeepChecking(true);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), LONG_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  return <section data-focused-screen data-onboarding-payment lang={locale} className="onboarding-panel onboarding-centred text-center">
    <PixelScene draw={drawConfirmingScene} until={CONFIRMING_SCENE_DURATION}
      height={CONFIRMING_SCENE_HEIGHT} minWidth={CONFIRMING_SCENE_MIN_WIDTH} className="-mx-5 mb-5 overflow-hidden sm:mx-0" />
    <div role="status" className="space-y-3">
      <h1 className="v6-h1 text-balance text-petrol">{late
        ? (de ? "Das dauert etwas länger." : "This is taking a little longer.")
        : (de ? "Fast geschafft!" : "Nearly there!")}</h1>
      <p className="mx-auto max-w-[42ch] text-balance leading-relaxed text-ink-muted">{late
        ? (de ? "Du musst nicht noch einmal zahlen. Sobald deine Mitgliedschaft aktiv ist, schreiben wir dir eine E-Mail. Du kannst diese Seite also ruhig verlassen."
          : "You don’t need to pay again. We’ll email you as soon as your membership is active, so feel free to leave this page.")
        : (de ? "Wir warten nur noch auf die Bestätigung deiner Zahlung. Das dauert meist ein paar Sekunden und diese Seite aktualisiert sich von selbst."
          : "We’re just waiting for your payment to be confirmed. It usually takes a few seconds and this page updates by itself.")}</p>
    </div>
    {late && <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
      <Link href={de ? "/explore?lang=de" : "/explore"} className="btn btn-primary">{de ? "SimbaCasa entdecken" : "Explore SimbaCasa"}</Link>
      <ContactUs topic="account" context="membership" email={email} label={de ? "Kontakt aufnehmen" : "Contact us"}
        className="v6-link action-text inline-flex min-h-11 items-center text-sm" />
    </div>}
  </section>;
}
