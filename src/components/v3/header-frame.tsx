"use client";

import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { PageLink as Link } from "@/components/v6/page-navigation-loading";
import Image from "next/image";
import wordmark from "../../../public/brand/simbacasa-wordmark.webp";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { generalInterfaceLanguage } from "@/lib/interface-language";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/auth-client";
import { RetroError } from "@/components/v6/retro-error";
import { applicationNotice, ApplicationNotice } from "@/components/application-notice";
import { homeSharingGuideHref, homeSharingGuideName, homeSharingGuidePath } from "@/lib/home-sharing-guide";
import { HomeBanner } from "./home-banner";
import { hasUnsavedStep, LeavePageDialog } from "@/components/leave-page-dialog";
import { HouseRulesDialog } from "@/components/house-rules-dialog";
import { dropInvitation, useKeptInvitation } from "@/lib/kept-invitation";
import { InviteDialog } from "@/components/invite-link";

/** Shared masthead with a distinct homepage layout. */
export type HeaderViewer = {
  signedIn: boolean; isMember: boolean;
  notice: ReturnType<typeof applicationNotice>;
};

export function HeaderBar({ viewer }: { viewer: HeaderViewer }) {
  const path = usePathname() ?? "/";
  const home = path === "/";
  const onboarding = path === "/join" || path.startsWith("/join/") || path === "/verify" || path === "/sign-in" || path === "/account-email/confirm"
    || (!viewer.isMember && (path === "/account-email" || path.startsWith("/account-email/")))
    || path === "/brand-lab/onboarding-review" || path === "/hosted-identity-review";
  const membershipRoute = path === "/membership";
  // Opened from an alert, often in Telegram's own browser, where members aren't signed in. The link
  // works without it, so a "Sign in" button and a visitor's menu would only be confusing.
  const bare = !viewer.signedIn && path === "/search-alerts/stop";
  const search = useSearchParams();
  const lang = search?.get("lang");
  const locale = lang === "en" || lang === "de" ? lang : generalInterfaceLanguage();
  const inviteCode = useParams<{ code?: string }>()?.code;
  // An invited guest who looks around first finds the way back to their invitation.
  const kept = useKeptInvitation();
  const guestInvitation = viewer.signedIn ? null : kept;
  const signInHref = guestInvitation ? `/join/${encodeURIComponent(guestInvitation)}#door` : "/sign-in";
  const invitationOnHomepage = onboarding && inviteCode ? inviteCode : guestInvitation;
  // Applicants need browse=1 to stay on the homepage. An invitation stays with its guest.
  const bannerQuery = new URLSearchParams({
    ...(lang === "de" ? { lang } : {}),
    ...(viewer.signedIn && !viewer.isMember ? { browse: "1" } : {}),
    ...(invitationOnHomepage ? { invite: invitationOnHomepage } : {}),
  });
  const bannerHref = bannerQuery.size ? `/?${bannerQuery}` : "/";
  const router = useRouter();
  const query = search?.toString() ?? "";
  useEffect(() => {
    if (viewer.isMember) dropInvitation();
    const params = new URLSearchParams(query);
    if (!home || !guestInvitation || params.has("invite")) return;
    params.set("invite", guestInvitation);
    router.replace(`/?${params}${location.hash}`);
  }, [home, guestInvitation, query, router, viewer.isMember]);
  const menu = useRef<HTMLDetailsElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function logOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      const { error } = await signOut();
      if (error) throw new Error();
      window.location.assign("/");
    } catch {
      setLogoutError("Couldn’t sign out. Please try again.");
      setLoggingOut(false);
    }
  }
  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }

  function focusMenu() {
    menu.current?.querySelector("summary")?.focus({ preventScroll: true });
  }

  useEffect(() => {
    closeMenu();
    setLeaving(false);
  }, [path]);

  function askBeforeLeaving(event: { preventDefault: () => void }) {
    if (!hasUnsavedStep()) return;
    event.preventDefault();
    setLeaving(true);
  }

  useEffect(() => {
    function dismissOutside(event: PointerEvent | MouseEvent) {
      const details = menu.current;
      if (!details?.open || event.composedPath().includes(details)) return;

      // Consume the dismissing gesture before it reaches the page. Keep the
      // menu open until click so the same gesture cannot activate its target.
      event.preventDefault();
      event.stopPropagation();
      if (event.type === "click") closeMenu();
    }

    function dismissWithEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !menu.current?.open) return;
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      focusMenu();
    }

    window.addEventListener("pointerdown", dismissOutside, true);
    window.addEventListener("click", dismissOutside, true);
    window.addEventListener("keydown", dismissWithEscape, true);
    return () => {
      window.removeEventListener("pointerdown", dismissOutside, true);
      window.removeEventListener("click", dismissOutside, true);
      window.removeEventListener("keydown", dismissWithEscape, true);
    };
  }, []);

  const current = (href: string) =>
    (path === href || (href !== "/" && path.startsWith(href + "/")) ||
      (href === "/search" && path === "/requests")) ? "page" : undefined;

  const menuLink =
    "flex min-h-11 w-full items-center gap-2 px-2.5 text-left font-retro text-xl leading-none text-petrol-deep " +
    "underline-offset-4 hover:underline focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 " +
    "focus-visible:outline-gold aria-[current=page]:bg-petrol-deep aria-[current=page]:text-background";

  const menuHouse = (
    <Image src="/landing/welcome-house.png" alt="" width={24} height={24}
           unoptimized className="shrink-0 [image-rendering:pixelated]" />
  );

  return (
    <>
    {(home || onboarding) && <HomeBanner quiet={onboarding} href={home ? undefined : bannerHref} onNavigate={askBeforeLeaving} />}
    {membershipRoute && <div className="membership-onboarding-banner"><HomeBanner quiet href={bannerHref} /></div>}
    <header data-onboarding-header={onboarding || undefined} data-membership-header={membershipRoute || undefined} className={`relative z-30 text-ink ${home ? "landing-masthead" : ""}`}>
      <div className={`mx-auto flex items-center justify-between gap-3 ${home ? "landing-nav-row" : onboarding ? "onboarding-nav" : "relative h-[86px] max-w-6xl px-4 pt-[26px] sm:h-[102px] sm:pt-[18px] md:px-5 lg:px-6"}`}>
        {!home && !onboarding && (
          <Link href={guestInvitation ? bannerHref : "/"} aria-label="SimbaCasa"
                onNavigate={closeMenu} className="site-header-wordmark absolute left-1/2 top-[56px] sm:top-[60px] flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center">
            <Image src={wordmark} alt=""
                   sizes="(max-width: 22rem) 128px, (max-width: 39.99rem) 160px, 240px"
                   className="h-auto w-40 min-w-0 object-contain max-[22rem]:w-32 sm:w-60" />
          </Link>
        )}

        {!bare && <div className="ml-auto flex shrink-0 items-center gap-1">
          {!onboarding && !viewer.signedIn && path !== "/sign-in" && (
            <Link href={signInHref} onNavigate={closeMenu} aria-current={current("/sign-in")}
                  className={`site-header-sign-in btn btn-primary whitespace-nowrap !px-2 sm:!px-4 lg:ml-2 ${home ? "" : "max-[29rem]:absolute max-[29rem]:left-4"}`}>Sign in</Link>
          )}

          {/* Every screen size: a native <details> menu, works before JS. */}
          <details ref={menu} className="relative" onBlur={event => {
            // Tabbing past the menu closes it, so it doesn't cover what's focused next.
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
          }}>
              <summary aria-label={locale === "de" ? "Navigation öffnen" : "Open navigation menu"}
                       className="btn btn-primary flex h-11 min-w-14 cursor-pointer list-none items-center justify-center gap-1 !px-2 [&::-webkit-details-marker]:hidden">
                {menuHouse}
                <svg viewBox="0 0 8 5" width="8" height="5" aria-hidden="true" fill="currentColor">
                  <path d="M0 0h8v1H7v1H6v1H5v2H3V3H2V2H1V1H0z" />
                </svg>
              </summary>
            <div className="landing-nav-menu absolute right-0 top-full z-40 mt-1 w-[min(16.5rem,calc(100vw-2*var(--landing-nav-gutter,1.25rem)))] border border-petrol-deep bg-background">
              <WindowTitleBar label={locale === "de" ? "Menü" : "Menu"} icon={menuHouse}
                className="min-h-9 !bg-[var(--pastel-seafoam,#a8cdc0)] !text-petrol-deep" />
              <nav aria-label={locale === "de" ? "Menü" : "Menu"} className="grid max-h-[60dvh] overflow-y-auto">
                {onboarding && !viewer.signedIn && path !== "/sign-in" && (
                  <Link href={signInHref} onNavigate={closeMenu} className={menuLink}>Sign in</Link>
                )}
                {viewer.signedIn && (
                  <div className="border-b border-line">
                    <Link href={locale === "de" ? "/profile?lang=de" : "/profile"} aria-current={current("/profile")} onNavigate={closeMenu}
                          className={menuLink}>
                      <CommunityMenuIcon kind="profile" />
                      {locale === "de" ? "Mein Profil" : "My Profile"}
                    </Link>
                  </div>
                )}
                <Link href="/about" aria-current={current("/about")} onNavigate={closeMenu} className={menuLink}>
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
                <Link href={homeSharingGuideHref(locale)}
                      aria-current={current(homeSharingGuidePath)} onNavigate={closeMenu} className={menuLink}>
                  <CommunityMenuIcon kind="open-book" />
                  {homeSharingGuideName[locale]}
                </Link>
                {viewer.isMember && (
                  <div className="border-t border-line">
                    <button type="button" aria-haspopup="dialog" className={menuLink}
                            onClick={() => {
                              closeMenu();
                              focusMenu();
                              setInviteOpen(true);
                            }}>
                      <CommunityMenuIcon kind="invite" />
                      {locale === "de" ? "Freund:innen einladen" : "Invite a Friend"}
                    </button>
                  </div>
                )}
                {viewer.signedIn && (
                  <div className="grid border-t border-line">
                    <button type="button" onClick={logOut} disabled={loggingOut}
                            className={`${menuLink} disabled:opacity-60`}>
                      <CommunityMenuIcon kind="exit" />
                      {locale === "de" ? (loggingOut ? "Abmelden …" : "Abmelden") : (loggingOut ? "Signing out…" : "Sign Out")}
                    </button>
                    {logoutError && <RetroError className="mb-2">{logoutError}</RetroError>}
                  </div>
                )}
              </nav>
            </div>
          </details>
        </div>}
      </div>

      {!home && viewer.notice && (viewer.notice === "rejected" || (path !== "/join" && !path.startsWith("/join/") && path !== "/verify")) && (
        <div className="mx-auto max-w-6xl px-4 pb-3 md:px-5 lg:px-6">
          <ApplicationNotice notice={viewer.notice} locale={locale} />
        </div>
      )}
    </header>
    {leaving && <LeavePageDialog href={bannerHref} onStay={() => setLeaving(false)} />}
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

// The shared pixel grid and palette match the bottom-navigation artwork.
const menuIcons = {
  profile: {
    outline: "M5 1h6v1h1v5h-1v1h2v1h2v2h1v4H0v-4h1V9h2V8h2V7H4V2h1z",
    paper: "M6 2h4v1h1v3h-1v1H6V6H5V3h1zM4 9h8v1h2v2h1v2H1v-2h1v-2h2z",
    gold: "M2 12h1v-1h2v3H2zM11 11h2v1h1v2h-3z",
  },
  info: {
    outline: "M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2z",
    paper: "M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z",
    detail: "M7 4h2v2H7zm0 3h2v4h1v1H6v-1h1z",
    gold: "M5 12h1v1H5zm5 0h1v1h-1z",
  },
  "house-rules": {
    outline: "M5 1h6v2h3v12H2V3h3z",
    paper: "M3 4h10v10H3z",
    gold: "M6 2h4v3H6z",
    detail: "M4 7h1v1h1V7h1V6h1v2H7v1H5V8H4zm0 4h1v1h1v-1h1v-1h1v2H7v1H5v-1H4zm5-4h3v1H9zm0 4h3v1H9z",
  },
  "open-book": {
    outline: "M0 3h2V2h4v1h2v1h1V3h1V2h4v1h2v10h-5v1H9v1H7v-1H5v-1H0z",
    paper: "M1 4h1V3h4v1h1v9H6v-1H1zm9 0h1V3h3v1h1v8h-5v1H9V5h1z",
    gold: "M8 5h1v8H8z",
    detail: "M2 6h3v1H2zm0 3h4v1H2zm9-3h3v1h-3zm-1 3h4v1h-4z",
  },
  invite: {
    outline: "M4 2h5v1h1v5H9v1h2v1h1v1h4v3h-3v1H0v-4h1v-1h2V9h1V8H3V3h1zm8 1h3v3h1v3h-4V8h-2V6h2z",
    paper: "M4 4h1V3h3v1h1v3H8v1H5V7H4zM3 10h6v1h2v3H1v-2h1v-1h1z",
    gold: "M13 4h1v3h2v1h-2v2h-1V8h-2V7h2zM2 13h8v1H2z",
  },
  exit: {
    outline: "M1 1h10v4h1v1h1v1h1v1h1v3h-1v1h-1v1h-1v1h-1v1H1z",
    paper: "M2 2h8v3H8V4H4v9h5v1H2zM5 5h3v3h1v4H5z",
    gold: "M11 7h1v1h1v1h1v1h-1v1h-1v1h-1v-2H7V9h4z",
  },
} as const;

function CommunityMenuIcon({ kind }: { kind: keyof typeof menuIcons }) {
  const icon = menuIcons[kind];
  return (
    <svg aria-hidden="true" focusable="false" width={24} height={24} viewBox="0 0 16 16"
         shapeRendering="crispEdges" className="shrink-0">
      <path fill="#004b4b" d={icon.outline} />
      <path fill="#fff3d4" d={icon.paper} />
      <path fill="#dfb35c" d={icon.gold} />
      {"detail" in icon && <path fill="#004b4b" d={icon.detail} />}
    </svg>
  );
}
