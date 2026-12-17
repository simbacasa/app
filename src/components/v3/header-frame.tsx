"use client";

import { WindowTitleBar } from "@/components/v6/window-title-bar";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/auth-client";
import { RetroError } from "@/components/v6/retro-error";
import { applicationNotice, ApplicationNotice } from "@/components/application-notice";
import { homeSharingGuideHref, homeSharingGuideName, homeSharingGuidePath } from "@/lib/home-sharing-guide";
import { HomeBanner } from "./home-banner";
import { HouseRulesDialog } from "@/components/house-rules-dialog";
import { InviteDialog } from "@/components/invite-link";

/** Shared masthead with a distinct homepage layout. */
export type HeaderViewer = {
  signedIn: boolean; isMember: boolean;
  notice: ReturnType<typeof applicationNotice>;
};

export function HeaderBar({ viewer }: { viewer: HeaderViewer }) {
  const path = usePathname() ?? "/";
  const home = path === "/";
  const locale: "en" | "de" = generalInterfaceLanguage();
  const menu = useRef<HTMLDetailsElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  async function logOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      const { error } = await signOut();
      if (error) throw new Error();
      window.location.assign("/");
    } catch {
      setLogoutError("Couldn’t log out. Please try again.");
      setLoggingOut(false);
    }
  }
  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }

  function focusMenu() {
    menu.current?.querySelector("summary")?.focus({ preventScroll: true });
  }

  useEffect(closeMenu, [path]);

  const current = (href: string) =>
    (path === href || (href !== "/" && path.startsWith(href + "/")) ||
      (href === "/search" && path === "/requests")) ? "page" : undefined;

  const menuLink =
    "flex min-h-11 w-full items-center gap-2.5 px-3 text-left font-retro text-xl leading-none text-petrol-deep " +
    "underline-offset-4 hover:underline focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 " +
    "focus-visible:outline-gold aria-[current=page]:bg-petrol-deep aria-[current=page]:text-background";

  const menuHouse = (
    <Image src="/landing/welcome-house.png" alt="" width={24} height={24}
           unoptimized className="shrink-0 [image-rendering:pixelated]" />
  );

  return (
    <>
    {home && <HomeBanner />}
    <header className={`relative z-30 text-ink ${home ? "landing-masthead" : ""}`}>
      <div className={`mx-auto flex items-center justify-between gap-3 ${home ? "landing-nav-row" : "relative h-[86px] max-w-6xl px-4 pt-[26px] sm:h-[102px] sm:pt-[18px] md:px-5 lg:px-6"}`}>
        {!home && (
          <Link href="/" aria-label="SimbaCasa"
                onNavigate={closeMenu} className="absolute left-1/2 top-[56px] sm:top-[60px] flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center">
            <Image src="/brand/simbacasa-golden-brush.webp" alt="" width={2172} height={724}
                   sizes="(max-width: 22rem) 128px, (max-width: 39.99rem) 160px, 240px"
                   className="h-auto w-40 min-w-0 object-contain max-[22rem]:w-32 sm:w-60" />
          </Link>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {!viewer.signedIn && path !== "/sign-in" && (
            <Link href="/sign-in" onNavigate={closeMenu} aria-current={current("/sign-in")}
                  className={`btn btn-primary whitespace-nowrap !px-2 sm:!px-4 lg:ml-2 ${home ? "" : "max-[29rem]:absolute max-[29rem]:left-4"}`}>Sign in</Link>
          )}

          {/* Every screen size: a native <details> menu, works before JS. */}
          <details ref={menu} className="relative" onKeyDown={event => {
            if (event.key === "Escape" && menu.current?.open) {
              event.preventDefault();
              closeMenu();
              focusMenu();
            }
          }}>
              <summary aria-label={locale === "de" ? "Navigation öffnen" : "Open navigation menu"}
                       className="btn btn-primary flex h-11 min-w-14 cursor-pointer list-none items-center justify-center gap-1 !px-2 [&::-webkit-details-marker]:hidden">
                {menuHouse}
                <svg viewBox="0 0 8 5" width="8" height="5" aria-hidden="true" fill="currentColor">
                  <path d="M0 0h8v1H7v1H6v1H5v2H3V3H2V2H1V1H0z" />
                </svg>
              </summary>
            <div className="absolute right-0 top-full z-40 mt-1 w-[min(18rem,calc(100vw-2*var(--landing-nav-gutter,1.25rem)))] border border-petrol-deep bg-background">
              <WindowTitleBar label={locale === "de" ? "Menü" : "Menu"} icon={menuHouse}
                className="min-h-9 !bg-[var(--pastel-seafoam,#a8cdc0)] !text-petrol-deep" />
              <nav aria-label={locale === "de" ? "Menü" : "Menu"} className="grid max-h-[60dvh] overflow-y-auto">
                {viewer.signedIn && (
                  <div className="border-b border-line">
                    <Link href={locale === "de" ? "/profile?lang=de" : "/profile"} aria-current={current("/profile")} onNavigate={closeMenu}
                          className={menuLink}>
                      <CommunityMenuIcon kind="profile" />
                      {locale === "de" ? "Mein Profil" : "My profile"}
                    </Link>
                  </div>
                )}
                <Link href={locale === "de" ? "/about?lang=de" : "/about"} aria-current={current("/about")} onNavigate={closeMenu} className={menuLink}>
                  <CommunityMenuIcon kind="info" />
                  {locale === "de" ? "Über SimbaCasa" : "About SimbaCasa"}
                </Link>
                <button type="button" aria-haspopup="dialog" aria-current={current("/house-rules")} className={menuLink}
                        onClick={() => {
                          closeMenu();
                          focusMenu();
                          setRulesOpen(true);
                        }}>
                  <CommunityMenuIcon kind="house-rules" />
                  {locale === "de" ? "Hausregeln" : "House Rules"}
                </button>
                {viewer.isMember && (
                  <button type="button" aria-haspopup="dialog" className={menuLink}
                          onClick={() => {
                            closeMenu();
                            focusMenu();
                            setInviteOpen(true);
                          }}>
                    <CommunityMenuIcon kind="invite" />
                    {locale === "de" ? "Freund:innen einladen" : "Invite a friend"}
                  </button>
                )}
                <Link href={homeSharingGuideHref(locale)}
                      aria-current={current(homeSharingGuidePath)} onNavigate={closeMenu} className={`${menuLink} group`}>
                  <CommunityMenuIcon kind="open-book" />
                  {homeSharingGuideName[locale]}
                </Link>
                {viewer.signedIn && (
                  <div className="grid border-t border-line">
                    <button type="button" onClick={logOut} disabled={loggingOut}
                            className={`${menuLink} disabled:opacity-60`}>
                      <CommunityMenuIcon kind="exit" />
                      {locale === "de" ? (loggingOut ? "Abmelden …" : "Abmelden") : (loggingOut ? "Logging out…" : "Log out")}
                    </button>
                    {logoutError && <RetroError className="mb-2">{logoutError}</RetroError>}
                  </div>
                )}
              </nav>
            </div>
          </details>
        </div>
      </div>

      {!home && viewer.notice && (viewer.notice === "rejected" || (path !== "/join" && !path.startsWith("/join/") && path !== "/verify")) && (
        <div className="mx-auto max-w-6xl px-4 pb-3 md:px-5 lg:px-6">
          <ApplicationNotice notice={viewer.notice} locale={locale} />
        </div>
      )}
    </header>
    {rulesOpen && <HouseRulesDialog onClose={() => {
      setRulesOpen(false);
      requestAnimationFrame(focusMenu);
    }} />}
    {inviteOpen && <InviteDialog onClose={() => {
      setInviteOpen(false);
      requestAnimationFrame(focusMenu);
    }} />}
    </>
  );
}

// Each symbol uses the same 16-pixel grid. Negative space inherits the row background.
const menuIconPaths = {
  info: "M5 1h6v1h2v2h1v2h1v4h-1v2h-1v2h-2v1H5v-1H3v-2H2v-2H1V6h1V4h1V2h2zM5 2v1H4v2H3v1H2v4h1v1h1v2h1v1h6v-1h1v-2h1v-1h1V6h-1V5h-1V3h-1V2zM7 4h2v2H7zm0 3h2v4h1v1H6v-1h1z",
  "house-rules": "M3 1h7v1h1v1h1v1h1v11H3zM4 2v12h8V5H9V2zM10 3v1h1V3zM6 7h4v1H6zm0 2h4v1H6zm0 2h4v1H6z",
  "open-book": "M1 3h5v1h1v1h2V4h1V3h5v9h-5v1H9v1H7v-1H6v-1H1z",
  profile: "M6 2h4v1h1v4h-1v1H6V7H5V3h1zm0 2v2h1v1h2V6h1V4H9V3H7v1zm-1 5h6v1h2v1h1v3H2v-3h1v-1h2zm0 2H4v1H3v1h10v-1h-1v-1h-1v-1H5z",
  invite: "M1 3h14v10H1zm1 2v7h12V5l-4 4H6zm1-1 4 4h2l4-4z",
  exit: "M2 2h8v3H9V3H3v10h6v-2h1v3H2zm10 3h1v1h1v1h1v2h-1v1h-1v1h-1V9H6V7h6z",
} as const;

function CommunityMenuIcon({ kind }: { kind: keyof typeof menuIconPaths }) {
  return (
    <svg aria-hidden="true" focusable="false" width={16} height={16} viewBox="0 0 16 16"
         shapeRendering="crispEdges" className="shrink-0 fill-current">
      <path fillRule="evenodd" d={menuIconPaths[kind]} />
      {kind === "open-book" && <>
        <path className="fill-paper group-aria-[current=page]:fill-petrol" d="M2 4h4v1h1v7H6v-1H2zm8 0h4v7h-4v1H9V5h1z" />
        <path d="M3 6h2v1H3zm0 2h3v1H3zm8-2h2v1h-2zm-1 2h3v1h-3z" />
        <path fill="#d8ae59" d="M8 6h1v5H8z" />
      </>}
    </svg>
  );
}
