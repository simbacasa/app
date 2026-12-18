"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { ContactUs } from "@/components/contact-us";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex min-h-11 items-center justify-center px-1 text-center underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 md:min-h-8";
const rowClass = "flex items-center justify-center gap-x-1 sm:gap-x-2";

function FooterDot({ desktopOnly = false }: { desktopOnly?: boolean }) {
  return <span aria-hidden="true" className={`select-none text-petrol/45 ${desktopOnly ? "hidden md:inline" : ""}`}>·</span>;
}

export function LocalizedSiteFooter() {
  const requested = useSearchParams()?.get("lang");
  const locale = requested === "de" || requested === "en" ? requested : generalInterfaceLanguage();
  const de = locale === "de";
  const languageQuery = de ? "?lang=de" : "";
  const legal = `/legal${languageQuery}`;

  return <footer className="site-footer bg-[#F5EFE3]">
    <div className="site-footer-content mx-auto grid max-w-6xl justify-items-center px-2 pt-1 pb-2 sm:px-4 text-center text-petrol">
      <nav aria-label={de ? "Rechtliche Informationen" : "Legal information"}
           className="flex flex-col items-center font-retro text-base leading-tight md:flex-row md:gap-x-2">
        <div className={rowClass}>
          <Link href={legal} className={linkClass}>{de ? "Impressum & AGB" : "Legal Notice & Terms"}</Link>
          <FooterDot />
          <Link href={`${legal}#privacy`} className={linkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
        </div>
        <FooterDot desktopOnly />
        <div className={rowClass}>
          <Link href={`/membership/cancel${languageQuery}`} className={linkClass}>{de ? "Mitgliedschaft kündigen" : "Cancel membership"}</Link>
          <FooterDot />
          <Link href={`/membership/withdraw${languageQuery}`} className={linkClass}>{de ? "Vertrag widerrufen" : "Withdraw from contract"}</Link>
        </div>
        <FooterDot desktopOnly />
        <div className={rowClass}>
          <Link href={homeSharingGuideHref(locale)} className={linkClass}>{homeSharingGuideName[locale]}</Link>
          <FooterDot />
          <ContactUs className={linkClass} />
        </div>
      </nav>
      <p className="text-xs italic">Born in Berlin. At home in the world.</p>
    </div>
  </footer>;
}
