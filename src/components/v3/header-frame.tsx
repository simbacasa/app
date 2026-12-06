"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { LionMark } from "@/components/brand/lion-mark";

/**
 * Pages that carry the brand get the petrol header. Everything else
 * (search, listings, profiles, posting, settings, admin) gets the quieter
 * off-white header so the content leads. Same links in both.
 */
const BRAND = [/^\/$/, /^\/about/, /^\/first-pride/, /^\/membership/, /^\/verify/, /^\/join/, /^\/sign-in/, /^\/brand-lab/];

export type HeaderViewer = {
  signedIn: boolean; isAdmin: boolean; isMember: boolean;
  /** Shown under the header for signed-in people who aren't members yet. */
  notice: "rejected" | "waiting" | "ask" | null;
};

export function HeaderBar({ viewer }: { viewer: HeaderViewer }) {
  const path = usePathname() ?? "/";
  const tone = BRAND.some((r) => r.test(path)) ? "petrol" : "light";
  const petrol = tone === "petrol";
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);

  const link = petrol
    ? "rounded-md px-3 py-2 whitespace-nowrap text-background/90 hover:bg-white/10 hover:text-background"
    : "rounded-md px-3 py-2 whitespace-nowrap text-ink/80 hover:bg-petrol-tint hover:text-ink";
  const current = (href: string) => (href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined;

  // Existing routes only. "Find a home" is the search on the homepage;
  // "Share a home" goes to the post chooser when signed in, else to /new.
  const primary: [string, string][] = [
    ["/#find", "Find a home"],
    [viewer.signedIn ? "/post" : "/new", "Share a home"],
    ["/about", "About"],
    ["/first-pride", "The First Pride"],
  ];
  const account: [string, string][] = viewer.signedIn
    ? [["/my-listings", "My posts"], ["/profile", "Profile"], ...(viewer.isAdmin ? [["/admin", "Admin"] as [string, string]] : []),
       ...(viewer.isMember ? [["/invite", "Invite"] as [string, string]] : [])]
    : [["/sign-in", "Sign in"]];

  return (
    <header data-tone={tone}
            className={`relative z-30 ${petrol ? "v3-petrol on-petrol" : "border-b border-line bg-background text-ink"}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:h-[4.75rem]">
        <Link href="/" aria-label="SimbaCasa home" className="flex shrink-0 items-center gap-3">
          <LionMark size={44} className={petrol ? "text-gold" : "text-petrol"} />
          <span className={`v3-wordmark text-[1.625rem] lg:text-[2rem] ${petrol ? "text-background" : "text-ink"}`}>SimbaCasa</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 text-[1rem] lg:flex">
          {primary.map(([href, label]) => (
            <Link key={label} href={href} className={link} aria-current={current(href)}>{label}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <nav aria-label="Account" className="hidden items-center gap-1 text-[1rem] lg:flex">
            <span aria-hidden className={`mr-3 h-8 w-px ${petrol ? "bg-background/30" : "bg-line-strong"}`} />
            {account.map(([href, label]) => (
              <Link key={label} href={href} className={link} aria-current={current(href)}>{label}</Link>
            ))}
          </nav>
          {viewer.signedIn
            ? <Link href="/post" className={`btn ${petrol ? "btn-gold" : "btn-primary"} ml-1 shrink-0`}>Post</Link>
            : <Link href="/join" className={`btn ${petrol ? "btn-gold" : "btn-primary"} ml-1 hidden shrink-0 sm:inline-flex`}>Join the community</Link>}

          {/* Phones and tablets: a native <details> menu, works before JS. */}
          <details ref={menu} className="group lg:hidden">
            <summary aria-label="Menu"
                     className={`grid size-11 cursor-pointer list-none place-items-center rounded-md [&::-webkit-details-marker]:hidden ${petrol ? "text-background hover:bg-white/10" : "text-ink hover:bg-petrol-tint"}`}>
              <svg viewBox="0 0 24 24" className="size-7 group-open:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              <svg viewBox="0 0 24 24" className="hidden size-7 group-open:block" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            </summary>
            <div className="absolute inset-x-0 top-full z-40 border-b border-line bg-background text-ink shadow-[0_18px_30px_-20px_rgb(16_38_36/0.6)]">
              <nav aria-label="Menu" className="mx-auto grid max-w-7xl gap-0.5 px-4 py-3 text-[1.0625rem] sm:px-6">
                {[...primary, ...account].map(([href, label]) => (
                  <Link key={label} href={href} aria-current={current(href)}
                        className="flex min-h-12 items-center rounded-md px-3 hover:bg-petrol-tint aria-[current=page]:font-semibold aria-[current=page]:text-petrol">
                    {label}
                  </Link>
                ))}
                {!viewer.signedIn && <Link href="/join" className="btn btn-primary mt-2 sm:hidden">Join the community</Link>}
              </nav>
            </div>
          </details>
        </div>
      </div>

      {viewer.notice && (
        <div className="bg-petrol-tint text-sm text-petrol-deep">
          <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6">
            {viewer.notice === "rejected" ? "Your request to join wasn't approved."
              : viewer.notice === "waiting" ? "Your membership is waiting for an admin's approval. You can browse meanwhile."
              : <>You&apos;re not a member yet. <Link href="/join" className="link font-medium">Ask to join</Link></>}
          </div>
        </div>
      )}
    </header>
  );
}
