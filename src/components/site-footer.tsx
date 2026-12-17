"use client";

import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import Link from "next/link";
import { generalInterfaceLanguage } from "@/lib/interface-language";

const linkClass = "inline-flex min-h-9 items-center underline-offset-2 hover:underline focus-visible:underline sm:min-h-6";

export function LocalizedSiteFooter() {
  const locale = generalInterfaceLanguage();
  const de = locale === "de";
  const legal = de ? "/legal?lang=de" : "/legal";

  return <footer className="site-footer mt-4 bg-[#F5EFE3]">
    <div className="site-footer-content mx-auto grid max-w-6xl justify-items-center gap-1.5 px-4 py-4 text-center text-petrol">
      <nav aria-label={de ? "Rechtliche Informationen" : "Legal information"}
           className="flex items-center justify-center gap-x-2 font-retro text-base leading-tight">
        <Link href={`${legal}#impressum`} className={linkClass}>{de ? "Impressum" : "Legal Notice"}</Link>
        <span aria-hidden="true">·</span>
        <Link href={`${legal}#privacy`} className={linkClass}>{de ? "Datenschutz" : "Privacy"}</Link>
      </nav>
      <Link href={homeSharingGuideHref(locale)} className={`v6-link font-retro text-base ${linkClass}`}>
        {homeSharingGuideName[locale]}
      </Link>
      <p className="text-xs italic">Born in Berlin. At home in the world.</p>
    </div>
  </footer>;
}
