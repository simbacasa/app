"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { ContactUs } from "@/components/contact-us";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex items-center justify-center text-center underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1";
const rowClass = "flex flex-wrap items-center justify-center gap-x-[18px]";
const adminLinkClass = `${linkClass} min-h-7`;

export function LocalizedSiteFooter() {
  const requested = useSearchParams()?.get("lang");
  const locale = requested === "de" || requested === "en" ? requested : generalInterfaceLanguage();
  const de = locale === "de";
  const languageQuery = de ? "?lang=de" : "";
  const legal = `/legal${languageQuery}`;

  return <footer className="site-footer bg-[#F5EFE3]">
    <div className="site-footer-content mx-auto max-w-6xl px-3 py-0.5 text-center text-petrol">
      <nav aria-label={de ? "Rechtliche Informationen und Hilfe" : "Legal information and help"}
           className="flex flex-col items-center font-retro text-base leading-tight">
        <Link href={homeSharingGuideHref(locale)} className={`${linkClass} min-h-[26px] text-lg`}>{homeSharingGuideName[locale]}</Link>
        <div className={rowClass}>
          <Link href={`${legal}#impressum`} className={adminLinkClass}>{de ? "Impressum" : "Legal Notice"}</Link>
          <Link href={`${legal}#privacy`} className={adminLinkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
          <ContactUs label={de ? "Kontakt" : "Contact us"} className={adminLinkClass} />
        </div>
      </nav>
      <p className="pb-0.5 text-xs italic">Born in Berlin. At home in the world.</p>
    </div>
  </footer>;
}
