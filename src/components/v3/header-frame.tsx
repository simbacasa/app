"use client";

import { WindowTitleBar } from "@/components/v6/window-title-bar";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/auth-client";
import { RetroError } from "@/components/v6/retro-error";
import { LionSeal } from "@/components/v6/lion-seal";

/**
 * V6 header: a light editorial masthead on every page. The circular lion and
 * the wordmark, and a menu on phones. Signed-in people get the pixel-icon
 * bar at the bottom on every screen size (bottom-nav.tsx). Signed-in
 * phones use the bottom bar for main destinations and the menu for secondary links.
 */
export type HeaderViewer = {
  signedIn: boolean; isMember: boolean;
  notice: "rejected" | "application-review" | "profile-suggestion" | null;
  profileSuggestion: "both" | "photo" | "answer" | null;
};

/** Cookie that hides the optional profile nudge (30 days). */
export const NUDGE_DISMISSED_COOKIE = "sc_profile_nudge_dismissed";

export function HeaderBar({ viewer }: { viewer: HeaderViewer }) {
  const path = usePathname() ?? "/";
  const [nudgeHidden, setNudgeHidden] = useState(false);
  function dismissNudge() {
    document.cookie = `${NUDGE_DISMISSED_COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
    setNudgeHidden(true);
  }
  const menu = useRef<HTMLDetailsElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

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

  useEffect(closeMenu, [path]);

  const current = (href: string) =>
    (path === href || (href !== "/" && path.startsWith(href + "/")) ||
      (href === "/search" && path === "/requests")) ? "page" : undefined;

  const communityLinks: [string, string][] = [
    ["/about", "About SimbaCasa"],
    ["/#principles", viewer.signedIn ? "Principles" : "House Rules"],
  ];

  const menuLink =
    "flex min-h-11 items-center border-l-2 border-transparent px-3 text-left font-medium " +
    "hover:bg-petrol-tint focus-visible:bg-petrol-tint aria-[current=page]:border-petrol aria-[current=page]:bg-petrol-tint";

  return (
    <header className="relative z-30 bg-background text-ink">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 lg:h-[4.5rem] lg:px-6">
        <Link href="/" aria-label={viewer.signedIn ? "SimbaCasa front page" : "SimbaCasa home"}
              onNavigate={closeMenu} className="flex min-h-11 shrink-0 items-center gap-2.5">
          <LionSeal size={24} className="sm:hidden" />
          <LionSeal size={30} className="max-sm:hidden" />
          <Image src="/brand/simbacasa-wordmark.svg" alt="" width={896} height={120}
                 unoptimized className={viewer.signedIn ? "h-6 w-auto sm:h-[30px]" :
                   "h-auto w-[clamp(4rem,calc(100vw-16rem),11.375rem)] sm:h-[30px] sm:w-auto"} />
        </Link>

        <div className="flex items-center gap-1">
          {!viewer.signedIn && (
            <Link href="/sign-in" onNavigate={closeMenu} aria-current={current("/sign-in")}
                  className="btn btn-primary whitespace-nowrap !px-2 sm:!px-4 lg:ml-2">Sign in</Link>
          )}

          {/* Every screen size: a native <details> menu, works before JS. */}
          <details ref={menu} className="group">
            <summary aria-label="Menu"
                     className="grid size-11 cursor-pointer list-none place-items-center text-petrol hover:bg-petrol-tint group-open:bg-petrol-tint group-open:shadow-[inset_1px_1px_var(--color-line-strong)] [&::-webkit-details-marker]:hidden">
              <svg viewBox="0 0 24 24" className="size-6 group-open:hidden" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M4 8h16M4 16h16" /></svg>
              <svg viewBox="0 0 24 24" className="hidden size-6 group-open:block" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            </summary>
            <div className="absolute inset-x-5 top-full z-40 ml-auto max-w-xs border border-petrol-deep bg-background text-ink shadow-[3px_3px_0_var(--color-line-strong)]">
              <WindowTitleBar label="Menu" />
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
                {communityLinks.map(([href, label]) => (
                  href === "/#principles" ? (
                    // Use the browser's fragment scroll, including repeat visits to the same hash.
                    // eslint-disable-next-line @next/next/no-html-link-for-pages
                    <a key={href} href={href} onClick={closeMenu} className={`${menuLink} gap-2`}>
                      <CommunityMenuIcon kind={viewer.signedIn ? "booklet" : "house-rules"} />
                      {label}
                    </a>
                  ) : (
                    <Link key={href} href={href} aria-current={current(href)}
                          onNavigate={closeMenu} className={`${menuLink} gap-2`}>
                      {href === "/about" && <CommunityMenuIcon kind={viewer.signedIn ? "info" : "plain-info"} />}
                      {label}
                    </Link>
                  )
                ))}
                {viewer.isMember && (
                  <Link href="/invite" aria-current={current("/invite")} onNavigate={closeMenu}
                        className={`${menuLink} gap-2 text-sm`}>
                    <CommunityMenuIcon kind="invite" />
                    Invite a friend
                  </Link>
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

      {viewer.notice && !(viewer.notice === "profile-suggestion" && nudgeHidden)
        && (viewer.notice !== "profile-suggestion" || path !== "/profile")
        && (viewer.notice === "rejected" || (path !== "/join" && !path.startsWith("/join/") && path !== "/verify")) && (
        <div className="bg-petrol-tint text-sm text-petrol-deep">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-2.5 lg:px-6">
            <p className="min-w-0 flex-1">
            {viewer.notice === "rejected" ? "Your request to join wasn't approved."
              : viewer.notice === "application-review" ? <>We’re reviewing your application. <Link href="/join" className="link font-medium">View status</Link></>
              : <>
                  Make your profile yours.{" "}
                  {viewer.profileSuggestion === "both" ? "Add a photo or answer a question."
                    : viewer.profileSuggestion === "photo" ? "Add a profile photo."
                    : "Answer a profile question."}{" "}
                  <Link href="/profile" className="link font-medium">Edit profile</Link>
                </>}
            </p>
            {/* Only the optional nudge can be dismissed; status notices stay. */}
            {viewer.notice === "profile-suggestion" && (
              <button type="button" aria-label="Dismiss" onClick={dismissNudge}
                      className="btn btn-secondary !min-h-8 !min-w-8 shrink-0 !p-0 !bg-background text-xl leading-none">
                ×
              </button>
            )}
          </div>
        </div>
      )}
    </header>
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
  booklet: {
    outline: "M1 3h5v1h1v1h2V4h1V3h5v10h-5v1H6v-1H1z",
    cream: "M2 4h4v1h1v8H6v-1H2zm8 1h1V4h3v8h-4v1H9V6h1z",
    detail: "M3 6h3v1H3zm0 2h3v1H3zm0 2h2v1H3zm7-2h3v1h-3zm0 2h2v1h-2z",
    gold: "M11 4h2v3h-1V6h-1z",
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
