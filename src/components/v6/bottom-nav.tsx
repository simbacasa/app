"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { PostChooserTrigger } from "./post-chooser";
import { LionSeal } from "./lion-seal";
import { useNavTabOverride } from "./nav-tab";
import { gateHref, isGateKey } from "@/lib/member-gate";

/** Member navigation in the dedicated application taskbar. */
const NAV_ITEMS: { href: string; label: string; icon: string; match: (p: string) => boolean }[] = [
  { href: "/explore", label: "Explore", match: (p) => p === "/explore" || p.startsWith("/search") || p.startsWith("/listing") || p === "/requests",
    icon: "explore" },
  { href: "/post", label: "Post", match: (p) => p === "/post" || p === "/new" || p.startsWith("/requests/new"),
    icon: "post" },
  { href: "/my-listings", label: "My Posts", match: (p) => p.startsWith("/my-listings") || /^\/requests\/\d/.test(p),
    icon: "my-posts" },
  { href: "/profile", label: "Profile", match: (p) => p.startsWith("/profile"),
    icon: "profile" },
];

export function BottomNav({ signedIn = true }: { signedIn?: boolean }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const path = mounted ? pathname ?? "/" : "";
  // A page can claim its tab (own listing or search: My Posts; someone else's search: Explore).
  const override = useNavTabOverride();
  const lastSection = useRef<string | null>(null);
  const visitingMember = path.startsWith("/members/");
  const originatingTab = visitingMember && lastSection.current !== "profile" ? lastSection.current : null;
  useEffect(() => {
    if (!visitingMember) lastSection.current = override ?? NAV_ITEMS.find(item => item.match(path))?.icon ?? null;
  }, [path, override, visitingMember]);
  return (
    <nav aria-label="Quick" className="v6-bottom-nav relative bg-background">
      <ul className="mx-auto grid h-[var(--v6-nav-row)] max-w-[520px] grid-cols-[minmax(44px,0.8fr)_repeat(4,minmax(0,1fr))] px-2 lg:h-[calc(var(--v6-nav-row)+2px)] lg:grid-cols-4 lg:border lg:border-petrol-deep lg:shadow-[2px_2px_0_color-mix(in_srgb,var(--color-petrol)_28%,transparent)]">
        <li className="border-r border-line lg:absolute lg:inset-y-0 lg:left-0 lg:w-16">
          <Link href="/" aria-label="Home" title="Home" aria-current={path === "/" ? "page" : undefined}
                className="taskbar-shortcut flex h-full min-h-11 items-center justify-center">
            <LionSeal size={38} className="taskbar-seal" />
          </Link>
        </li>
        {NAV_ITEMS.map((it) => {
          const on = visitingMember ? it.icon === originatingTab : override ? it.icon === override : it.match(path);
          const className = "taskbar-shortcut action-meta flex h-full w-full min-h-12 flex-col items-center justify-center gap-0.5";
          const content = <>
            <Image src={`/icons/navigation/${it.icon}.png`} alt="" width={32} height={32} unoptimized className="taskbar-icon [image-rendering:pixelated]" />
            {it.label}
            <span aria-hidden className={`mt-0.5 h-0.5 w-5 ${on ? "bg-petrol" : "bg-transparent"}`} />
          </>;
          return (
            <li key={it.href}>
              {signedIn && it.icon === "post" ? <PostChooserTrigger className={className}>{content}</PostChooserTrigger>
                : <Link href={!signedIn && isGateKey(it.icon) ? gateHref(it.icon) : it.href} aria-current={on ? "page" : undefined}
                    className={className}>{content}</Link>}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

