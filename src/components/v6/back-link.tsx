"use client";

import Link from "next/link";

export const backLinkClass = "action-text inline-flex min-h-11 items-center gap-1.5 text-petrol";

export function BackLink({ href, children = "Back", exploreReturn = false }: {
  href: string;
  children?: string;
  exploreReturn?: boolean;
}) {
  return (
    <Link href={href} className={backLinkClass} onNavigate={event => {
      const origin: unknown = window.history.state?.simbaExploreOrigin;
      if (!exploreReturn || typeof origin !== "string" || !origin.startsWith("/explore?")) return;
      event.preventDefault();
      window.history.back();
    }}>
      <BackChevron />{children}
    </Link>
  );
}

export function BackToSimbaCasa({ de = false }: { de?: boolean }) {
  return <div className="mb-3"><BackLink href="/">{de ? "Zurück zu SimbaCasa" : "Back to SimbaCasa"}</BackLink></div>;
}

export function BackChevron() {
  return (
    <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden fill="none" stroke="currentColor"
         strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d="M7.5 2.5L4 6l3.5 3.5" /></svg>
  );
}
