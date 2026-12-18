"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { ContactUs } from "@/components/contact-us";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex min-h-11 items-center justify-center px-1 text-center underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 lg:min-h-12";
const rowClass = "flex items-center justify-center gap-x-1 sm:gap-x-2";

function FooterDot({ desktopOnly = false }: { desktopOnly?: boolean }) {
  return <span aria-hidden="true" className={`select-none text-petrol/45 ${desktopOnly ? "hidden lg:inline" : ""}`}>·</span>;
}

export function LocalizedSiteFooter() {
  const requested = useSearchParams()?.get("lang");
  const locale = requested === "de" || requested === "en" ? requested : generalInterfaceLanguage();
  const de = locale === "de";
  const languageQuery = de ? "?lang=de" : "";
  const legal = `/legal${languageQuery}`;

  return <footer className="site-footer bg-[#F5EFE3]">
    <div className="site-footer-content mx-auto flex max-w-6xl flex-col items-center px-2 pb-2 text-center text-petrol sm:px-4 lg:min-h-12 lg:flex-row lg:justify-between lg:gap-x-5 lg:pb-0">
      <nav aria-label={de ? "Rechtliche Informationen und Hilfe" : "Legal information and help"}
           className="flex flex-wrap items-center justify-center font-retro text-base leading-tight lg:justify-end lg:gap-x-2">
        <div className="flex w-full flex-wrap items-center justify-center sm:gap-x-2 lg:w-auto">
          <div className={rowClass}>
            <Link href={legal} className={linkClass}>{de ? "Impressum & AGB" : "Legal Notice & Terms"}</Link>
            <FooterDot />
            <Link href={`${legal}#privacy`} className={linkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
          </div>
          <FooterDot desktopOnly />
          <div className={`${rowClass} w-full sm:w-auto`}>
            <Link href={homeSharingGuideHref(locale)} className={linkClass}>{homeSharingGuideName[locale]}</Link>
            <FooterDot />
            <ContactUs className={linkClass} />
          </div>
        </div>
        <div className={`${rowClass} w-full lg:w-auto`}>
          <FooterDot desktopOnly />
          <Link href={`/membership/cancel${languageQuery}`} className={linkClass}>{de ? "Verträge hier kündigen" : "Cancel membership"}</Link>
          <FooterDot />
          <Link href={`/membership/withdraw${languageQuery}`} className={`${linkClass} font-semibold`}>{de ? "Vertrag widerrufen" : "Withdraw from contract"}</Link>
        </div>
      </nav>
      <p className="shrink-0 text-xs italic lg:order-first">Born in Berlin. At home in the world.</p>
    </div>
  </footer>;
}
