"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNavTabOverride } from "./nav-tab";
import { gateHref, isGateKey } from "@/lib/member-gate";

/**
 * Everyone gets Explore, Post, My Posts, Profile; visitors tapping the last
 * three land on /members-only first. Was: signed-in phones only (spec D12), always within
 * thumb reach. The logo in the masthead goes home.
 * Maps to existing routes. On desktop the same bar floats as a centred dock.
 */
const NAV_ITEMS: { href: string; label: string; icon: string; match: (p: string) => boolean }[] = [
  { href: "/explore", label: "Explore", match: (p) => p === "/explore" || p.startsWith("/search") || p.startsWith("/listing") || p === "/requests",
    icon: "explore" },
  { href: "/post", label: "Post", match: (p) => p === "/post" || p === "/new" || p.startsWith("/requests/new"),
    icon: "post" },
  { href: "/my-listings", label: "My Posts", match: (p) => p.startsWith("/my-listings") || /^\/requests\/\d/.test(p),
    icon: "my-posts" },
  { href: "/profile", label: "Profile", match: (p) => p.startsWith("/profile") || p === "/members" || p.startsWith("/members/"),
    icon: "profile" },
];

export function BottomNav({ signedIn = true }: { signedIn?: boolean }) {
  const path = usePathname() ?? "/";
  // A page can claim its tab (own listing or search: My Posts; someone else's search: Explore).
  const override = useNavTabOverride();
  return (
    <nav aria-label="Quick" className="v6-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-background lg:inset-x-auto lg:bottom-4 lg:left-1/2 lg:w-[520px] lg:-translate-x-1/2 lg:border lg:border-petrol-deep lg:shadow-[3px_3px_0_var(--color-line-strong)]"
         style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="mx-auto grid h-15 max-w-[480px] grid-cols-4 px-2">
        {NAV_ITEMS.map((it) => {
          const on = override ? it.icon === override : it.match(path);
          return (
            <li key={it.href}>
              <Link href={!signedIn && isGateKey(it.icon) ? gateHref(it.icon) : it.href} aria-current={on ? "page" : undefined}
                    className={`flex h-full min-h-12 flex-col items-center justify-center gap-0.5 text-[0.6875rem] ${
                      on ? "font-semibold text-petrol" : "text-ink-muted"}`}>
                <Image src={`/icons/navigation/${it.icon}.png`} alt=""
                       width={32} height={32} unoptimized className="[image-rendering:pixelated]" />
                {it.label}
                <span aria-hidden className={`mt-0.5 h-0.5 w-5 ${on ? "bg-petrol" : "bg-transparent"}`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

