import Link from "next/link";
import type { ReactNode } from "react";
import { LegalLanguageSelector } from "./legal-language-selector";
import { WindowTitleBar } from "./v6/window-title-bar";

export function CommunityActivationWindow({ de, active = false, children }: { de: boolean; active?: boolean; children: ReactNode }) {
  const scene = active ? "/brand/activation/berghain-welcome" : "/brand/activation/berlin-key";
  const title = active ? (de ? "Profil aktiv" : "Profile active") : (de ? "Deine Bewerbung" : "Your application");
  const heading = active ? (de ? "Willkommen bei SimbaCasa!" : "Make yourself at home.")
    : (de ? "Du bist dabei!" : "You're in!");
  return (
    <section data-focused-screen className="onboarding-panel special-window"
             aria-labelledby="community-activation-heading">
      <WindowTitleBar label={title}
        action={<LegalLanguageSelector locale={de ? "de" : "en"} titleBar />} />
      <picture className="mx-auto mt-2 block max-w-lg">
        <source media="(prefers-reduced-motion: no-preference)" srcSet={`${scene}.png`} />
        {/* Raw native pixels preserve the approved animation and its final frame. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${scene}-poster.png`} alt="" width={270} height={90}
             className="block h-auto w-full [image-rendering:pixelated]" />
      </picture>
      <div className="mt-2 space-y-3" lang={de ? "de" : "en"}>
        <h1 id="community-activation-heading" className="v6-h1">{heading}</h1>
        {children}
      </div>
    </section>
  );
}

export function CommunityActivationActions({ de, next }: { de: boolean; next?: string | null }) {
  const profile = new URLSearchParams({ edit: "1", ...(de ? { lang: "de" } : {}), ...(next ? { next } : {}) });

  return <div className="flex flex-col justify-center gap-2 sm:flex-row">
    <Link href={`/profile?${profile}`} className="btn btn-primary">
      {de ? "Profil gestalten" : "Personalise your profile"}
    </Link>
    <Link href={de ? "/explore?lang=de" : "/explore"} className="btn btn-secondary">
      {de ? "SimbaCasa entdecken" : "Explore SimbaCasa"}
    </Link>
  </div>;
}
