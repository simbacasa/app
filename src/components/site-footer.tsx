"use client";

import Image from "next/image";
import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";
import { CookieSettings } from "./analytics-consent";
import { MembershipDeclarationLink } from "./membership-declaration-link";

const legalLinks = [
  ["/privacy", "Privacy", "Datenschutz"], ["/terms", "Terms", "AGB"], ["/impressum", "Legal Notice", "Impressum"],
] as const;
const groupClass = "flex items-center justify-center gap-x-2";
const dot = <span aria-hidden="true">·</span>;
const linkClass = "inline-flex min-h-9 items-center whitespace-nowrap underline-offset-2 hover:underline focus-visible:underline sm:min-h-6";

export function LocalizedSiteFooter({ membershipActions }: { membershipActions: boolean }) {
  const locale = generalInterfaceLanguage();
  const de = locale === "de";
  const pathname = usePathname();
  const focused = /^\/(?:join|sign-in|verify|account-email|membership\/(?:cancel|withdraw))(?:\/|$)/.test(pathname ?? "");
  const variant = focused ? "legal-only" : "standard";
  return <footer className="site-footer mt-4 bg-[#F5EFE3]" data-variant={variant}>
    <div className="site-footer-content mx-auto grid max-w-6xl justify-items-center gap-1.5 px-4 py-4 text-center">
      {variant !== "legal-only" && <Link href="/" aria-label={de ? "SimbaCasa Startseite" : "SimbaCasa home"} className="site-footer-full inline-flex items-center">
        <Image src="/brand/simbacasa-golden-brush.webp" alt="" width={2172} height={724}
               sizes="(max-width: 39.99rem) 96px, 108px" className="h-auto w-24 sm:w-27" />
      </Link>}
      <nav aria-label={de ? "Rechtliche Informationen" : "Legal information"}
           className="flex flex-col items-center justify-center gap-x-2 font-retro text-base leading-tight text-petrol sm:flex-row">
        <div className={`${groupClass} max-[279px]:flex-col max-[279px]:[&>span[aria-hidden]]:hidden`}>
          {legalLinks.map(([href, en, german]) => (
            <Link key={href} href={de ? `${href}?lang=de#deutsch` : href} className={linkClass}>
              {de ? german : en}
            </Link>
          )).flatMap((link, index) => index > 0 ? [<span key={`dot-${index}`} aria-hidden="true">·</span>, link] : [link])}
        </div>
        {membershipActions && <>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <div className={`${groupClass} max-[359px]:flex-col max-[359px]:[&>span[aria-hidden]]:hidden`}>
            <MembershipDeclarationLink de={de} className={linkClass}>
              {de ? "Verträge hier kündigen" : "Cancel membership"}
            </MembershipDeclarationLink>
            {dot}
            <MembershipDeclarationLink withdraw de={de} className={linkClass}>
              {de ? "Vertrag widerrufen" : "Withdraw from contract"}
            </MembershipDeclarationLink>
          </div>
        </>}
      </nav>
      {variant === "standard" && <Link href={homeSharingGuideHref(locale)}
        className={`v6-link font-retro text-base ${linkClass}`}>
        {homeSharingGuideName[locale]}
      </Link>}
      <CookieSettings de={de} className={`v6-link font-retro text-base ${linkClass}`} />
      {variant === "standard" && <p className="site-footer-full text-xs italic text-petrol">Born in Berlin. At home in the world.</p>}
    </div>
  </footer>;
}
