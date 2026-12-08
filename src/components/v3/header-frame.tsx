"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { LionSeal } from "@/components/v6/lion-seal";

/**
 * V6 header: a light editorial masthead on every page. The circular lion and
 * the wordmark, quiet Inter links on desktop, a menu on phones. Signed-in
 * phones have a bottom bar and a short menu for the main actions and invites.
 */
export type HeaderViewer = {
  signedIn: boolean; isMember: boolean;
  /** Shown under the header for signed-in people who aren't members yet. */
  notice: "rejected" | "waiting" | "ask" | null;
};

export function HeaderBar({ viewer }: { viewer: HeaderViewer }) {
  const path = usePathname() ?? "/";
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);

  const current = (href: string) =>
    (href === "/" ? path === "/" : path === href || path.startsWith(href + "/")) ? "page" : undefined;

  const homeLinks: [string, string][] = [
    ["/search", "Find a home"],
    ["/new", "Share a home"],
  ];
  const primary: [string, string][] = [
    ...homeLinks,
    ["/about", "About"],
    ["/first-pride", "The First Pride"],
  ];
  const memberLinks: [string, string][] = [];
  if (viewer.isMember) memberLinks.push(["/invite", "Invite"]);
  const account: [string, string][] = viewer.signedIn
    ? [["/my-listings", "My Posts"], ["/profile", "Profile"], ...memberLinks]
    : [["/sign-in", "Sign in"]];
  const mobileLinks = viewer.signedIn ? homeLinks : [...homeLinks, ...account];

  const link =
    "inline-flex min-h-11 items-center px-2.5 whitespace-nowrap text-ink/80 hover:text-petrol " +
    "aria-[current=page]:text-petrol aria-[current=page]:underline aria-[current=page]:underline-offset-[6px]";

  return (
    <header className="relative z-30 bg-background text-ink">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 lg:h-[4.5rem] lg:px-6">
        <Link href="/" aria-label="SimbaCasa home" className="flex min-h-11 shrink-0 items-center gap-2.5">
          <LionSeal size={32} />
          <span className="v3-wordmark text-[1.4375rem] text-ink">SimbaCasa</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center text-[0.9375rem] lg:flex">
          {primary.map(([href, label]) => (
            <Link key={label} href={href} className={link} aria-current={current(href)}>{label}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <nav aria-label="Account" className="hidden items-center text-[0.9375rem] lg:flex">
            {account.map(([href, label]) => (
              <Link key={label} href={href} className={link} aria-current={current(href)}>{label}</Link>
            ))}
          </nav>
          {viewer.signedIn
            ? <Link href="/post" className="btn btn-primary ml-2 hidden lg:inline-flex">Post</Link>
            : <Link href="/join" className="btn btn-primary ml-2 hidden sm:inline-flex">Join</Link>}

          {/* Phones and tablets: a native <details> menu, works before JS. */}
          <details ref={menu} className="group lg:hidden">
            <summary aria-label="Menu"
                     className="grid size-11 cursor-pointer list-none place-items-center text-ink hover:text-petrol [&::-webkit-details-marker]:hidden">
              <svg viewBox="0 0 24 24" className="size-6 group-open:hidden" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M4 8h16M4 16h16" /></svg>
              <svg viewBox="0 0 24 24" className="hidden size-6 group-open:block" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            </summary>
            <div className="absolute inset-x-0 top-full z-40 border-y border-line bg-background text-ink">
              <nav aria-label="Menu" className="mx-auto grid max-w-6xl px-5 py-2 text-[1.0625rem]">
                {mobileLinks.map(([href, label]) => (
                  <Link key={label} href={href} aria-current={current(href)}
                        className="flex min-h-12 items-center border-b border-[#E8E1D6] last:border-0 aria-[current=page]:font-medium aria-[current=page]:text-petrol">
                    {label}
                  </Link>
                ))}
                {viewer.isMember && (
                  <Link href="/invite" aria-current={current("/invite")}
                        className="flex min-h-12 items-center aria-[current=page]:font-medium aria-[current=page]:text-petrol">
                    Invite a friend
                  </Link>
                )}
                {!viewer.signedIn && <Link href="/join" className="btn btn-primary my-3">Join the community</Link>}
              </nav>
            </div>
          </details>
        </div>
      </div>

      {viewer.notice && (
        <div className="bg-petrol-tint text-sm text-petrol-deep">
          <div className="mx-auto max-w-6xl px-5 py-2.5 lg:px-6">
            {viewer.notice === "rejected" ? "Your request to join wasn't approved."
              : viewer.notice === "waiting" ? "Your membership is waiting for an admin's approval. You can browse meanwhile."
              : <>You&apos;re not a member yet. <Link href="/join" className="link font-medium">Ask to join</Link></>}
          </div>
        </div>
      )}
    </header>
  );
}
