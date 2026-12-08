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
 * the wordmark, quiet Inter links on desktop, a menu on phones. Signed-in
 * phones use the bottom bar for main destinations and the menu for secondary links.
 */
export type HeaderViewer = {
  signedIn: boolean; isMember: boolean;
  /** Shown under the header for signed-in people who aren't members yet. */
  notice: "rejected" | "onboarding" | null;
};

export function HeaderBar({ viewer }: { viewer: HeaderViewer }) {
  const path = usePathname() ?? "/";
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

  const homeLinks: [string, string][] = [
    ["/search", "Explore"],
    ["/new", "Share a home"],
  ];
  const primary: [string, string][] = [
    ...homeLinks,
    ["/about", "About"],
  ];
  const memberLinks: [string, string][] = [];
  if (viewer.isMember) memberLinks.push(["/invite", "Invite"]);
  const account: [string, string][] = [["/my-listings", "My Posts"], ["/profile", "Profile"], ...memberLinks];
  const communityLinks: [string, string][] = [
    ["/about", "About SimbaCasa"],
    ["/#principles", "House Rules"],
  ];

  const link =
    "inline-flex min-h-11 items-center px-2.5 whitespace-nowrap text-ink/80 hover:text-petrol " +
    "aria-[current=page]:text-petrol aria-[current=page]:underline aria-[current=page]:underline-offset-[6px]";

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
          <Image src="/brand/simbacasa-wordmark.svg" alt="" width={911} height={120}
                 unoptimized className={viewer.signedIn ? "h-6 w-auto sm:h-[30px]" :
                   "h-auto w-[clamp(4rem,calc(100vw-16rem),11.375rem)] sm:h-[30px] sm:w-auto"} />
        </Link>

        <nav aria-label="Main" className="hidden items-center text-[0.9375rem] lg:flex">
          {primary.map(([href, label]) => (
            <Link key={label} href={href} className={link} aria-current={current(href)}>{label}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          {viewer.signedIn ? (
            <>
              <nav aria-label="Account" className="hidden items-center text-[0.9375rem] lg:flex">
                {account.map(([href, label]) => (
                  <Link key={label} href={href} className={link} aria-current={current(href)}>{label}</Link>
                ))}
              </nav>
              <Link href="/post" className="btn btn-primary ml-2 hidden lg:inline-flex">Post</Link>
            </>
          ) : (
            <>
              <Link href="/sign-in" onNavigate={closeMenu} aria-current={current("/sign-in")}
                    className="btn btn-secondary whitespace-nowrap !px-2 sm:!px-4">Log in</Link>
              <Link href="/join" onNavigate={closeMenu} aria-current={current("/join")}
                    className="btn btn-primary whitespace-nowrap !px-2 sm:!px-4">Apply</Link>
            </>
          )}

          {/* Phones and tablets: a native <details> menu, works before JS. */}
          <details ref={menu} className="group lg:hidden">
            <summary aria-label="Menu"
                     className="grid size-11 cursor-pointer list-none place-items-center text-petrol hover:bg-petrol-tint group-open:bg-petrol-tint group-open:shadow-[inset_1px_1px_var(--color-line-strong)] [&::-webkit-details-marker]:hidden">
              <svg viewBox="0 0 24 24" className="size-6 group-open:hidden" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M4 8h16M4 16h16" /></svg>
              <svg viewBox="0 0 24 24" className="hidden size-6 group-open:block" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            </summary>
            <div className="absolute inset-x-5 top-full z-40 ml-auto max-w-xs border border-petrol-deep bg-background text-ink shadow-[3px_3px_0_var(--color-line-strong)]">
              <WindowTitleBar label="Menu" />
              <nav aria-label="Menu" className="grid border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong p-2 text-[0.9375rem]">
                {communityLinks.map(([href, label]) => (
                  href === "/#principles" ? (
                    // Use the browser's fragment scroll, including repeat visits to the same hash.
                    // eslint-disable-next-line @next/next/no-html-link-for-pages
                    <a key={href} href={href} onClick={closeMenu} className={`${menuLink} gap-2`}>
                      <CommunityMenuIcon kind="house-rules" />
                      {label}
                    </a>
                  ) : (
                    <Link key={href} href={href} aria-current={current(href)}
                          onNavigate={closeMenu} className={`${menuLink} gap-2`}>
                      {href === "/about" && <CommunityMenuIcon kind="info" />}
                      {label}
                    </Link>
                  )
                ))}
                {(viewer.signedIn || viewer.isMember) && (
                  <div className="mt-1 border-t border-line px-3 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3">
                      {viewer.isMember && (
                        <Link href="/invite" aria-current={current("/invite")} onNavigate={closeMenu}
                              className="v6-link inline-flex min-h-11 items-center gap-2 text-sm">
                          <svg aria-hidden="true" focusable="false" width={16} height={16} viewBox="0 0 16 16"
                               shapeRendering="crispEdges" className="shrink-0">
                            <path fill="#014E4C" d="M1 3h14v10H1z" />
                            <path fill="#FAF6EF" d="M2 4h12v8H2z" />
                            <path fill="#014E4C" d="M2 4h2v1H2zm1 1h2v1H3zm1 1h2v1H4zm1 1h2v1H5zm1 1h4v1H6zm3-1h2v1H9zm1-1h2v1h-2zm1-1h2v1h-2zm1-1h2v1h-2zM2 11h2v1H2zm1-1h2v1H3zm9 1h2v1h-2zm-1-1h2v1h-2z" />
                            <path fill="#FDA52F" d="M7 8h2v2H7z" />
                          </svg>
                          Invite a friend
                        </Link>
                      )}
                      {viewer.signedIn && (
                        <button type="button" onClick={logOut} disabled={loggingOut}
                                className="v6-link inline-flex min-h-11 items-center gap-2 text-sm disabled:opacity-60">
                          <svg aria-hidden="true" focusable="false" width={16} height={16} viewBox="0 0 16 16"
                               shapeRendering="crispEdges" className="shrink-0">
                            <path fill="#014E4C" d="M1 2h8v4H8V3H4v10h4v-3h1v4H1z" />
                            <path fill="#FAF6EF" d="M2 3h2v10H2z" />
                            <path fill="#014E4C" d="M2 2h2v1h2v1h1v10H5v1H2z" />
                            <path fill="#FAF6EF" d="M3 4h1v1h2v8H4v1H3z" />
                            <path fill="#014E4C" d="M8 7h5V5h1v1h1v1h1v2h-1v1h-1v1h-1V9H8z" />
                          </svg>
                          {loggingOut ? "Logging out…" : "Log out"}
                        </button>
                      )}
                    </div>
                    {logoutError && <RetroError className="mb-2">{logoutError}</RetroError>}
                  </div>
                )}
              </nav>
            </div>
          </details>
        </div>
      </div>

      {viewer.notice && !(viewer.notice === "onboarding" && (path === "/join" || path.startsWith("/join/") || path === "/verify")) && (
        <div className="bg-petrol-tint text-sm text-petrol-deep">
          <div className="mx-auto max-w-6xl px-5 py-2.5 lg:px-6">
            {viewer.notice === "rejected" ? "Your request to join wasn't approved."
              : <>You can browse while you set up your account. <Link href="/join" className="link font-medium">Continue setup</Link></>}
          </div>
        </div>
      )}
    </header>
  );
}

function CommunityMenuIcon({ kind }: { kind: "info" | "house-rules" }) {
  return (
    <svg aria-hidden="true" focusable="false" width={16} height={16} viewBox="0 0 16 16"
         shapeRendering="crispEdges" className="shrink-0">
      {kind === "info" ? (
        <>
          <path fill="#014E4C" d="M5 1h6v1h2v2h1v2h1v4h-1v2h-1v2h-2v1H5v-1H3v-2H2v-2H1V6h1V4h1V2h2z" />
          <path fill="#FAF6EF" d="M5 2h6v1h1v2h1v1h1v4h-1v1h-1v2h-1v1H5v-1H4v-2H3v-1H2V6h1V5h1V3h1z" />
          <path fill="#014E4C" d="M7 4h2v2H7zm0 3h2v4h1v1H6v-1h1z" />
        </>
      ) : (
        <>
          <path fill="#014E4C" d="M7 1h2v1h1v1h1v1h1v1h1v1h1v2h-1v6H3V8H2V6h1V5h1V4h1V3h1V2h1z" />
          <path fill="#FAF6EF" d="M7 3h2v1h1v1h1v1h1v7H4V6h1V5h1V4h1z" />
          <path fill="#014E4C" d="M5 7h1v1H5zm2 0h4v1H7zm-2 2h1v1H5zm2 0h4v1H7zm-2 2h1v1H5zm2 0h4v1H7z" />
        </>
      )}
    </svg>
  );
}
