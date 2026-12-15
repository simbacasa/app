"use client";

import { WindowTitleBar } from "@/components/v6/window-title-bar";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/auth-client";
import { RetroError } from "@/components/v6/retro-error";
import { applicationNotice, ApplicationNotice } from "@/components/application-notice";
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
  const locale = useSearchParams().get("lang") === "de" ? "de" : "en";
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
    "action-text flex min-h-11 items-center border-l-2 border-transparent px-3 text-left " +
    "hover:bg-petrol-tint focus-visible:bg-petrol-tint aria-[current=page]:border-petrol aria-[current=page]:bg-petrol-tint";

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
          <details ref={menu} className="group relative">
              <summary aria-label="Open navigation menu"
                       className="btn btn-primary flex h-11 min-w-14 cursor-pointer list-none items-center justify-center gap-1 !px-2 [&::-webkit-details-marker]:hidden group-open:shadow-[inset_2px_2px_var(--color-petrol-deep)]">
                {menuHouse}
                <svg viewBox="0 0 8 5" width="8" height="5" aria-hidden="true" fill="currentColor">
                  <path d="M0 0h8v1H7v1H6v1H5v2H3V3H2V2H1V1H0z" />
                </svg>
              </summary>
            <div className="absolute right-0 top-full z-40 mt-1 w-[min(20rem,calc(100vw-2*var(--landing-nav-gutter,1.25rem)))] border border-petrol-deep bg-background text-ink shadow-[3px_3px_0_var(--color-line-strong)]">
              <WindowTitleBar label="Menu" icon={menuHouse} />
              <nav aria-label="Menu" className="grid border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong p-2 text-[0.9375rem]">
                {viewer.signedIn && (
                  <div className="mb-1 border-b border-line pb-1">
                    <Link href="/profile" aria-current={current("/profile")} onNavigate={closeMenu}
                          className={`${menuLink} gap-2`}>
                      <Image src="/icons/navigation/profile.png" alt="" width={16} height={16} unoptimized
                             className="shrink-0 [image-rendering:pixelated]" />
                      My profile
                    </Link>
                  </div>
                )}
                <Link href="/about" aria-current={current("/about")} onNavigate={closeMenu} className={`${menuLink} gap-2`}>
                  <CommunityMenuIcon kind={viewer.signedIn ? "info" : "plain-info"} />
                  About SimbaCasa
                </Link>
                <button type="button" aria-haspopup="dialog" className={`${menuLink} gap-2`}
                        onClick={() => {
                          closeMenu();
                          focusMenu();
                          setRulesOpen(true);
                        }}>
                  <CommunityMenuIcon kind="house-rules" />
                  House Rules
                </button>
                <Link href={locale === "de" ? "/membership?lang=de" : "/membership"} aria-current={current("/membership")}
                      onNavigate={closeMenu} className={menuLink}>
                  {locale === "de" ? "Mitgliedschaft" : "Membership"}
                </Link>
                {viewer.isMember && (
                  <button type="button" aria-haspopup="dialog" className={`${menuLink} gap-2 text-sm`}
                          onClick={() => {
                            closeMenu();
                            focusMenu();
                            setInviteOpen(true);
                          }}>
                    <CommunityMenuIcon kind="invite" />
                    Invite a friend
                  </button>
                )}
                {viewer.signedIn && (
                  <div className="mt-1 grid border-t border-line pt-1">
                    <button type="button" onClick={logOut} disabled={loggingOut}
                            className={`${menuLink} gap-2 text-sm disabled:opacity-60`}>
                      <CommunityMenuIcon kind="exit" />
                      {loggingOut ? "Logging out…" : "Log out"}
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

const menuIconPaths = {
  "plain-info": {
    outline: "M5 1h6v1h2v2h1v2h1v4h-1v2h-1v2h-2v1H5v-1H3v-2H2v-2H1V6h1V4h1V2h2z",
    cream: "M5 2h6v1h1v2h1v1h1v4h-1v1h-1v2h-1v1H5v-1H4v-2H3v-1H2V6h1V5h1V3h1z",
    detail: "M7 4h2v2H7zm0 3h2v4h1v1H6v-1h1z",
  },
  "house-rules": {
    outline: "M7 1h2v1h1v1h1v1h1v1h1v1h1v2h-1v6H3V8H2V6h1V5h1V4h1V3h1V2h1z",
    cream: "M7 3h2v1h1v1h1v1h1v7H4V6h1V5h1V4h1z",
    detail: "M5 7h1v1H5zm2 0h4v1H7zm-2 2h1v1H5zm2 0h4v1H7zm-2 2h1v1H5zm2 0h4v1H7z",
  },
  invite: {
    outline: "M1 3h14v10H1z",
    cream: "M2 4h12v8H2z",
    detail: "M2 4h2v1H2zm1 1h2v1H3zm1 1h2v1H4zm1 1h2v1H5zm1 1h4v1H6zm3-1h2v1H9zm1-1h2v1h-2zm1-1h2v1h-2zm1-1h2v1h-2zM2 11h2v1H2zm1-1h2v1H3zm9 1h2v1h-2zm-1-1h2v1h-2z",
    gold: "M4 4h8v1H4zm1 1h6v1H5zm1 1h4v1H6zm1 1h2v1H7z",
  },
  exit: {
    outline: "M1 2h8v4H8V3H4v10h4v-3h1v4H1z",
    cream: "M2 3h2v10H2z",
    detail: "M2 2h2v1h2v1h1v10H5v1H2zM8 7h5V5h1v1h1v1h1v2h-1v1h-1v1h-1V9H8z",
    panel: "M3 4h1v1h2v8H4v1H3z",
    gold: "M9 8h5V7h1v2h-1v1h-1V9H9z",
  },
};

function CommunityMenuIcon({ kind }: { kind: keyof typeof menuIconPaths | "info" }) {
  const icon = menuIconPaths[kind === "info" ? "plain-info" : kind];
  const gold = kind === "info" ? "M7 4h2v2H7z" : "gold" in icon ? icon.gold : undefined;

  return (
    <svg aria-hidden="true" focusable="false" width={16} height={16} viewBox="0 0 16 16"
         shapeRendering="crispEdges" className="shrink-0">
      <path className="fill-petrol-deep" d={icon.outline} />
      <path className="fill-background" d={icon.cream} />
      <path className="fill-petrol-deep" d={icon.detail} />
      {"panel" in icon && <path className="fill-background" d={icon.panel} />}
      {gold && <path className="fill-gold" d={gold} />}
    </svg>
  );
}
