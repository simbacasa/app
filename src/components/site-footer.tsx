"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { ContactUs } from "@/components/contact-us";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex min-h-11 items-center justify-center px-1 text-center underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1";
const rowClass = "flex flex-wrap items-center justify-center gap-x-6";

export function LocalizedSiteFooter() {
  const requested = useSearchParams()?.get("lang");
  const locale = requested === "de" || requested === "en" ? requested : generalInterfaceLanguage();
  const de = locale === "de";
  const languageQuery = de ? "?lang=de" : "";
  const legal = `/legal${languageQuery}`;

  return <footer className="site-footer bg-[#F5EFE3]">
    <div className="site-footer-content mx-auto max-w-6xl px-3 pb-3 text-center text-petrol">
      <nav aria-label={de ? "Rechtliche Informationen und Hilfe" : "Legal information and help"}
           className="flex flex-col items-center font-retro text-base leading-tight">
        <div className={rowClass}>
          <Link href={`${legal}#impressum`} className={linkClass}>{de ? "Impressum" : "Legal Notice"}</Link>
          <Link href={`${legal}#privacy`} className={linkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
        </div>
        <div className={rowClass}>
          <Link href={homeSharingGuideHref(locale)} className={linkClass}>{homeSharingGuideName[locale]}</Link>
          <ContactUs className={linkClass} />
        </div>
      </nav>
      <p className="mt-1 text-xs italic">Born in Berlin. At home in the world.</p>
    </div>
  </footer>;
}
