"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { ContactUs } from "@/components/contact-us";
import { FooterMembershipActions } from "@/components/footer-membership-actions";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex min-h-9 items-center text-left underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1";

export function LocalizedSiteFooter() {
  const requested = useSearchParams()?.get("lang");
  const locale = requested === "de" || requested === "en" ? requested : generalInterfaceLanguage();
  const de = locale === "de";
  const languageQuery = de ? "?lang=de" : "";
  const legal = `/legal${languageQuery}`;

  return <footer className="site-footer bg-[#F5EFE3]">
    {/* Phones: two columns with the stamp below. From md up: three columns with the stamp beside them. */}
    <div className="site-footer-content mx-auto flex max-w-6xl flex-col items-center gap-3 px-3 py-4 text-petrol md:flex-row md:justify-center md:gap-x-10 lg:gap-x-14">
      <div className="w-full max-w-[21rem] md:flex md:w-auto md:max-w-none md:gap-x-8">
        <nav aria-label={de ? "Rechtliche Informationen und Hilfe" : "Legal information and help"}
             className="grid grid-cols-2 gap-x-3 font-retro text-base leading-tight md:grid-cols-[auto_auto] md:gap-x-8">
          <Link href={homeSharingGuideHref(locale)} className={linkClass}>{homeSharingGuideName[locale]}</Link>
          <Link href={`${legal}#impressum`} className={linkClass}>{de ? "Impressum" : "Legal Notice"}</Link>
          <Link href={`${legal}#privacy`} className={linkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
          <ContactUs label={de ? "Kontakt" : "Contact us"} className={linkClass} />
        </nav>
        <FooterMembershipActions de={de} />
      </div>
      <div className="grid w-full max-w-[21rem] grid-cols-2 items-center gap-x-3 md:flex md:w-auto">
        <Image src="/about/berlin-postcard.webp" width={60} height={60} alt=""
          className="size-[60px] rotate-6" />
        <p className="whitespace-nowrap text-sm italic">Born in Berlin.<br />At home in the world.</p>
      </div>
    </div>
  </footer>;
}
