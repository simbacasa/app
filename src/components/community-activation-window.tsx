import Link from "next/link";
import type { ReactNode } from "react";
import { LegalLanguageSelector } from "./legal-language-selector";

export function CommunityActivationWindow({ de, active = false, centred = active, children }: { de: boolean; active?: boolean; centred?: boolean; children: ReactNode }) {
  const scene = active ? "/brand/activation/door-welcome" : "/brand/activation/berlin-key";
  const heading = active ? (de ? "Willkommen bei SimbaCasa!" : "Make yourself at home.")
    : (de ? "Du bist dabei!" : "You're in!");
  return (
    <section data-focused-screen className={centred ? "onboarding-panel onboarding-centred" : "onboarding-panel"}
             aria-labelledby="community-activation-heading">
      {!active && <div className="flex justify-end"><LegalLanguageSelector locale={de ? "de" : "en"} /></div>}
      <picture className="mx-auto mt-2 block max-w-[336px]">
        <source media="(prefers-reduced-motion: no-preference)" srcSet={`${scene}.png`} />
        {/* Raw native pixels preserve the approved animation and its final frame. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${scene}-poster.png`} alt="" width={270} height={90}
             className="block h-auto w-full [image-rendering:pixelated]" />
      </picture>
      <div className={active ? "mt-7 space-y-7 sm:mt-8 sm:space-y-8" : "mt-2 space-y-3"} lang={de ? "de" : "en"}>
        <h1 id="community-activation-heading" className="v6-h1 text-balance text-center">{heading}</h1>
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
    <Link href={next ?? (de ? "/explore?lang=de" : "/explore")} className="btn btn-secondary">
      {next && !/^\/explore(?:[?#]|$)/.test(next)
        ? (de ? "Dort weitermachen, wo du aufgehört hast" : "Pick up where you left off")
        : (de ? "SimbaCasa entdecken" : "Explore SimbaCasa")}
    </Link>
  </div>;
}
