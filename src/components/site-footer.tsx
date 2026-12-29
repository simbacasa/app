"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { ContactUs } from "@/components/contact-us";
import { FooterMembershipActions } from "@/components/footer-membership-actions";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex items-center underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1";
const mainLinkClass = `${linkClass} min-h-8`;
const legalLinkClass = `${linkClass} min-h-7`;

export function LocalizedSiteFooter() {
  const requested = useSearchParams()?.get("lang");
  const locale = requested === "de" || requested === "en" ? requested : generalInterfaceLanguage();
  const de = locale === "de";
  const languageQuery = de ? "?lang=de" : "";
  const legal = `/legal${languageQuery}`;

  return <footer className="site-footer bg-[#F5EFE3]">
    <div className="site-footer-content mx-auto flex max-w-6xl flex-col items-center px-3 py-3 text-center text-petrol">
      <nav aria-label={de ? "Hilfe" : "Help"} className="flex flex-wrap justify-center gap-x-6 font-retro text-lg leading-tight">
        <Link href={homeSharingGuideHref(locale)} className={mainLinkClass}>{homeSharingGuideName[locale]}</Link>
        <ContactUs label={de ? "Kontakt" : "Contact us"} className={mainLinkClass} />
      </nav>
      {/* One quiet style for all legal links. The cancel and withdraw links must stay easy to find. */}
      <div className="flex flex-wrap justify-center gap-x-4 text-xs text-ink-muted">
        <nav aria-label={de ? "Rechtliche Informationen" : "Legal information"} className="flex flex-wrap justify-center gap-x-4">
          <Link href={`${legal}#impressum`} className={legalLinkClass}>{de ? "Impressum" : "Legal Notice"}</Link>
          <Link href={`${legal}#privacy`} className={legalLinkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
        </nav>
        <FooterMembershipActions de={de} />
      </div>
      <div className="mt-2 flex items-center justify-center gap-3">
        <Image src="/about/berlin-postcard.webp" width={48} height={48} alt="" className="size-12 rotate-6" />
        <p className="text-xs italic">Born in Berlin. At home in the world.</p>
      </div>
    </div>
  </footer>;
}
