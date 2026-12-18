"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import Link from "next/link";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex min-h-11 items-center underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-7";
const rowClass = "flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-8";

export function LocalizedSiteFooter() {
  const locale = generalInterfaceLanguage();
  const de = locale === "de";
  const languageQuery = de ? "?lang=de" : "";
  const legal = `/legal${languageQuery}`;

  return <footer className="site-footer mt-4 bg-[#F5EFE3]">
    <div className="site-footer-content mx-auto grid max-w-6xl justify-items-center gap-1 px-4 py-4 text-center text-petrol">
      <nav aria-label={de ? "Rechtliche Informationen" : "Legal information"}
           className="grid justify-items-center font-retro text-base leading-tight">
        <div className={rowClass}>
          <Link href={legal} className={linkClass}>{de ? "Impressum & AGB" : "Legal Notice & Terms"}</Link>
          <Link href={`${legal}#privacy`} className={linkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
        </div>
        <div className={rowClass}>
          <Link href={`/membership/cancel${languageQuery}`} className={linkClass}>{de ? "Mitgliedschaft kündigen" : "Cancel membership"}</Link>
          <Link href={`/membership/withdraw${languageQuery}`} className={linkClass}>{de ? "Vertrag widerrufen" : "Withdraw from contract"}</Link>
        </div>
        <Link href={homeSharingGuideHref(locale)} className={linkClass}>{homeSharingGuideName[locale]}</Link>
      </nav>
      <p className="text-xs italic">Born in Berlin. At home in the world.</p>
    </div>
  </footer>;
}
