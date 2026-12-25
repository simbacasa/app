"use client";

import { PixelIcon } from "@/components/brand/v2/analog";

import { PageLink as Link } from "@/components/v6/page-navigation-loading";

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
  return <div className="mb-3"><BackLink href="/?browse=1">{de ? "Zurück zu SimbaCasa" : "Back to SimbaCasa"}</BackLink></div>;
}

export function BackChevron() {
  return (
    <PixelIcon name="back" size={12} />
  );
}
