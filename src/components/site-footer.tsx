"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { ContactUs } from "@/components/contact-us";
import { FooterMembershipActions } from "@/components/footer-membership-actions";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex items-center text-left md:justify-center md:text-center underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1";
// On phones every link sits in one two-column block. From md up they are centred rows.
const rowClass = "contents md:flex md:flex-wrap md:items-center md:justify-center md:gap-x-[18px]";
const adminLinkClass = `${linkClass} min-h-9 md:min-h-7`;

export function LocalizedSiteFooter() {
  const requested = useSearchParams()?.get("lang");
  const locale = requested === "de" || requested === "en" ? requested : generalInterfaceLanguage();
  const de = locale === "de";
  const languageQuery = de ? "?lang=de" : "";
  const legal = `/legal${languageQuery}`;

  return <footer className="site-footer bg-[#F5EFE3]">
    <div className="site-footer-content mx-auto grid max-w-6xl items-center justify-items-center gap-3 px-3 py-4 text-center text-petrol md:gap-y-1 md:pt-0.5 md:pb-2 md:grid-cols-[1fr_auto_1fr] md:gap-x-4">
      <div className="w-full max-w-[21rem] md:col-start-2 md:w-auto md:max-w-none">
        <nav aria-label={de ? "Rechtliche Informationen und Hilfe" : "Legal information and help"}
             className="grid grid-cols-2 gap-x-3 font-retro text-base leading-tight md:flex md:flex-col md:items-center">
          <Link href={homeSharingGuideHref(locale)} className={`${linkClass} min-h-9 md:min-h-[26px] md:text-lg`}>{homeSharingGuideName[locale]}</Link>
          <div className={rowClass}>
            <Link href={`${legal}#impressum`} className={adminLinkClass}>{de ? "Impressum" : "Legal Notice"}</Link>
            <Link href={`${legal}#privacy`} className={adminLinkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
            <ContactUs label={de ? "Kontakt" : "Contact us"} className={adminLinkClass} />
          </div>
        </nav>
        <FooterMembershipActions de={de} />
        <p className="hidden pb-0.5 text-xs italic md:block">Born in Berlin. At home in the world.</p>
      </div>
      <div className="grid w-full max-w-[21rem] grid-cols-2 items-center gap-x-3 md:contents">
        <Image src="/about/berlin-postcard.webp" width={60} height={60} alt=""
          className="size-[60px] rotate-6 md:col-start-3 md:justify-self-start" />
        <p className="whitespace-nowrap text-left text-sm italic md:hidden">Born in Berlin.<br />At home in the world.</p>
      </div>
    </div>
  </footer>;
}
