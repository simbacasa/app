import type { ReactNode } from "react";
import { LegalLanguageSelector } from "./legal-language-selector";
import { WindowTitleBar } from "./v6/window-title-bar";

export function CommunityActivationWindow({ de, children }: { de: boolean; children: ReactNode }) {
  return (
    <section data-focused-screen className="special-window mx-auto my-8 max-w-lg border border-petrol bg-paper"
             aria-labelledby="community-activation-heading">
      <WindowTitleBar label={de ? "Profil aktivieren" : "Activate your profile"}
        action={<LegalLanguageSelector locale={de ? "de" : "en"} className="!text-current" />} />
      <picture className="mx-2 mt-2 block sm:mx-2.5 sm:mt-2.5">
        <source media="(prefers-reduced-motion: no-preference)" srcSet="/brand/activation/berlin-key.png" />
        {/* Raw native pixels preserve the approved animation and its final frame. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/activation/berlin-key-poster.png" alt="" width={270} height={90}
             className="block h-auto w-full [image-rendering:pixelated]" />
      </picture>
      <div className="space-y-4 p-5 sm:p-8" lang={de ? "de" : "en"}>
        <h1 id="community-activation-heading" className="v6-h1">{de ? "Willkommen in unserer Runde!" : "Welcome to the pride!"}</h1>
        {children}
      </div>
    </section>
  );
}
